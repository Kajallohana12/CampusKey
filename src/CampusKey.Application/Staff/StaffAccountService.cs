using System.Data;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using CampusKey.Application.Abstractions;
using CampusKey.Application.Common;
using CampusKey.Application.Students;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Staff;

public interface IStaffAccountService
{
    Task<IReadOnlyList<StaffAccountDto>> ListAsync(
        Guid administratorId,
        CancellationToken ct = default);

    Task<CreateStaffResult> CreateAsync(
        CreateStaffRequest request,
        Guid administratorId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<StaffAccountDto> SetActiveAsync(
        Guid staffId,
        SetStaffActiveRequest request,
        Guid administratorId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);
}

/// <summary>
/// Super Admin staff-account management. Department Admins, Exam Admins,
/// Librarians, Lab Admins, Guards and SSC officers are created here with a
/// one-time temporary password. No staff account is ever seeded.
/// </summary>
public partial class StaffAccountService : IStaffAccountService
{
    private const string TemporaryPasswordAlphabet =
        "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

    private readonly IUserRepository _users;
    private readonly IDepartmentRepository _departments;
    private readonly IRefreshTokenRepository _refreshTokens;
    private readonly INotificationRepository _notifications;
    private readonly IAuditLogRepository _audit;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordService _passwords;
    private readonly IEmailSender _email;
    private readonly TimeProvider _clock;

    public StaffAccountService(
        IUserRepository users,
        IDepartmentRepository departments,
        IRefreshTokenRepository refreshTokens,
        INotificationRepository notifications,
        IAuditLogRepository audit,
        IUnitOfWork unitOfWork,
        IPasswordService passwords,
        IEmailSender email,
        TimeProvider clock)
    {
        _users = users;
        _departments = departments;
        _refreshTokens = refreshTokens;
        _notifications = notifications;
        _audit = audit;
        _unitOfWork = unitOfWork;
        _passwords = passwords;
        _email = email;
        _clock = clock;
    }

    public async Task<IReadOnlyList<StaffAccountDto>> ListAsync(
        Guid administratorId,
        CancellationToken ct = default)
    {
        await LoadSuperAdminAsync(administratorId, ct);
        var staff = await _users.ListStaffAsync(ct);
        return staff.Select(Map).ToList();
    }

    public async Task<CreateStaffResult> CreateAsync(
        CreateStaffRequest request,
        Guid administratorId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var administrator = await LoadSuperAdminAsync(administratorId, ct);

        var fullName = Clean(request.FullName) ?? string.Empty;
        var username = (Clean(request.Username) ?? string.Empty).ToLowerInvariant();
        var email = Clean(request.Email)?.ToLowerInvariant();
        var phone = Clean(request.Phone);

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

        if (email is { Length: > 160 } || (email is not null && !email.Contains('@')))
        {
            throw AppException.Validation("INVALID_EMAIL", "Enter a valid email address.");
        }

        if (phone is { Length: > 32 })
        {
            throw AppException.Validation("INVALID_PHONE", "Phone number is too long.");
        }

        if (!Enum.TryParse<Role>(request.Role, ignoreCase: true, out var role) ||
            !Enum.IsDefined(role) ||
            role == Role.Student)
        {
            throw AppException.Validation(
                "INVALID_ROLE",
                "Select a staff role. Student accounts are created from Admissions or Students.");
        }

        Department? department = null;
        if (request.DepartmentId is { } requestedDepartmentId && requestedDepartmentId != Guid.Empty)
        {
            department = await _departments.GetByIdAsync(requestedDepartmentId, ct)
                ?? throw AppException.Validation("INVALID_DEPARTMENT", "The selected department does not exist.");

            if (!department.IsActive)
            {
                throw AppException.Validation("INVALID_DEPARTMENT", "The selected department is not active.");
            }
        }

        if (role == Role.DepartmentAdmin && department is null)
        {
            throw AppException.Validation(
                "DEPARTMENT_REQUIRED",
                "Select the department this Department Admin will manage.");
        }

        if (await _users.UsernameExistsAsync(username, ct))
        {
            throw AppException.Conflict("USERNAME_IN_USE", "That username is already in use.");
        }

        if (email is not null && await _users.EmailExistsAsync(email, ct))
        {
            throw AppException.Conflict("EMAIL_IN_USE", "That email address is already in use.");
        }

        var temporaryPassword = NewTemporaryPassword();
        var staff = new User
        {
            Username = username,
            Role = role,
            FullName = fullName,
            Email = email,
            Phone = phone,
            DepartmentId = department?.Id,
            Department = department,
            PasswordHash = _passwords.Hash(temporaryPassword),
            MustChangePassword = true,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _users.AddAsync(staff, ct);

        await _notifications.AddAsync(new Notification
        {
            UserId = staff.Id,
            Title = "CampusKey staff account created",
            Body = $"Welcome to CampusKey, {staff.FullName}. Your account is {staff.Username}. "
                + "Sign in with the temporary password sent to your email or provided by the Super Admin, then choose a new password.",
            Type = NotificationType.Approval,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _audit.AddAsync(new AuditLog
        {
            UserId = administrator.Id,
            Action = "staff.created",
            Entity = nameof(User),
            EntityId = staff.Id.ToString(),
            IpAddress = ipAddress,
            UserAgent = userAgent,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _unitOfWork.SaveChangesAsync(ct);

        var emailSent = false;
        if (email is not null)
        {
            emailSent = await _email.TrySendAsync(
                AccountCredentialsEmail.Create(
                    fullName,
                    email,
                    staff.Username,
                    temporaryPassword,
                    "staff"),
                ct);
        }

        return new CreateStaffResult(Map(staff), staff.Username, temporaryPassword, emailSent);
    }

    public Task<StaffAccountDto> SetActiveAsync(
        Guid staffId,
        SetStaffActiveRequest request,
        Guid administratorId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default) =>
        // Serializable plus the post-update check below makes "at least one
        // active Super Admin remains" hold even when two admins deactivate each
        // other at the same time: the loser rolls back instead of locking out.
        _unitOfWork.ExecuteInTransactionAsync(
            token => SetActiveCoreAsync(staffId, request, administratorId, ipAddress, userAgent, token),
            IsolationLevel.Serializable,
            ct);

    private async Task<StaffAccountDto> SetActiveCoreAsync(
        Guid staffId,
        SetStaffActiveRequest request,
        Guid administratorId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var administrator = await LoadSuperAdminAsync(administratorId, ct);
        var staff = await _users.GetByIdAsync(staffId, ct)
            ?? throw AppException.NotFound("Staff account");

        if (staff.Role == Role.Student)
        {
            throw AppException.Validation(
                "NOT_STAFF",
                "Student accounts are managed from the Students page, not staff management.");
        }

        if (!request.IsActive)
        {
            if (staff.Id == administrator.Id)
            {
                throw AppException.Validation(
                    "CANNOT_DISABLE_SELF",
                    "You cannot disable your own account.");
            }

            if (staff.Role == Role.SuperAdmin)
            {
                var staffList = await _users.ListStaffAsync(ct);
                var otherActiveSuperAdmins = staffList.Count(s =>
                    s.Role == Role.SuperAdmin &&
                    s.IsActive &&
                    s.Id != staff.Id);

                if (otherActiveSuperAdmins == 0)
                {
                    throw AppException.Validation(
                        "LAST_SUPER_ADMIN",
                        "At least one active Super Admin must remain.");
                }
            }
        }

        staff.IsActive = request.IsActive;
        staff.UpdatedAtUtc = now;
        _users.Update(staff);

        if (!request.IsActive)
        {
            await _refreshTokens.RevokeAllForUserAsync(staff.Id, now, ct);
        }

        await _audit.AddAsync(new AuditLog
        {
            UserId = administrator.Id,
            Action = request.IsActive ? "staff.activated" : "staff.deactivated",
            Entity = nameof(User),
            EntityId = staff.Id.ToString(),
            IpAddress = ipAddress,
            UserAgent = userAgent,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _unitOfWork.SaveChangesAsync(ct);

        if (!request.IsActive && staff.Role == Role.SuperAdmin)
        {
            var activeSuperAdmins = (await _users.ListStaffAsync(ct)).Count(s =>
                s.Role == Role.SuperAdmin && s.IsActive);

            if (activeSuperAdmins == 0)
            {
                throw AppException.Validation(
                    "LAST_SUPER_ADMIN",
                    "At least one active Super Admin must remain.");
            }
        }

        return Map(staff);
    }

    private async Task<User> LoadSuperAdminAsync(Guid administratorId, CancellationToken ct)
    {
        var administrator = await _users.GetByIdAsync(administratorId, ct)
            ?? throw AppException.NotFound("Administrator");

        if (administrator.Role != Role.SuperAdmin)
        {
            throw AppException.Forbidden("Only a Super Admin can manage staff accounts.");
        }

        return administrator;
    }

    private static StaffAccountDto Map(User staff) => new(
        staff.Id,
        staff.Username,
        staff.FullName ?? staff.Username,
        staff.Email,
        staff.Phone,
        staff.Role.ToString(),
        staff.DepartmentId,
        staff.Department?.Name,
        staff.IsActive,
        staff.MustChangePassword,
        staff.LastLoginAtUtc,
        staff.CreatedAtUtc);

    private static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string NewTemporaryPassword() =>
        $"Ck{RandomNumberGenerator.GetString(TemporaryPasswordAlphabet, 10)}1";

    [GeneratedRegex("^[A-Za-z0-9._-]+$")]
    private static partial Regex UsernameRegex();
}
