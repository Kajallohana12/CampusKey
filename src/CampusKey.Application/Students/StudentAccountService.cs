using System.Security.Cryptography;
using CampusKey.Application.Abstractions;
using CampusKey.Application.Common;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Students;

public interface IStudentAccountService
{
    Task<IReadOnlyList<StudentAccountDto>> ListAsync(
        Guid administratorId,
        CancellationToken ct = default);

    Task<CreateStudentResult> CreateAsync(
        CreateStudentRequest request,
        Guid administratorId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);
}

/// <summary>
/// Lets Department Admins and Super Admins create student accounts directly
/// when a student is admitted outside the public application form. The account
/// starts with a one-time temporary password and a forced password change.
/// </summary>
public class StudentAccountService : IStudentAccountService
{
    private const string TemporaryPasswordAlphabet =
        "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

    private readonly IUserRepository _users;
    private readonly IStudentApplicationRepository _applications;
    private readonly IDepartmentRepository _departments;
    private readonly INotificationRepository _notifications;
    private readonly IAuditLogRepository _audit;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordService _passwords;
    private readonly IEmailSender _email;
    private readonly TimeProvider _clock;

    public StudentAccountService(
        IUserRepository users,
        IStudentApplicationRepository applications,
        IDepartmentRepository departments,
        INotificationRepository notifications,
        IAuditLogRepository audit,
        IUnitOfWork unitOfWork,
        IPasswordService passwords,
        IEmailSender email,
        TimeProvider clock)
    {
        _users = users;
        _applications = applications;
        _departments = departments;
        _notifications = notifications;
        _audit = audit;
        _unitOfWork = unitOfWork;
        _passwords = passwords;
        _email = email;
        _clock = clock;
    }

    public async Task<IReadOnlyList<StudentAccountDto>> ListAsync(
        Guid administratorId,
        CancellationToken ct = default)
    {
        var administrator = await LoadAdministratorAsync(administratorId, ct);
        var students = await _users.ListStudentsAsync(ScopeOf(administrator), ct);
        return students.Select(Map).ToList();
    }

    public async Task<CreateStudentResult> CreateAsync(
        CreateStudentRequest request,
        Guid administratorId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var administrator = await LoadAdministratorAsync(administratorId, ct);

        var fullName = Clean(request.FullName) ?? string.Empty;
        var regNo = (Clean(request.RegNo) ?? string.Empty).ToUpperInvariant();
        var email = Clean(request.Email)?.ToLowerInvariant();
        var phone = Clean(request.Phone);
        var program = Clean(request.Program);
        var batch = Clean(request.Batch);

        if (fullName.Length is < 3 or > 160)
        {
            throw AppException.Validation("INVALID_FULL_NAME", "Full name must be between 3 and 160 characters.");
        }

        if (regNo.Length is < 3 or > 32)
        {
            throw AppException.Validation("INVALID_REG_NO", "Registration number must be between 3 and 32 characters.");
        }

        if (email is { Length: > 160 } || (email is not null && !email.Contains('@')))
        {
            throw AppException.Validation("INVALID_EMAIL", "Enter a valid email address.");
        }

        if (phone is { Length: > 32 })
        {
            throw AppException.Validation("INVALID_PHONE", "Phone number is too long.");
        }

        if (program is { Length: > 128 } || batch is { Length: > 32 })
        {
            throw AppException.Validation("INVALID_PROGRAM", "Program or batch value is too long.");
        }

        if (request.Semester is < 1 or > 16)
        {
            throw AppException.Validation("INVALID_SEMESTER", "Semester must be between 1 and 16.");
        }

        var departmentId = ResolveDepartment(administrator, request.DepartmentId);
        var department = await _departments.GetByIdAsync(departmentId, ct)
            ?? throw AppException.Validation("INVALID_DEPARTMENT", "The selected department does not exist.");

        if (!department.IsActive)
        {
            throw AppException.Validation("INVALID_DEPARTMENT", "The selected department is not active.");
        }

        if (await _users.UsernameExistsAsync(regNo, ct) ||
            await _applications.HasActiveForRegNoAsync(regNo, ct))
        {
            throw AppException.Conflict(
                "REG_NO_IN_USE",
                "An account or active application already exists for this registration number.");
        }

        if (email is not null &&
            (await _users.EmailExistsAsync(email, ct) || await _applications.HasActiveForEmailAsync(email, ct)))
        {
            throw AppException.Conflict("EMAIL_IN_USE", "An account or active application already uses this email address.");
        }

        var temporaryPassword = NewTemporaryPassword();
        var student = new User
        {
            Username = regNo,
            Role = Role.Student,
            FullName = fullName,
            Email = email,
            Phone = phone,
            DepartmentId = department.Id,
            PasswordHash = _passwords.Hash(temporaryPassword),
            MustChangePassword = true,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        student.StudentProfile = new StudentProfile
        {
            UserId = student.Id,
            RegNo = regNo,
            Program = program,
            Batch = batch,
            DepartmentId = department.Id,
            Semester = request.Semester,
            AdmissionDate = DateOnly.FromDateTime(now),
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _users.AddAsync(student, ct);

        await _notifications.AddAsync(new Notification
        {
            UserId = student.Id,
            Title = "CampusKey account created",
            Body = $"Welcome to CampusKey, {student.FullName}. Your account is {student.Username}. "
                + "Sign in with the temporary password sent to your email or provided by your department and choose a new password.",
            Type = NotificationType.Approval,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _audit.AddAsync(new AuditLog
        {
            UserId = administrator.Id,
            Action = "student.created",
            Entity = nameof(User),
            EntityId = student.Id.ToString(),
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
                    student.Username,
                    temporaryPassword),
                ct);
        }

        var dto = new StudentAccountDto(
            student.Id,
            student.Username,
            student.FullName,
            student.Email,
            student.Phone,
            department.Id,
            department.Name,
            program,
            batch,
            request.Semester,
            student.MustChangePassword,
            student.CreatedAtUtc);

        return new CreateStudentResult(
            dto,
            student.Username,
            temporaryPassword,
            emailSent);
    }

    private async Task<User> LoadAdministratorAsync(Guid administratorId, CancellationToken ct)
    {
        var administrator = await _users.GetByIdAsync(administratorId, ct)
            ?? throw AppException.NotFound("Administrator");

        if (administrator.Role is not (Role.DepartmentAdmin or Role.SuperAdmin))
        {
            throw AppException.Forbidden("Only Department Admins and Super Admins can manage student accounts.");
        }

        return administrator;
    }

    private static Guid? ScopeOf(User administrator) => administrator.Role switch
    {
        Role.SuperAdmin => null,
        Role.DepartmentAdmin => administrator.DepartmentId
            ?? throw AppException.Forbidden("Your account is not assigned to a department."),
        _ => throw AppException.Forbidden("Only Department Admins and Super Admins can manage student accounts."),
    };

    private static Guid ResolveDepartment(User administrator, Guid? requestedDepartmentId)
    {
        if (administrator.Role == Role.SuperAdmin)
        {
            return requestedDepartmentId is { } requested && requested != Guid.Empty
                ? requested
                : throw AppException.Validation("INVALID_DEPARTMENT", "Select a department.");
        }

        var departmentId = administrator.DepartmentId
            ?? throw AppException.Forbidden("Your account is not assigned to a department.");

        if (requestedDepartmentId is { } selected && selected != Guid.Empty && selected != departmentId)
        {
            throw AppException.Forbidden("Department Admins can only create students in their own department.");
        }

        return departmentId;
    }

    private static StudentAccountDto Map(User student) => new(
        student.Id,
        student.Username,
        student.FullName ?? student.Username,
        student.Email,
        student.Phone,
        student.DepartmentId,
        student.Department?.Name,
        student.StudentProfile?.Program,
        student.StudentProfile?.Batch,
        student.StudentProfile?.Semester,
        student.MustChangePassword,
        student.CreatedAtUtc);

    private static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string NewTemporaryPassword() =>
        $"Ck{RandomNumberGenerator.GetString(TemporaryPasswordAlphabet, 10)}1";
}
