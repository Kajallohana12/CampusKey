namespace CampusKey.Application.Students;

/// <summary>
/// Direct student account creation by a Department Admin or Super Admin. Used
/// for students who are admitted without submitting the public form.
/// </summary>
public sealed record CreateStudentRequest(
    string FullName,
    string RegNo,
    Guid? DepartmentId = null,
    string? Email = null,
    string? Phone = null,
    string? Program = null,
    string? Batch = null,
    int? Semester = null);

public sealed record StudentAccountDto(
    Guid Id,
    string Username,
    string FullName,
    string? Email,
    string? Phone,
    Guid? DepartmentId,
    string? DepartmentName,
    string? Program,
    string? Batch,
    int? Semester,
    bool MustChangePassword,
    DateTime CreatedAtUtc);

/// <summary>
/// Returned once to the creating administrator. The temporary password is not
/// stored in plain text and cannot be retrieved later. <see cref="EmailSent"/>
/// reports whether the credentials email was accepted by SMTP; when false the
/// administrator must share the password manually.
/// </summary>
public sealed record CreateStudentResult(
    StudentAccountDto Student,
    string Username,
    string TemporaryPassword,
    bool EmailSent = false);
