using CampusKey.Domain.Common;
using CampusKey.Domain.Enums;

namespace CampusKey.Domain.Entities;

public class ExamTerm : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string AcademicYear { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public bool IsActive { get; set; }

    public ICollection<AdmitCardRequest> Requests { get; set; } = new List<AdmitCardRequest>();
    public ICollection<AdmitCard> AdmitCards { get; set; } = new List<AdmitCard>();
}

public class AdmitCardRequest : BaseEntity
{
    public Guid StudentUserId { get; set; }
    public User Student { get; set; } = null!;

    public Guid ExamTermId { get; set; }
    public ExamTerm ExamTerm { get; set; } = null!;

    public ExamRequestStatus Status { get; set; } = ExamRequestStatus.Pending;
    public Guid? ReviewedByUserId { get; set; }
    public User? ReviewedBy { get; set; }
    public DateTime? ReviewedAtUtc { get; set; }
    public string? RejectionReason { get; set; }

    // Filled by the Exam Admin on approval.
    public DateOnly? ExamDate { get; set; }
    public TimeOnly? StartTime { get; set; }
    public string? Room { get; set; }
    public string? SeatNo { get; set; }
    public string? Instructions { get; set; }

    public AdmitCard? AdmitCard { get; set; }
}

/// <summary>Issued admit card rendered as HTML from database data.</summary>
public class AdmitCard : BaseEntity
{
    public Guid RequestId { get; set; }
    public AdmitCardRequest Request { get; set; } = null!;

    public Guid StudentUserId { get; set; }
    public User Student { get; set; } = null!;

    public Guid ExamTermId { get; set; }
    public ExamTerm ExamTerm { get; set; } = null!;

    public string CardNumber { get; set; } = string.Empty;
    public Guid SignatureId { get; set; }
    public DigitalSignature Signature { get; set; } = null!;

    public DateTime IssuedAtUtc { get; set; } = DateTime.UtcNow;
    public string? HtmlHash { get; set; }
    public bool IsActive { get; set; } = true;
}

/// <summary>
/// Digital signature used on admit cards. The Exam Admin can upload a new
/// signature at any time; every change is audited.
/// </summary>
public class DigitalSignature : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string SignatoryName { get; set; } = string.Empty;
    public string Designation { get; set; } = string.Empty;
    public string ImagePath { get; set; } = string.Empty;
    public string? ImageHash { get; set; }
    public bool IsActive { get; set; } = true;
    public Guid CreatedByUserId { get; set; }

    public ICollection<AdmitCard> AdmitCards { get; set; } = new List<AdmitCard>();
}
