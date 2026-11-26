using CampusKey.Domain.Common;
using CampusKey.Domain.Enums;

namespace CampusKey.Domain.Entities;

/// <summary>Sports equipment managed by the Student Support Centre (SSC).</summary>
public class SportsEquipment : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public int TotalQuantity { get; set; }
    public int AvailableQuantity { get; set; }
    public string? Condition { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<SportsEquipmentLoan> Loans { get; set; } = new List<SportsEquipmentLoan>();
}

public class SportsEquipmentLoan : BaseEntity
{
    public Guid EquipmentId { get; set; }
    public SportsEquipment Equipment { get; set; } = null!;

    public Guid StudentUserId { get; set; }
    public User Student { get; set; } = null!;

    public Guid IssuedByUserId { get; set; }
    public User IssuedBy { get; set; } = null!;

    public int Quantity { get; set; }
    public DateTime IssuedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime DueAtUtc { get; set; }
    public DateTime? ReturnedAtUtc { get; set; }
    public Guid? ReturnedToUserId { get; set; }
    public User? ReturnedTo { get; set; }

    public SportsEquipmentLoanStatus Status { get; set; } = SportsEquipmentLoanStatus.Active;
    public string? Notes { get; set; }
}

/// <summary>Stored automatic or manually generated report artifact.</summary>
public class GeneratedReport : BaseEntity
{
    public ReportType Type { get; set; }
    public ReportFormat Format { get; set; } = ReportFormat.Html;
    public DateTime PeriodStartUtc { get; set; }
    public DateTime PeriodEndUtc { get; set; }
    public Guid? GeneratedByUserId { get; set; }
    public User? GeneratedBy { get; set; }
    public string FilePath { get; set; } = string.Empty;
}
