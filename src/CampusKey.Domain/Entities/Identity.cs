using CampusKey.Domain.Common;
using CampusKey.Domain.Enums;

namespace CampusKey.Domain.Entities;

public class Department : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;

    public ICollection<User> Users { get; set; } = new List<User>();
    public ICollection<StudentProfile> StudentProfiles { get; set; } = new List<StudentProfile>();
    public ICollection<StudentApplication> Applications { get; set; } = new List<StudentApplication>();
}

/// <summary>
/// Account for every actor: students and all admin roles. Usernames are
/// immutable and are never edited after creation.
/// </summary>
public class User : BaseEntity
{
    public string Username { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public Role Role { get; set; }
    public string? FullName { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public Guid? DepartmentId { get; set; }
    public Department? Department { get; set; }

    public bool MustChangePassword { get; set; } = true;
    public bool IsActive { get; set; } = true;
    public int FailedLoginCount { get; set; }
    public DateTime? LockoutEndUtc { get; set; }
    public DateTime? LastLoginAtUtc { get; set; }

    public StudentProfile? StudentProfile { get; set; }
    public ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();
    public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
    public ICollection<FaceEmbedding> FaceEmbeddings { get; set; } = new List<FaceEmbedding>();
    public ICollection<FaceVerificationAttempt> FaceVerificationAttempts { get; set; } = new List<FaceVerificationAttempt>();
    public ICollection<CardRequest> CardRequests { get; set; } = new List<CardRequest>();
    public DigitalCard? DigitalCard { get; set; }
    public ICollection<BorrowPost> BorrowPosts { get; set; } = new List<BorrowPost>();
    public ICollection<BorrowOffer> BorrowOffers { get; set; } = new List<BorrowOffer>();
    public ICollection<LabAdminAssignment> LabAdminAssignments { get; set; } = new List<LabAdminAssignment>();
    public ICollection<Vehicle> Vehicles { get; set; } = new List<Vehicle>();
    public ICollection<TwoFactorCode> TwoFactorCodes { get; set; } = new List<TwoFactorCode>();
}

public class StudentProfile : BaseEntity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public string RegNo { get; set; } = string.Empty;
    public string? Program { get; set; }
    public string? Batch { get; set; }
    public Guid? DepartmentId { get; set; }
    public Department? Department { get; set; }
    public int? Semester { get; set; }
    public DateOnly? AdmissionDate { get; set; }

    /// <summary>Optional card portrait path; encrypted/restricted storage.</summary>
    public string? ProfilePhotoPath { get; set; }
}

/// <summary>
/// Public admission data-entry form. Approving an application creates the
/// student account and issues one-time temporary credentials.
/// </summary>
public class StudentApplication : BaseEntity
{
    public string FullName { get; set; } = string.Empty;
    public string RegNo { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Program { get; set; }
    public string? Batch { get; set; }
    public Guid? DepartmentId { get; set; }
    public Department? Department { get; set; }

    public ApplicationStatus Status { get; set; } = ApplicationStatus.Pending;
    public Guid? ReviewedByUserId { get; set; }
    public User? ReviewedBy { get; set; }
    public DateTime? ReviewedAtUtc { get; set; }
    public string? RejectionReason { get; set; }
}

/// <summary>
/// Rotating refresh token. Only a SHA-256 hash is stored. A family id groups
/// rotations so token reuse can revoke the whole family.
/// </summary>
public class RefreshToken : BaseEntity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public Guid FamilyId { get; set; }
    public string TokenHash { get; set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; set; }
    public DateTime? RevokedAtUtc { get; set; }
    public string? ReplacedByTokenHash { get; set; }
    public string? CreatedByIp { get; set; }
    public string? UserAgent { get; set; }
}

/// <summary>Append-only audit trail of privileged actions.</summary>
public class AuditLog : BaseEntity
{
    public Guid? UserId { get; set; }
    public User? User { get; set; }

    public string Action { get; set; } = string.Empty;
    public string? Entity { get; set; }
    public string? EntityId { get; set; }
    public string? MetadataJson { get; set; }
    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }
}

public class Notification : BaseEntity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public NotificationType Type { get; set; } = NotificationType.Info;
    public string? Link { get; set; }
    public bool IsRead { get; set; }
    public DateTime? ReadAtUtc { get; set; }
}

public class SystemSetting : BaseEntity
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string? Description { get; set; }
}

/// <summary>
/// Time-limited 6-digit OTP code for two-factor authentication.
/// Stored as a SHA-256 hash. Linked to a temporary TwoFactorToken session.
/// </summary>
public class TwoFactorCode : BaseEntity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public string CodeHash { get; set; } = string.Empty;
    public string TwoFactorToken { get; set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; set; }
    public DateTime? UsedAtUtc { get; set; }
    public int Attempts { get; set; }
}

