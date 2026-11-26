using System.Security.Cryptography;
using CampusKey.Application.Abstractions;
using CampusKey.Application.Common;
using CampusKey.Application.Students;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Admissions;

public interface IAdmissionService
{
    Task<AdmissionDto> SubmitAsync(
        SubmitAdmissionRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<IReadOnlyList<AdmissionDto>> ListAsync(
        string? status,
        Guid reviewerId,
        CancellationToken ct = default);

    Task<ApproveAdmissionResult> ApproveAsync(
        Guid applicationId,
        Guid reviewerId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<AdmissionDto> RejectAsync(
        Guid applicationId,
        RejectAdmissionRequest request,
        Guid reviewerId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);
}

/// <summary>
/// Public admission form and the Department Admin review workflow. Approving an
/// application creates the student's account with a one-time temporary password
/// and forces a password change on first login.
/// </summary>
public class AdmissionService : IAdmissionService
{
    private const string TemporaryPasswordAlphabet =
        "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

    private readonly IStudentApplicationRepository _applications;
    private readonly IDepartmentRepository _departments;
    private readonly IUserRepository _users;
    private readonly INotificationRepository _notifications;
    private readonly IAuditLogRepository _audit;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordService _passwords;
    private readonly IEmailSender _email;
    private readonly TimeProvider _clock;

    public AdmissionService(
        IStudentApplicationRepository applications,
        IDepartmentRepository departments,
        IUserRepository users,
        INotificationRepository notifications,
        IAuditLogRepository audit,
        IUnitOfWork unitOfWork,
        IPasswordService passwords,
        IEmailSender email,
        TimeProvider clock)
    {
        _applications = applications;
        _departments = departments;
        _users = users;
        _notifications = notifications;
        _audit = audit;
        _unitOfWork = unitOfWork;
        _passwords = passwords;
        _email = email;
        _clock = clock;
    }

    public async Task<AdmissionDto> SubmitAsync(
        SubmitAdmissionRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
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

        if (request.DepartmentId == Guid.Empty)
        {
            throw AppException.Validation("INVALID_DEPARTMENT", "Select a department.");
        }

        if (email is null)
        {
            throw AppException.Validation(
                "EMAIL_REQUIRED",
                "Enter the email address where your CampusKey credentials should be sent.");
        }

        if (email.Length > 160 || !email.Contains('@'))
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

        var department = await _departments.GetByIdAsync(request.DepartmentId, ct)
            ?? throw AppException.Validation("INVALID_DEPARTMENT", "The selected department does not exist.");

        if (!department.IsActive)
        {
            throw AppException.Validation("INVALID_DEPARTMENT", "The selected department is not accepting applications.");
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

        var application = new StudentApplication
        {
            FullName = fullName,
            RegNo = regNo,
            Email = email,
            Phone = phone,
            Program = program,
            Batch = batch,
            DepartmentId = department.Id,
            Status = ApplicationStatus.Pending,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _applications.AddAsync(application, ct);
        await _audit.AddAsync(Audit(
            null, "admission.submitted", application.Id, ipAddress, userAgent), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return Map(application, department.Name);
    }

    public async Task<IReadOnlyList<AdmissionDto>> ListAsync(
        string? status,
        Guid reviewerId,
        CancellationToken ct = default)
    {
        var reviewer = await LoadReviewerAsync(reviewerId, ct);
        ApplicationStatus? filter = null;

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!Enum.TryParse<ApplicationStatus>(status, ignoreCase: true, out var parsed) ||
                !Enum.IsDefined(parsed))
            {
                throw AppException.Validation(
                    "INVALID_STATUS",
                    "Status must be Pending, Approved or Rejected.");
            }

            filter = parsed;
        }

        Guid? departmentId = reviewer.Role switch
        {
            Role.SuperAdmin => null,
            Role.DepartmentAdmin => reviewer.DepartmentId
                ?? throw AppException.Forbidden("Your account is not assigned to a department."),
            _ => throw AppException.Forbidden("Only Department Admins and Super Admins can review applications."),
        };

        var applications = await _applications.ListAsync(filter, departmentId, ct);
        return applications.Select(a => Map(a, a.Department?.Name)).ToList();
    }

    public async Task<ApproveAdmissionResult> ApproveAsync(
        Guid applicationId,
        Guid reviewerId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var reviewer = await LoadReviewerAsync(reviewerId, ct);
        var application = await _applications.GetByIdAsync(applicationId, ct)
            ?? throw AppException.NotFound("Application");

        EnsureCanReview(reviewer, application);

        if (application.Status != ApplicationStatus.Pending)
        {
            throw AppException.Conflict("APPLICATION_NOT_PENDING", "This application has already been reviewed.");
        }

        if (application.DepartmentId is not { } departmentId)
        {
            throw AppException.Validation("INVALID_DEPARTMENT", "The application has no department.");
        }

        var department = await _departments.GetByIdAsync(departmentId, ct)
            ?? throw AppException.Validation("INVALID_DEPARTMENT", "The application department no longer exists.");

        if (await _users.UsernameExistsAsync(application.RegNo, ct))
        {
            throw AppException.Conflict(
                "USERNAME_IN_USE",
                "A user account already exists for this registration number.");
        }

        var temporaryPassword = NewTemporaryPassword();
        var student = new User
        {
            Username = application.RegNo,
            Role = Role.Student,
            FullName = application.FullName,
            Email = application.Email,
            Phone = application.Phone,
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
            RegNo = application.RegNo,
            Program = application.Program,
            Batch = application.Batch,
            DepartmentId = department.Id,
            AdmissionDate = DateOnly.FromDateTime(now),
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _users.AddAsync(student, ct);

        application.Status = ApplicationStatus.Approved;
        application.ReviewedByUserId = reviewer.Id;
        application.ReviewedAtUtc = now;
        application.UpdatedAtUtc = now;
        _applications.Update(application);

        await _notifications.AddAsync(new Notification
        {
            UserId = student.Id,
            Title = "Admission approved",
            Body = $"Welcome to CampusKey, {student.FullName}. Your account is {student.Username}. "
                + "Sign in with the temporary password sent to your email and choose a new password.",
            Type = NotificationType.Approval,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _audit.AddAsync(Audit(
            reviewer.Id, "admission.approved", application.Id, ipAddress, userAgent), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        var emailSent = false;
        if (!string.IsNullOrWhiteSpace(application.Email))
        {
            emailSent = await _email.TrySendAsync(
                AccountCredentialsEmail.Create(
                    application.FullName,
                    application.Email,
                    student.Username,
                    temporaryPassword),
                ct);
        }

        return new ApproveAdmissionResult(
            Map(application, department.Name),
            student.Username,
            temporaryPassword,
            emailSent);
    }

    public async Task<AdmissionDto> RejectAsync(
        Guid applicationId,
        RejectAdmissionRequest request,
        Guid reviewerId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var reason = Clean(request.Reason) ?? string.Empty;

        if (reason.Length is < 5 or > 512)
        {
            throw AppException.Validation(
                "INVALID_REJECTION_REASON",
                "Provide a rejection reason between 5 and 512 characters.");
        }

        var now = _clock.GetUtcNow().UtcDateTime;
        var reviewer = await LoadReviewerAsync(reviewerId, ct);
        var application = await _applications.GetByIdAsync(applicationId, ct)
            ?? throw AppException.NotFound("Application");

        EnsureCanReview(reviewer, application);

        if (application.Status != ApplicationStatus.Pending)
        {
            throw AppException.Conflict("APPLICATION_NOT_PENDING", "This application has already been reviewed.");
        }

        application.Status = ApplicationStatus.Rejected;
        application.ReviewedByUserId = reviewer.Id;
        application.ReviewedAtUtc = now;
        application.RejectionReason = reason;
        application.UpdatedAtUtc = now;
        _applications.Update(application);

        await _audit.AddAsync(Audit(
            reviewer.Id, "admission.rejected", application.Id, ipAddress, userAgent), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return Map(application, application.Department?.Name);
    }

    private async Task<User> LoadReviewerAsync(Guid reviewerId, CancellationToken ct) =>
        await _users.GetByIdAsync(reviewerId, ct) ?? throw AppException.NotFound("Reviewer");

    private static void EnsureCanReview(User reviewer, StudentApplication application)
    {
        if (reviewer.Role == Role.SuperAdmin)
        {
            return;
        }

        if (reviewer.Role == Role.DepartmentAdmin && reviewer.DepartmentId == application.DepartmentId)
        {
            return;
        }

        throw AppException.Forbidden("Only the Department Admin for this department can review the application.");
    }

    private static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string NewTemporaryPassword() =>
        $"Ck{RandomNumberGenerator.GetString(TemporaryPasswordAlphabet, 10)}1";

    private static AdmissionDto Map(StudentApplication application, string? departmentName) => new(
        application.Id,
        application.FullName,
        application.RegNo,
        application.Email,
        application.Phone,
        application.Program,
        application.Batch,
        application.DepartmentId,
        departmentName,
        application.Status.ToString(),
        application.CreatedAtUtc,
        application.ReviewedAtUtc,
        application.RejectionReason);

    private static AuditLog Audit(
        Guid? userId,
        string action,
        Guid applicationId,
        string? ipAddress,
        string? userAgent) => new()
    {
        UserId = userId,
        Action = action,
        Entity = nameof(StudentApplication),
        EntityId = applicationId.ToString(),
        IpAddress = ipAddress,
        UserAgent = userAgent,
    };
}
