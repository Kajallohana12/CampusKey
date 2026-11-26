namespace CampusKey.Application.Cards;

public sealed record CardRequestDto(
    Guid Id,
    Guid StudentUserId,
    string StudentName,
    string RegNo,
    string? DepartmentName,
    string Status,
    DateTime RequestedAtUtc,
    DateTime? ReviewedAtUtc,
    string? RejectionReason,
    CardDto? Card);

public sealed record CardDto(
    Guid Id,
    string CardNumber,
    string Status,
    DateTime IssuedAtUtc,
    DateTime ExpiresAtUtc,
    bool IsExpired);

public sealed record MyCardResponse(
    string Status,
    CardRequestDto? LatestRequest,
    CardDto? Card,
    bool CanRequest,
    string? StudentName,
    string? RegNo,
    string? DepartmentName);

public sealed record CardQrResponse(
    string Token,
    DateTime ExpiresAtUtc,
    string ImageDataUrl,
    string CardNumber);

public sealed record ScanCardRequest(
    string QrToken,
    string? Purpose = null,
    Guid? ContextId = null);

public sealed record CardScanResult(
    Guid ScanLogId,
    Guid CardId,
    string CardNumber,
    Guid StudentUserId,
    string StudentName,
    string RegNo,
    string? Program,
    string? Batch,
    string? DepartmentName,
    string Purpose,
    DateTime ScannedAtUtc);

public sealed record RejectCardRequest(string Reason);

public sealed record RevokeCardRequest(string Reason);
