using CampusKey.Domain.Common;
using CampusKey.Domain.Enums;

namespace CampusKey.Domain.Entities;

/// <summary>
/// Student application for the digital ID card. One pending request per
/// student is enforced by a filtered unique index.
/// </summary>
public class CardRequest : BaseEntity
{
    public Guid StudentUserId { get; set; }
    public User Student { get; set; } = null!;

    public CardRequestStatus Status { get; set; } = CardRequestStatus.Pending;
    public Guid? ReviewedByUserId { get; set; }
    public User? ReviewedBy { get; set; }
    public DateTime? ReviewedAtUtc { get; set; }
    public string? RejectionReason { get; set; }
}

/// <summary>
/// Issued digital card. The QR secret is a per-card random value, protected
/// with Data Protection, and never returned to clients.
/// </summary>
public class DigitalCard : BaseEntity
{
    public Guid StudentUserId { get; set; }
    public User Student { get; set; } = null!;

    public string CardNumber { get; set; } = string.Empty;
    public DateTime IssuedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAtUtc { get; set; }
    public CardStatus Status { get; set; } = CardStatus.Active;
    public DateTime? RevokedAtUtc { get; set; }
    public string? RevocationReason { get; set; }
    public string QrSecretProtected { get; set; } = string.Empty;
}

public class CardScanLog : BaseEntity
{
    public Guid DigitalCardId { get; set; }
    public DigitalCard DigitalCard { get; set; } = null!;

    public Guid ScannedByUserId { get; set; }
    public User ScannedBy { get; set; } = null!;

    public CardScanPurpose Purpose { get; set; }
    public Guid? ContextId { get; set; }
    public string? IpAddress { get; set; }
}

/// <summary>
/// 512-D face embedding, serialized with System.Text.Json and protected with
/// Data Protection. Raw face images are never persisted.
/// </summary>
public class FaceEmbedding : BaseEntity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public string EmbeddingProtected { get; set; } = string.Empty;
    public string ModelName { get; set; } = string.Empty;
    public string ModelVersion { get; set; } = string.Empty;
    public double LivenessScore { get; set; }
    public double QualityScore { get; set; }
    public DateTime ConsentAtUtc { get; set; }
    public string ConsentVersion { get; set; } = "1.0";
    public bool IsActive { get; set; } = true;
    public DateTime RegisteredAtUtc { get; set; } = DateTime.UtcNow;
}

public class FaceVerificationAttempt : BaseEntity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public FaceVerificationPurpose Purpose { get; set; }
    public bool Success { get; set; }
    public double? CosineDistance { get; set; }
    public double? LivenessScore { get; set; }
    public string? FailureReason { get; set; }
    public string? IpAddress { get; set; }
    public string? DeviceInfo { get; set; }
}

/// <summary>One-time nonce for active liveness challenges (replay prevention).</summary>
public class FaceLivenessChallenge : BaseEntity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public string Nonce { get; set; } = string.Empty;
    public string ChallengeType { get; set; } = string.Empty;
    public DateTime IssuedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAtUtc { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
    public bool IsUsed { get; set; }
}
