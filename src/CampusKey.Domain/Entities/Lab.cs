using CampusKey.Domain.Common;
using CampusKey.Domain.Enums;

namespace CampusKey.Domain.Entities;

public class Lab : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? Room { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<LabAdminAssignment> AdminAssignments { get; set; } = new List<LabAdminAssignment>();
    public ICollection<LabStaticPassword> StaticPasswords { get; set; } = new List<LabStaticPassword>();
    public ICollection<LabPasswordRequest> PasswordRequests { get; set; } = new List<LabPasswordRequest>();
}

/// <summary>Maps Lab Admin users to the labs they manage.</summary>
public class LabAdminAssignment : BaseEntity
{
    public Guid LabId { get; set; }
    public Lab Lab { get; set; } = null!;

    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public DateTime AssignedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Static lab password option. The value is encrypted; the dropdown exposes
/// only the label until the lab admin completes a request.
/// </summary>
public class LabStaticPassword : BaseEntity
{
    public Guid LabId { get; set; }
    public Lab Lab { get; set; } = null!;

    public string Label { get; set; } = string.Empty;
    public string PasswordProtected { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public class LabPasswordRequest : BaseEntity
{
    public Guid StudentUserId { get; set; }
    public User Student { get; set; } = null!;

    public Guid LabId { get; set; }
    public Lab Lab { get; set; } = null!;

    public string? Reason { get; set; }
    public LabPasswordRequestStatus Status { get; set; } = LabPasswordRequestStatus.Pending;

    public DateTime RequestedAtUtc { get; set; } = DateTime.UtcNow;
    public Guid? HandledByUserId { get; set; }
    public User? HandledBy { get; set; }
    public DateTime? HandledAtUtc { get; set; }
    public Guid? StaticPasswordId { get; set; }
    public LabStaticPassword? StaticPassword { get; set; }
    public string? AdminNotes { get; set; }
    public string? RejectionReason { get; set; }
    public DateTime? DeliveredAtUtc { get; set; }
}
