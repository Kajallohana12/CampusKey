using System.Data;
using System.Text.RegularExpressions;
using CampusKey.Application.Abstractions;
using CampusKey.Application.Auth;
using CampusKey.Application.Common;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Setup;

public interface ISetupService
{
    Task<SetupStatusDto> GetStatusAsync(CancellationToken ct = default);

    Task<SetupResult> CreateFirstAdministratorAsync(
        SetupRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);
}

/// <summary>
/// One-time first-run setup. It is only available while the Users table is
/// empty, so a fresh installation can create its first Super Admin without any
/// seeded or demo credentials.
/// </summary>
public partial class SetupService : ISetupService
{
    private readonly IUserRepository _users;
    private readonly IDepartmentRepository _departments;
    private readonly IAuditLogRepository _audit;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordService _passwords;
    private readonly TimeProvider _clock;

    public SetupService(
        IUserRepository users,
        IDepartmentRepository departments,
        IAuditLogRepository audit,
        IUnitOfWork unitOfWork,
        IPasswordService passwords,
        TimeProvider clock)
    {
        _users = users;
        _departments = departments;
        _audit = audit;
        _unitOfWork = unitOfWork;
        _passwords = passwords;
        _clock = clock;
    }

    public async Task<SetupStatusDto> GetStatusAsync(CancellationToken ct = default)
    {
        var departments = await _departments.ListActiveAsync(ct);
        var requiresSetup = !await _users.AnyAsync(ct);
        return new SetupStatusDto(requiresSetup, departments.Count);
    }

    public Task<SetupResult> CreateFirstAdministratorAsync(
        SetupRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default) =>
        // Serializable keeps the "is the Users table empty?" check and the
        // insert atomic: two concurrent setup requests can no longer both win.
        _unitOfWork.ExecuteInTransactionAsync(
            token => CreateFirstAdministratorCoreAsync(request, ipAddress, userAgent, token),
            IsolationLevel.Serializable,
            ct);

    private async Task<SetupResult> CreateFirstAdministratorCoreAsync(
        SetupRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var fullName = Clean(request.FullName) ?? string.Empty;
        var username = (Clean(request.Username) ?? string.Empty).ToLowerInvariant();
        var email = Clean(request.Email)?.ToLowerInvariant();
        var phone = Clean(request.Phone);

        if (await _users.AnyAsync(ct))
        {
            throw AppException.Conflict(
                "SETUP_ALREADY_COMPLETED",
                "CampusKey has already been set up. Sign in with an administrator account.");
        }

        if (fullName.Length is < 3 or > 160)
        {
            throw AppException.Validation("INVALID_FULL_NAME", "Full name must be between 3 and 160 characters.");
        }

        if (username.Length is < 3 or > 64 || !UsernameRegex().IsMatch(username))
        {
            throw AppException.Validation(
                "INVALID_USERNAME",
                "Username must be 3–64 characters and may contain letters, digits, dots, underscores and hyphens.");
        }

        if (email is null || email.Length > 160 || !email.Contains('@'))
        {
            throw AppException.Validation("INVALID_EMAIL", "Enter a valid email address.");
        }

        if (phone is { Length: > 32 })
        {
            throw AppException.Validation("INVALID_PHONE", "Phone number is too long.");
        }

        var passwordErrors = PasswordPolicy.Validate(request.Password);
        if (passwordErrors.Count > 0)
        {
            throw AppException.Validation(
                "WEAK_PASSWORD",
                "The password does not meet the policy.",
                passwordErrors);
        }

        if (await _users.UsernameExistsAsync(username, ct))
        {
            throw AppException.Conflict("USERNAME_IN_USE", "That username is already in use.");
        }

        if (await _users.EmailExistsAsync(email, ct))
        {
            throw AppException.Conflict("EMAIL_IN_USE", "That email address is already in use.");
        }

        var administrator = new User
        {
            Username = username,
            Role = Role.SuperAdmin,
            FullName = fullName,
            Email = email,
            Phone = phone,
            PasswordHash = _passwords.Hash(request.Password),
            MustChangePassword = false,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _users.AddAsync(administrator, ct);
        await _audit.AddAsync(new AuditLog
        {
            UserId = administrator.Id,
            Action = "setup.completed",
            Entity = nameof(User),
            EntityId = administrator.Id.ToString(),
            IpAddress = ipAddress,
            UserAgent = userAgent,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _unitOfWork.SaveChangesAsync(ct);

        // Fail closed if a concurrent setup won the race: throwing here rolls
        // the insert back, so exactly one Super Admin survives.
        if (await _users.CountAsync(role: null, departmentId: null, ct) > 1)
        {
            throw AppException.Conflict(
                "SETUP_ALREADY_COMPLETED",
                "CampusKey has already been set up. Sign in with an administrator account.");
        }

        return new SetupResult(
            administrator.Id,
            administrator.Username,
            administrator.FullName ?? administrator.Username,
            email);
    }

    private static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    [GeneratedRegex("^[A-Za-z0-9._-]+$")]
    private static partial Regex UsernameRegex();
}
