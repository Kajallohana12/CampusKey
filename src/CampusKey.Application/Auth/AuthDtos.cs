namespace CampusKey.Application.Auth;

public sealed record LoginRequest(string Username, string Password);

public sealed record VerifyTwoFactorRequest(string TwoFactorToken, string Code);

public sealed record ResendTwoFactorRequest(string TwoFactorToken);

public sealed record ResendTwoFactorResult(bool Sent, string? MaskedEmail, string? Message);

public sealed record ChangePasswordRequest(string CurrentPassword, string NewPassword);

public sealed record RefreshRequest(string RefreshToken);

public sealed record LogoutRequest(string RefreshToken);

public sealed record StudentProfileDto(
    string RegNo,
    string? Program,
    string? Batch,
    Guid? DepartmentId,
    int? Semester);

public sealed record StudentBadgeSummaryDto(
    string FullName,
    string RegNo,
    string? Program,
    string? Department,
    string? Batch,
    string? PhotoPath);

public sealed record MeResponse(
    Guid Id,
    string Username,
    string Role,
    string? FullName,
    string? Email,
    string? Phone,
    Guid? DepartmentId,
    bool MustChangePassword,
    StudentProfileDto? StudentProfile);

public sealed record LoginResult(
    string? AccessToken,
    DateTime? AccessTokenExpiresAtUtc,
    string? RefreshToken,
    DateTime? RefreshTokenExpiresAtUtc,
    MeResponse? User,
    bool RequiresTwoFactor = false,
    string? TwoFactorToken = null,
    string? MaskedEmail = null,
    StudentBadgeSummaryDto? StudentBadge = null);
