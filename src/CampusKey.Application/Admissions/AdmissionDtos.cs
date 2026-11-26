namespace CampusKey.Application.Admissions;

public sealed record SubmitAdmissionRequest(
    string FullName,
    string RegNo,
    Guid DepartmentId,
    string? Email = null,
    string? Phone = null,
    string? Program = null,
    string? Batch = null);

public sealed record AdmissionDto(
    Guid Id,
    string FullName,
    string RegNo,
    string? Email,
    string? Phone,
    string? Program,
    string? Batch,
    Guid? DepartmentId,
    string? DepartmentName,
    string Status,
    DateTime SubmittedAtUtc,
    DateTime? ReviewedAtUtc,
    string? RejectionReason);

/// <summary>
/// Returned once to the reviewing administrator. The temporary password is not
/// stored in plain text and cannot be retrieved later. <see cref="EmailSent"/>
/// reports whether the credentials email was accepted by SMTP; when false the
/// administrator must share the password manually.
/// </summary>
public sealed record ApproveAdmissionResult(
    AdmissionDto Application,
    string Username,
    string TemporaryPassword,
    bool EmailSent = false);

public sealed record RejectAdmissionRequest(string Reason);
