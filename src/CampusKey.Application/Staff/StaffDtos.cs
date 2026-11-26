namespace CampusKey.Application.Staff;

/// <summary>
/// Super Admin-only staff account management. Staff accounts are created with a
/// one-time temporary password and, when an email address is supplied, the
/// credentials are emailed immediately.
/// </summary>
public sealed record CreateStaffRequest(
    string FullName,
    string Username,
    string Role,
    string? Email = null,
    string? Phone = null,
    Guid? DepartmentId = null);

public sealed record StaffAccountDto(
    Guid Id,
    string Username,
    string FullName,
    string? Email,
    string? Phone,
    string Role,
    Guid? DepartmentId,
    string? DepartmentName,
    bool IsActive,
    bool MustChangePassword,
    DateTime? LastLoginAtUtc,
    DateTime CreatedAtUtc);

public sealed record CreateStaffResult(
    StaffAccountDto Staff,
    string Username,
    string TemporaryPassword,
    bool EmailSent = false);

public sealed record SetStaffActiveRequest(bool IsActive);
