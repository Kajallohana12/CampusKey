namespace CampusKey.Application.Borrow;

public sealed record BorrowPostDto(
    Guid Id,
    string Title,
    string? Description,
    string? Category,
    string? PresetKey,
    string Status,
    Guid OwnerUserId,
    string OwnerName,
    string? OwnerRegNo,
    string? OwnerDepartment,
    DateTime CreatedAtUtc,
    int OfferCount,
    BorrowOfferDto? MyOffer,
    IReadOnlyList<BorrowOfferDto>? Offers);

public sealed record BorrowOfferDto(
    Guid Id,
    Guid PostId,
    Guid LenderUserId,
    string LenderName,
    string? LenderRegNo,
    string? Message,
    string? ItemPhoto,
    DateTime? AvailableFromUtc,
    DateTime? ReturnDueUtc,
    string Status,
    DateTime CreatedAtUtc,
    DateTime? RespondedAtUtc);

public sealed record CreateBorrowPostRequest(
    string Title,
    string? Description,
    string? Category,
    string? PresetKey = null);

public sealed record CreateBorrowOfferRequest(
    string? Message,
    string? ItemPhoto = null,
    DateTime? AvailableFromUtc = null,
    DateTime? ReturnDueUtc = null);

public sealed record AcceptBorrowOfferResult(
    BorrowPostDto Post,
    BorrowOfferDto Offer);

public sealed record CreateBorrowHandoverRequest(
    Guid OfferId,
    string QrToken,
    DateTimeOffset DueAtUtc,
    string? Notes);

public sealed record BorrowHandoverDto(
    Guid Id,
    Guid PostId,
    string PostTitle,
    Guid OfferId,
    string Status,
    Guid LenderUserId,
    string LenderName,
    Guid BorrowerUserId,
    string BorrowerName,
    string? BorrowerRegNo,
    string? BorrowerDepartment,
    DateTime HandedOverAtUtc,
    DateTime DueAtUtc,
    DateTime? ReturnedAtUtc,
    string? HandoverNotes,
    string? ReturnNotes);

public sealed record MyBorrowOfferDto(
    Guid Id,
    Guid PostId,
    string PostTitle,
    string PostStatus,
    Guid OwnerUserId,
    string OwnerName,
    string? OwnerRegNo,
    string? OwnerDepartment,
    string? Message,
    string? ItemPhoto,
    DateTime? AvailableFromUtc,
    DateTime? ReturnDueUtc,
    string OfferStatus,
    DateTime CreatedAtUtc,
    DateTime? RespondedAtUtc,
    bool HasHandover,
    string? HandoverStatus,
    DateTime? DueAtUtc);
