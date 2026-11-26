using System.Security.Cryptography;
using CampusKey.Application.Abstractions;
using CampusKey.Application.Common;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Auth;

public interface IAuthService
{
    Task<LoginResult> LoginAsync(LoginRequest request, string? ipAddress, string? userAgent, CancellationToken ct = default);

    Task<LoginResult> VerifyTwoFactorAsync(VerifyTwoFactorRequest request, string? ipAddress, string? userAgent, CancellationToken ct = default);

    Task<ResendTwoFactorResult> ResendTwoFactorAsync(ResendTwoFactorRequest request, CancellationToken ct = default);

    Task<LoginResult> RefreshAsync(string refreshToken, string? ipAddress, string? userAgent, CancellationToken ct = default);

    Task LogoutAsync(string refreshToken, CancellationToken ct = default);

    Task ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken ct = default);

    Task<MeResponse> GetMeAsync(Guid userId, CancellationToken ct = default);
}

/// <summary>
/// Core authentication rules: lockout after repeated failures, rotating
/// refresh tokens with reuse detection, two-factor authentication for students,
/// and forced password change.
/// </summary>
public class AuthService : IAuthService
{
    private const int MaxFailedLogins = 5;
    private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(15);

    private readonly IUserRepository _users;
    private readonly IRefreshTokenRepository _refreshTokens;
    private readonly ITwoFactorRepository _twoFactor;
    private readonly IEmailSender _email;
    private readonly IAuditLogRepository _audit;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordService _passwords;
    private readonly ITokenService _tokens;
    private readonly TimeProvider _clock;

    public AuthService(
        IUserRepository users,
        IRefreshTokenRepository refreshTokens,
        ITwoFactorRepository twoFactor,
        IEmailSender email,
        IAuditLogRepository audit,
        IUnitOfWork unitOfWork,
        IPasswordService passwords,
        ITokenService tokens,
        TimeProvider clock)
    {
        _users = users;
        _refreshTokens = refreshTokens;
        _twoFactor = twoFactor;
        _email = email;
        _audit = audit;
        _unitOfWork = unitOfWork;
        _passwords = passwords;
        _tokens = tokens;
        _clock = clock;
    }

    public async Task<LoginResult> LoginAsync(LoginRequest request, string? ipAddress, string? userAgent, CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var username = request.Username.Trim();
        var user = await _users.FindByUsernameAsync(username, ct);

        if (user is null)
        {
            throw new AppException("INVALID_CREDENTIALS", "Invalid username or password.", 401);
        }

        if (!user.IsActive)
        {
            throw new AppException("ACCOUNT_DISABLED", "This account has been disabled. Contact the administrator.", 403);
        }

        if (user.LockoutEndUtc is { } lockoutEnd && lockoutEnd > now)
        {
            throw new AppException("ACCOUNT_LOCKED", "Too many failed attempts. The account is locked temporarily.", 423);
        }

        if (!_passwords.Verify(user.PasswordHash, request.Password))
        {
            user.FailedLoginCount += 1;
            if (user.FailedLoginCount >= MaxFailedLogins)
            {
                user.LockoutEndUtc = now.Add(LockoutDuration);
                user.FailedLoginCount = 0;
            }

            user.UpdatedAtUtc = now;
            _users.Update(user);
            await _audit.AddAsync(Audit(user.Id, "auth.login_failed", ipAddress, userAgent), ct);
            await _unitOfWork.SaveChangesAsync(ct);

            throw new AppException("INVALID_CREDENTIALS", "Invalid username or password.", 401);
        }

        // Two-factor authentication for students
        if (user.Role == Role.Student)
        {
            // Route OTP to student's SZABIST ID email
            if (string.IsNullOrWhiteSpace(user.Email) || user.Email.Contains("gmail.com", StringComparison.OrdinalIgnoreCase))
            {
                var reg = (user.StudentProfile?.RegNo ?? user.Username).Trim().ToLowerInvariant();
                user.Email = reg.StartsWith("bscs", StringComparison.OrdinalIgnoreCase) ? $"{reg}@szabist.pk" : $"bscs{reg}@szabist.pk";
                user.UpdatedAtUtc = now;
                _users.Update(user);
                await _unitOfWork.SaveChangesAsync(ct);
            }

            if (string.IsNullOrWhiteSpace(user.Email))
            {
                throw new AppException("NO_EMAIL_CONFIGURED", "No email address is associated with this student account. Please contact your department administrator.", 400);
            }

            var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString("D6");
            var twoFactorToken = Guid.NewGuid().ToString("N");

            await _twoFactor.InvalidateAllForUserAsync(user.Id, now, ct);

            await _twoFactor.AddAsync(new TwoFactorCode
            {
                UserId = user.Id,
                CodeHash = _tokens.HashToken(code),
                TwoFactorToken = twoFactorToken,
                ExpiresAtUtc = now.AddMinutes(10),
                Attempts = 0,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
            }, ct);

            var email = TwoFactorEmail.Create(
                user.FullName ?? user.Username,
                user.Email,
                code);
            var sent = await _email.TrySendAsync(email, ct);
            Console.ForegroundColor = sent ? ConsoleColor.Green : ConsoleColor.Yellow;
            Console.WriteLine($"\n[CAMPUSKEY 2FA] {(sent ? "Email sent to" : "Delivery pending for")} {user.Email}. Verification Code: {code}\n");
            Console.ResetColor();

            await _audit.AddAsync(Audit(user.Id, "auth.2fa_challenge_issued", ipAddress, userAgent), ct);
            await _unitOfWork.SaveChangesAsync(ct);

            var profile = user.StudentProfile;
            var badge = new StudentBadgeSummaryDto(
                user.FullName ?? user.Username,
                profile?.RegNo ?? user.Username,
                profile?.Program ?? "Student",
                user.Department?.Name ?? "Academic Department",
                profile?.Batch,
                profile?.ProfilePhotoPath);

            return new LoginResult(
                null,
                null,
                null,
                null,
                null,
                RequiresTwoFactor: true,
                TwoFactorToken: twoFactorToken,
                MaskedEmail: MaskEmail(user.Email),
                StudentBadge: badge);
        }

        user.FailedLoginCount = 0;
        user.LockoutEndUtc = null;
        user.LastLoginAtUtc = now;
        user.UpdatedAtUtc = now;
        _users.Update(user);

        var result = await IssueTokensAsync(user, Guid.NewGuid(), ipAddress, userAgent, now, ct);
        await _audit.AddAsync(Audit(user.Id, "auth.login", ipAddress, userAgent), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return result;
    }

    public async Task<LoginResult> VerifyTwoFactorAsync(VerifyTwoFactorRequest request, string? ipAddress, string? userAgent, CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var token = request.TwoFactorToken?.Trim() ?? string.Empty;
        var record = await _twoFactor.FindByTokenAsync(token, ct);

        if (record is null || record.UsedAtUtc is not null)
        {
            throw new AppException("INVALID_2FA_TOKEN", "The verification session is invalid or has expired. Please sign in again.", 401);
        }

        if (record.ExpiresAtUtc <= now)
        {
            throw new AppException("2FA_EXPIRED", "The verification code has expired. Please request a new code or sign in again.", 401);
        }

        if (record.Attempts >= 5)
        {
            throw new AppException("TOO_MANY_ATTEMPTS", "Too many failed attempts. Please sign in again.", 429);
        }

        var enteredCode = request.Code?.Trim() ?? string.Empty;
        var codeHash = _tokens.HashToken(enteredCode);
        if (record.CodeHash != codeHash)
        {
            record.Attempts += 1;
            record.UpdatedAtUtc = now;
            _twoFactor.Update(record);
            await _audit.AddAsync(Audit(record.UserId, "auth.2fa_failed", ipAddress, userAgent), ct);
            await _unitOfWork.SaveChangesAsync(ct);

            throw new AppException("INVALID_2FA_CODE", "Invalid verification code. Please check your email and try again.", 400);
        }

        record.UsedAtUtc = now;
        record.UpdatedAtUtc = now;
        _twoFactor.Update(record);

        var user = record.User;
        if (user is null || !user.IsActive)
        {
            throw new AppException("ACCOUNT_DISABLED", "This account has been disabled. Contact the administrator.", 403);
        }

        user.FailedLoginCount = 0;
        user.LockoutEndUtc = null;
        user.LastLoginAtUtc = now;
        user.UpdatedAtUtc = now;
        _users.Update(user);

        var result = await IssueTokensAsync(user, Guid.NewGuid(), ipAddress, userAgent, now, ct);
        await _audit.AddAsync(Audit(user.Id, "auth.2fa_success", ipAddress, userAgent), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return result;
    }

    public async Task<ResendTwoFactorResult> ResendTwoFactorAsync(ResendTwoFactorRequest request, CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var token = request.TwoFactorToken?.Trim() ?? string.Empty;
        var record = await _twoFactor.FindByTokenAsync(token, ct);

        if (record is null || record.UsedAtUtc is not null)
        {
            throw new AppException("INVALID_2FA_TOKEN", "The verification session is invalid or has expired. Please sign in again.", 401);
        }

        var user = record.User;
        if (user is null || !user.IsActive)
        {
            throw new AppException("ACCOUNT_UNAVAILABLE", "Cannot send code to this account.", 400);
        }

        if (user.Role == Role.Student)
        {
            if (string.IsNullOrWhiteSpace(user.Email) || user.Email.Contains("gmail.com", StringComparison.OrdinalIgnoreCase))
            {
                var reg = (user.StudentProfile?.RegNo ?? user.Username).Trim().ToLowerInvariant();
                user.Email = reg.StartsWith("bscs", StringComparison.OrdinalIgnoreCase) ? $"{reg}@szabist.pk" : $"bscs{reg}@szabist.pk";
                user.UpdatedAtUtc = now;
                _users.Update(user);
                await _unitOfWork.SaveChangesAsync(ct);
            }
        }

        if (string.IsNullOrWhiteSpace(user.Email))
        {
            throw new AppException("ACCOUNT_UNAVAILABLE", "Cannot send code to this account.", 400);
        }

        if ((now - record.UpdatedAtUtc).TotalSeconds < 30)
        {
            throw new AppException("RATE_LIMITED", "Please wait a few seconds before requesting another code.", 429);
        }

        var newCode = RandomNumberGenerator.GetInt32(100000, 1000000).ToString("D6");
        record.CodeHash = _tokens.HashToken(newCode);
        record.ExpiresAtUtc = now.AddMinutes(10);
        record.Attempts = 0;
        record.UpdatedAtUtc = now;
        _twoFactor.Update(record);

        var email = TwoFactorEmail.Create(
            user.FullName ?? user.Username,
            user.Email,
            newCode);
        var sent = await _email.TrySendAsync(email, ct);
        Console.ForegroundColor = sent ? ConsoleColor.Green : ConsoleColor.Yellow;
        Console.WriteLine($"\n[CAMPUSKEY 2FA RESEND] {(sent ? "Email sent to" : "Delivery pending for")} {user.Email}. Verification Code: {newCode}\n");
        Console.ResetColor();

        await _audit.AddAsync(Audit(user.Id, "auth.2fa_resend", null, null), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return new ResendTwoFactorResult(true, MaskEmail(user.Email), "A new verification code has been sent.");
    }

    public async Task<LoginResult> RefreshAsync(string refreshToken, string? ipAddress, string? userAgent, CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var hash = _tokens.HashToken(refreshToken);
        var existing = await _refreshTokens.FindByHashAsync(hash, ct);

        if (existing is null)
        {
            throw new AppException("INVALID_REFRESH_TOKEN", "The refresh token is not valid.", 401);
        }

        if (existing.RevokedAtUtc is not null)
        {
            // A revoked token presented again means the value leaked; kill the family.
            await _refreshTokens.RevokeFamilyAsync(existing.FamilyId, now, ct);
            await _audit.AddAsync(Audit(existing.UserId, "auth.refresh_reuse_detected", ipAddress, userAgent), ct);
            await _unitOfWork.SaveChangesAsync(ct);

            throw new AppException("REFRESH_REUSE_DETECTED", "The session was terminated for security reasons. Sign in again.", 401);
        }

        if (existing.ExpiresAtUtc <= now)
        {
            throw new AppException("REFRESH_EXPIRED", "The session has expired. Sign in again.", 401);
        }

        if (!existing.User.IsActive)
        {
            throw new AppException("ACCOUNT_DISABLED", "This account has been disabled. Contact the administrator.", 403);
        }

        var result = await IssueTokensAsync(existing.User, existing.FamilyId, ipAddress, userAgent, now, ct);
        existing.RevokedAtUtc = now;
        existing.ReplacedByTokenHash = _tokens.HashToken(result.RefreshToken!);
        existing.UpdatedAtUtc = now;
        _refreshTokens.Update(existing);

        await _unitOfWork.SaveChangesAsync(ct);
        return result;
    }

    public async Task LogoutAsync(string refreshToken, CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var existing = await _refreshTokens.FindByHashAsync(_tokens.HashToken(refreshToken), ct);

        if (existing is null || existing.RevokedAtUtc is not null)
        {
            return; // Logout is idempotent.
        }

        existing.RevokedAtUtc = now;
        existing.UpdatedAtUtc = now;
        _refreshTokens.Update(existing);
        await _audit.AddAsync(Audit(existing.UserId, "auth.logout", null, null), ct);
        await _unitOfWork.SaveChangesAsync(ct);
    }

    public async Task ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var user = await _users.GetByIdAsync(userId, ct) ?? throw AppException.NotFound("User");

        if (!_passwords.Verify(user.PasswordHash, request.CurrentPassword))
        {
            throw AppException.Validation("INVALID_CURRENT_PASSWORD", "The current password is not correct.");
        }

        var errors = PasswordPolicy.Validate(request.NewPassword);
        if (errors.Count > 0)
        {
            throw AppException.Validation("WEAK_PASSWORD", "The new password does not meet the policy.", errors);
        }

        if (_passwords.Verify(user.PasswordHash, request.NewPassword))
        {
            throw AppException.Validation("PASSWORD_UNCHANGED", "The new password must be different from the current one.");
        }

        user.PasswordHash = _passwords.Hash(request.NewPassword);
        user.MustChangePassword = false;
        user.UpdatedAtUtc = now;
        _users.Update(user);

        // Every other session is invalidated; the client signs in again.
        await _refreshTokens.RevokeAllForUserAsync(userId, now, ct);
        await _audit.AddAsync(Audit(userId, "auth.password_changed", null, null), ct);
        await _unitOfWork.SaveChangesAsync(ct);
    }

    public async Task<MeResponse> GetMeAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _users.GetByIdAsync(userId, ct) ?? throw AppException.NotFound("User");
        return MapUser(user);
    }

    private async Task<LoginResult> IssueTokensAsync(
        User user,
        Guid familyId,
        string? ipAddress,
        string? userAgent,
        DateTime now,
        CancellationToken ct)
    {
        var access = _tokens.CreateAccessToken(user);
        var refresh = _tokens.CreateRefreshToken();
        var expiresAt = now.Add(_tokens.RefreshTokenLifetime);

        await _refreshTokens.AddAsync(new RefreshToken
        {
            UserId = user.Id,
            FamilyId = familyId,
            TokenHash = _tokens.HashToken(refresh),
            ExpiresAtUtc = expiresAt,
            CreatedByIp = ipAddress,
            UserAgent = userAgent,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        return new LoginResult(access.Token, access.ExpiresAtUtc, refresh, expiresAt, MapUser(user));
    }

    private static MeResponse MapUser(User user)
    {
        var profile = user.StudentProfile;
        return new MeResponse(
            user.Id,
            user.Username,
            user.Role.ToString(),
            user.FullName,
            user.Email,
            user.Phone,
            user.DepartmentId,
            user.MustChangePassword,
            profile is null
                ? null
                : new StudentProfileDto(profile.RegNo, profile.Program, profile.Batch, profile.DepartmentId, profile.Semester));
    }

    private static string MaskEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return "registered email";
        var atIndex = email.IndexOf('@');
        if (atIndex <= 1) return email;
        var name = email[..atIndex];
        var domain = email[atIndex..];
        if (name.Length <= 2)
        {
            return $"{name[0]}*{domain}";
        }
        return $"{name[0]}***{name[^1]}{domain}";
    }

    private static AuditLog Audit(Guid userId, string action, string? ipAddress, string? userAgent) => new()
    {
        UserId = userId,
        Action = action,
        Entity = "User",
        EntityId = userId.ToString(),
        IpAddress = ipAddress,
        UserAgent = userAgent,
    };
}
