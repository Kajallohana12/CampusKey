namespace CampusKey.Domain.Common;

/// <summary>
/// Base class for all persisted entities. Identifiers are GUIDs so that records
/// can be created client-agnostically and exposed in URLs without implying
/// database ordering.
/// </summary>
public abstract class BaseEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;

    /// <summary>SQL Server rowversion for optimistic concurrency.</summary>
    public byte[]? RowVersion { get; set; }
}
