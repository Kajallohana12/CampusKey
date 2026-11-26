using CampusKey.Domain.Common;
using CampusKey.Domain.Enums;

namespace CampusKey.Domain.Entities;

/// <summary>A student's request for an item.</summary>
public class BorrowPost : BaseEntity
{
    public Guid OwnerUserId { get; set; }
    public User Owner { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Category { get; set; }
    public string? PresetKey { get; set; }
    public BorrowPostStatus Status { get; set; } = BorrowPostStatus.Open;

    public ICollection<BorrowOffer> Offers { get; set; } = new List<BorrowOffer>();
    public ICollection<BorrowHandover> Handovers { get; set; } = new List<BorrowHandover>();
}

/// <summary>Another student's response offering to lend the item.</summary>
public class BorrowOffer : BaseEntity
{
    public Guid PostId { get; set; }
    public BorrowPost Post { get; set; } = null!;

    public Guid LenderUserId { get; set; }
    public User Lender { get; set; } = null!;

    public string? Message { get; set; }
    public string? ItemPhoto { get; set; }
    public DateTime? AvailableFromUtc { get; set; }
    public DateTime? ReturnDueUtc { get; set; }
    public BorrowOfferStatus Status { get; set; } = BorrowOfferStatus.Pending;
    public DateTime? RespondedAtUtc { get; set; }
}

/// <summary>
/// Confirmed handover. The lender verified the borrower by scanning the
/// borrower's rotating card QR, set the return time and uploaded 3-4
/// condition photos.
/// </summary>
public class BorrowHandover : BaseEntity
{
    public Guid PostId { get; set; }
    public BorrowPost Post { get; set; } = null!;

    public Guid OfferId { get; set; }
    public BorrowOffer Offer { get; set; } = null!;

    public Guid LenderUserId { get; set; }
    public User Lender { get; set; } = null!;

    public Guid BorrowerUserId { get; set; }
    public User Borrower { get; set; } = null!;

    public DateTime HandedOverAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime DueAtUtc { get; set; }
    public DateTime? ReturnedAtUtc { get; set; }
    public BorrowHandoverStatus Status { get; set; } = BorrowHandoverStatus.Active;

    public string BorrowerVerifiedVia { get; set; } = "QrScan";
    public Guid? BorrowerScanLogId { get; set; }
    public CardScanLog? BorrowerScanLog { get; set; }

    public string? HandoverNotes { get; set; }
    public string? ReturnNotes { get; set; }

    public ICollection<BorrowConditionPhoto> ConditionPhotos { get; set; } = new List<BorrowConditionPhoto>();
    public ICollection<BorrowOverdueReport> OverdueReports { get; set; } = new List<BorrowOverdueReport>();
}

public class BorrowConditionPhoto : BaseEntity
{
    public Guid HandoverId { get; set; }
    public BorrowHandover Handover { get; set; } = null!;

    public PhotoStage Stage { get; set; }
    public string FilePath { get; set; } = string.Empty;
    public string ContentType { get; set; } = "image/jpeg";
    public long FileSizeBytes { get; set; }
    public int SortOrder { get; set; }
    public DateTime CapturedAtUtc { get; set; } = DateTime.UtcNow;
    public Guid UploadedByUserId { get; set; }
}

/// <summary>Automatic report generated when a handover is 30 minutes overdue.</summary>
public class BorrowOverdueReport : BaseEntity
{
    public Guid HandoverId { get; set; }
    public BorrowHandover Handover { get; set; } = null!;

    public int ThresholdMinutes { get; set; } = 30;
    public DateTime GeneratedAtUtc { get; set; } = DateTime.UtcNow;
    public int MinutesOverdue { get; set; }
    public string ReportHtml { get; set; } = string.Empty;
    public DateTime? NotifiedAtUtc { get; set; }
    public DateTime? ResolvedAtUtc { get; set; }
}
