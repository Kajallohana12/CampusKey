using System.Security.Cryptography;
using System.Text;
using CampusKey.Application.Abstractions;
using CampusKey.Application.Common;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Cards;

public interface ICardService
{
    Task<CardRequestDto> RequestAsync(
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<MyCardResponse> GetMyCardAsync(Guid studentId, CancellationToken ct = default);

    Task<CardQrResponse> GetMyQrAsync(Guid studentId, CancellationToken ct = default);

    Task<IReadOnlyList<CardRequestDto>> ListRequestsAsync(
        string? status,
        Guid reviewerId,
        CancellationToken ct = default);

    Task<CardRequestDto> ApproveAsync(
        Guid requestId,
        Guid reviewerId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<CardRequestDto> RejectAsync(
        Guid requestId,
        RejectCardRequest request,
        Guid reviewerId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<CardDto> RevokeAsync(
        Guid cardId,
        RevokeCardRequest request,
        Guid reviewerId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<CardScanResult> ScanAsync(
        ScanCardRequest request,
        Guid scannerId,
        string? ipAddress,
        CancellationToken ct = default);
}

/// <summary>
/// Digital card application, Department Admin approval, rotating signed QR
/// tokens and scan logging. Face verification is intentionally not part of this
/// service; it will gate card sessions in the face module.
/// </summary>
public sealed class CardService : ICardService
{
    public const int QrLifetimeSeconds = 60;

    private const int QrClockSkewSeconds = 15;
    private const int CardLifetimeYears = 4;
    private const string CardNumberAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private readonly ICardRepository _cards;
    private readonly IUserRepository _users;
    private readonly INotificationRepository _notifications;
    private readonly IAuditLogRepository _audit;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IQrCodeGenerator _qr;
    private readonly TimeProvider _clock;

    public CardService(
        ICardRepository cards,
        IUserRepository users,
        INotificationRepository notifications,
        IAuditLogRepository audit,
        IUnitOfWork unitOfWork,
        IQrCodeGenerator qr,
        TimeProvider clock)
    {
        _cards = cards;
        _users = users;
        _notifications = notifications;
        _audit = audit;
        _unitOfWork = unitOfWork;
        _qr = qr;
        _clock = clock;
    }

    public async Task<CardRequestDto> RequestAsync(
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var student = await LoadStudentAsync(studentId, ct);

        if (student.DepartmentId is null && student.StudentProfile?.DepartmentId is null)
        {
            throw AppException.Validation(
                "DEPARTMENT_REQUIRED",
                "Your account needs a department before you can request a digital card.");
        }

        var card = await _cards.GetCardByStudentIdAsync(studentId, ct);
        if (card is not null && EffectiveStatus(card, now) == CardStatus.Active)
        {
            throw AppException.Conflict(
                "CARD_ALREADY_ACTIVE",
                "You already have an active CampusKey digital card.");
        }

        var pending = await _cards.GetPendingRequestForStudentAsync(studentId, ct);
        if (pending is not null)
        {
            throw AppException.Conflict(
                "CARD_REQUEST_PENDING",
                "Your digital card request is already waiting for approval.");
        }

        var request = new CardRequest
        {
            StudentUserId = student.Id,
            Student = student,
            Status = CardRequestStatus.Pending,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _cards.AddRequestAsync(request, ct);
        await _audit.AddAsync(Audit(
            student.Id, "card.requested", request.Id, ipAddress, userAgent, now), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return MapRequest(request, card, now);
    }

    public async Task<MyCardResponse> GetMyCardAsync(
        Guid studentId,
        CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var student = await LoadStudentAsync(studentId, ct);
        var card = await _cards.GetCardByStudentIdAsync(studentId, ct);
        var request = await _cards.GetLatestRequestForStudentAsync(studentId, ct);

        var status = "NotRequested";
        if (card is not null)
        {
            status = EffectiveStatus(card, now).ToString();
        }
        else if (request is not null)
        {
            status = request.Status == CardRequestStatus.Pending
                ? "Pending"
                : request.Status == CardRequestStatus.Rejected
                    ? "Rejected"
                    : "Approved";
        }

        var canRequest = status is "NotRequested" or "Rejected" or "Expired" or "Revoked";

        return new MyCardResponse(
            status,
            request is null ? null : MapRequest(request, card, now),
            card is null ? null : MapCard(card, now),
            canRequest,
            student.FullName ?? student.Username,
            student.StudentProfile?.RegNo ?? student.Username,
            student.Department?.Name);
    }

    public async Task<CardQrResponse> GetMyQrAsync(
        Guid studentId,
        CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        await LoadStudentAsync(studentId, ct);
        var card = await _cards.GetCardByStudentIdAsync(studentId, ct)
            ?? throw AppException.NotFound("Digital card");

        if (EffectiveStatus(card, now) != CardStatus.Active)
        {
            throw AppException.Conflict(
                "CARD_NOT_ACTIVE",
                "Your digital card is not active. Request a new card or contact your department.");
        }

        var (token, expiresAt) = CreateToken(card, now);
        return new CardQrResponse(
            token,
            expiresAt,
            _qr.GeneratePngDataUrl(token),
            card.CardNumber);
    }

    public async Task<IReadOnlyList<CardRequestDto>> ListRequestsAsync(
        string? status,
        Guid reviewerId,
        CancellationToken ct = default)
    {
        var reviewer = await LoadReviewerAsync(reviewerId, ct);
        CardRequestStatus? filter = null;

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!Enum.TryParse<CardRequestStatus>(status, ignoreCase: true, out var parsed) ||
                !Enum.IsDefined(parsed))
            {
                throw AppException.Validation(
                    "INVALID_STATUS",
                    "Status must be Pending, Approved or Rejected.");
            }

            filter = parsed;
        }

        Guid? departmentId = reviewer.Role == Role.SuperAdmin
            ? null
            : reviewer.DepartmentId
                ?? throw AppException.Forbidden("Your account is not assigned to a department.");

        var requests = await _cards.ListRequestsAsync(filter, departmentId, ct);
        var now = _clock.GetUtcNow().UtcDateTime;
        return requests.Select(r => MapRequest(r, r.Student.DigitalCard, now)).ToList();
    }

    public async Task<CardRequestDto> ApproveAsync(
        Guid requestId,
        Guid reviewerId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var reviewer = await LoadReviewerAsync(reviewerId, ct);
        var request = await _cards.GetRequestByIdAsync(requestId, ct)
            ?? throw AppException.NotFound("Card request");

        EnsureCanReview(reviewer, request);

        if (request.Status != CardRequestStatus.Pending)
        {
            throw AppException.Conflict(
                "CARD_REQUEST_NOT_PENDING",
                "This card request has already been reviewed.");
        }

        var existing = await _cards.GetCardByStudentIdAsync(request.StudentUserId, ct)
            ?? request.Student.DigitalCard;

        if (existing is not null && EffectiveStatus(existing, now) == CardStatus.Active)
        {
            throw AppException.Conflict(
                "CARD_ALREADY_ACTIVE",
                "This student already has an active digital card.");
        }

        DigitalCard card;
        if (existing is not null)
        {
            existing.CardNumber = await NewCardNumberAsync(now, ct);
            existing.IssuedAtUtc = now;
            existing.ExpiresAtUtc = now.AddYears(CardLifetimeYears);
            existing.Status = CardStatus.Active;
            existing.RevokedAtUtc = null;
            existing.RevocationReason = null;
            existing.QrSecretProtected = NewQrSecretHash();
            existing.UpdatedAtUtc = now;
            _cards.UpdateCard(existing);
            card = existing;
        }
        else
        {
            card = new DigitalCard
            {
                StudentUserId = request.StudentUserId,
                Student = request.Student,
                CardNumber = await NewCardNumberAsync(now, ct),
                IssuedAtUtc = now,
                ExpiresAtUtc = now.AddYears(CardLifetimeYears),
                Status = CardStatus.Active,
                QrSecretProtected = NewQrSecretHash(),
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
            };
            await _cards.AddCardAsync(card, ct);
        }

        request.Status = CardRequestStatus.Approved;
        request.ReviewedByUserId = reviewer.Id;
        request.ReviewedAtUtc = now;
        request.RejectionReason = null;
        request.UpdatedAtUtc = now;
        _cards.UpdateRequest(request);

        await _notifications.AddAsync(new Notification
        {
            UserId = request.StudentUserId,
            Title = "Digital card approved",
            Body = $"Your CampusKey digital card {card.CardNumber} is ready. "
                + "Open the digital card screen in the app to show your rotating QR.",
            Type = NotificationType.Approval,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _audit.AddAsync(Audit(
            reviewer.Id, "card.request.approved", request.Id, ipAddress, userAgent, now), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return MapRequest(request, card, now);
    }

    public async Task<CardRequestDto> RejectAsync(
        Guid requestId,
        RejectCardRequest request,
        Guid reviewerId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var reason = Clean(request.Reason) ?? string.Empty;
        if (reason.Length is < 5 or > 512)
        {
            throw AppException.Validation(
                "INVALID_REJECTION_REASON",
                "Provide a rejection reason between 5 and 512 characters.");
        }

        var now = _clock.GetUtcNow().UtcDateTime;
        var reviewer = await LoadReviewerAsync(reviewerId, ct);
        var cardRequest = await _cards.GetRequestByIdAsync(requestId, ct)
            ?? throw AppException.NotFound("Card request");

        EnsureCanReview(reviewer, cardRequest);

        if (cardRequest.Status != CardRequestStatus.Pending)
        {
            throw AppException.Conflict(
                "CARD_REQUEST_NOT_PENDING",
                "This card request has already been reviewed.");
        }

        cardRequest.Status = CardRequestStatus.Rejected;
        cardRequest.ReviewedByUserId = reviewer.Id;
        cardRequest.ReviewedAtUtc = now;
        cardRequest.RejectionReason = reason;
        cardRequest.UpdatedAtUtc = now;
        _cards.UpdateRequest(cardRequest);

        await _notifications.AddAsync(new Notification
        {
            UserId = cardRequest.StudentUserId,
            Title = "Digital card request rejected",
            Body = $"Your CampusKey digital card request was rejected: {reason}",
            Type = NotificationType.Rejection,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _audit.AddAsync(Audit(
            reviewer.Id, "card.request.rejected", cardRequest.Id, ipAddress, userAgent, now), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return MapRequest(cardRequest, cardRequest.Student.DigitalCard, now);
    }

    public async Task<CardDto> RevokeAsync(
        Guid cardId,
        RevokeCardRequest request,
        Guid reviewerId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var reason = Clean(request.Reason) ?? string.Empty;
        if (reason.Length is < 5 or > 512)
        {
            throw AppException.Validation(
                "INVALID_REVOCATION_REASON",
                "Provide a revocation reason between 5 and 512 characters.");
        }

        var now = _clock.GetUtcNow().UtcDateTime;
        var reviewer = await LoadReviewerAsync(reviewerId, ct);
        var card = await _cards.GetCardByIdAsync(cardId, ct)
            ?? throw AppException.NotFound("Digital card");

        if (reviewer.Role == Role.DepartmentAdmin &&
            reviewer.DepartmentId != card.Student.DepartmentId)
        {
            throw AppException.Forbidden("Only the Department Admin for this student can revoke the card.");
        }

        card.Status = CardStatus.Revoked;
        card.RevokedAtUtc = now;
        card.RevocationReason = reason;
        card.UpdatedAtUtc = now;
        _cards.UpdateCard(card);

        await _notifications.AddAsync(new Notification
        {
            UserId = card.StudentUserId,
            Title = "Digital card revoked",
            Body = $"Your CampusKey digital card was revoked: {reason}",
            Type = NotificationType.Rejection,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _audit.AddAsync(Audit(
            reviewer.Id, "card.revoked", card.Id, ipAddress, userAgent, now), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return MapCard(card, now);
    }

    public async Task<CardScanResult> ScanAsync(
        ScanCardRequest request,
        Guid scannerId,
        string? ipAddress,
        CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var scanner = await _users.GetByIdAsync(scannerId, ct)
            ?? throw AppException.NotFound("Scanner");

        if (!scanner.IsActive)
        {
            throw AppException.Forbidden("Your account is not active.");
        }

        var parsed = ParseToken(request.QrToken);
        var card = await _cards.GetCardByIdAsync(parsed.CardId, ct)
            ?? throw AppException.Validation("INVALID_QR", "The card QR is not valid.");

        if (card.StudentUserId != parsed.StudentUserId ||
            EffectiveStatus(card, now) != CardStatus.Active)
        {
            throw AppException.Validation(
                "CARD_NOT_ACTIVE",
                "The card is not active or has been revoked.");
        }

        var key = ReadSecret(card);
        var provided = Base64UrlDecode(parsed.Signature);
        var expected = HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(parsed.Unsigned));
        if (provided is null || !CryptographicOperations.FixedTimeEquals(provided, expected))
        {
            throw AppException.Validation("INVALID_QR", "The card QR signature is not valid.");
        }

        if (parsed.ExpiresAtUtc.AddSeconds(QrClockSkewSeconds) < now)
        {
            throw AppException.Validation(
                "QR_EXPIRED",
                "This QR code has expired. Ask the student to refresh their card.");
        }

        if (parsed.IssuedAtUtc > now.AddSeconds(QrClockSkewSeconds))
        {
            throw AppException.Validation("INVALID_QR", "The card QR time window is not valid.");
        }

        if (parsed.ExpiresAtUtc <= parsed.IssuedAtUtc ||
            parsed.ExpiresAtUtc - parsed.IssuedAtUtc > TimeSpan.FromMinutes(5))
        {
            throw AppException.Validation("INVALID_QR", "The card QR time window is not valid.");
        }

        var purpose = CardScanPurpose.Other;
        if (!string.IsNullOrWhiteSpace(request.Purpose) &&
            (!Enum.TryParse(request.Purpose, ignoreCase: true, out purpose) ||
             !Enum.IsDefined(purpose)))
        {
            throw AppException.Validation(
                "INVALID_SCAN_PURPOSE",
                "The scan purpose is not recognised.");
        }

        var log = new CardScanLog
        {
            DigitalCardId = card.Id,
            ScannedByUserId = scanner.Id,
            Purpose = purpose,
            ContextId = request.ContextId,
            IpAddress = ipAddress,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _cards.AddScanLogAsync(log, ct);
        await _unitOfWork.SaveChangesAsync(ct);

        var student = card.Student;
        return new CardScanResult(
            log.Id,
            card.Id,
            card.CardNumber,
            student.Id,
            student.FullName ?? student.Username,
            student.StudentProfile?.RegNo ?? student.Username,
            student.StudentProfile?.Program,
            student.StudentProfile?.Batch,
            student.Department?.Name,
            purpose.ToString(),
            now);
    }

    private async Task<User> LoadStudentAsync(Guid studentId, CancellationToken ct)
    {
        var student = await _users.GetByIdAsync(studentId, ct)
            ?? throw AppException.NotFound("Student");

        if (student.Role != Role.Student)
        {
            throw AppException.Forbidden("Only students can use the digital card.");
        }

        return student;
    }

    private async Task<User> LoadReviewerAsync(Guid reviewerId, CancellationToken ct)
    {
        var reviewer = await _users.GetByIdAsync(reviewerId, ct)
            ?? throw AppException.NotFound("Reviewer");

        if (reviewer.Role is not (Role.DepartmentAdmin or Role.SuperAdmin))
        {
            throw AppException.Forbidden(
                "Only Department Admins and Super Admins can review card requests.");
        }

        return reviewer;
    }

    private static void EnsureCanReview(User reviewer, CardRequest request)
    {
        if (reviewer.Role == Role.SuperAdmin)
        {
            return;
        }

        if (reviewer.Role == Role.DepartmentAdmin &&
            reviewer.DepartmentId == request.Student.DepartmentId)
        {
            return;
        }

        throw AppException.Forbidden(
            "Only the Department Admin for this student can review the card request.");
    }

    private async Task<string> NewCardNumberAsync(DateTime now, CancellationToken ct)
    {
        for (var attempt = 0; attempt < 12; attempt++)
        {
            var suffix = RandomNumberGenerator.GetString(CardNumberAlphabet, 8);
            var number = $"CK-{now:yyyy}-{suffix}";
            if (!await _cards.CardNumberExistsAsync(number, ct))
            {
                return number;
            }
        }

        throw new AppException(
            "CARD_NUMBER_EXHAUSTED",
            "Could not allocate a unique card number. Try again.",
            500);
    }

    private static string NewQrSecretHash()
    {
        var secret = RandomNumberGenerator.GetBytes(32);
        return Convert.ToBase64String(SHA256.HashData(secret));
    }

    private (string Token, DateTime ExpiresAtUtc) CreateToken(DigitalCard card, DateTime now)
    {
        var issued = new DateTimeOffset(now).ToUnixTimeSeconds();
        var expires = new DateTimeOffset(now.AddSeconds(QrLifetimeSeconds)).ToUnixTimeSeconds();
        var nonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(8)).ToLowerInvariant();
        var unsigned = $"CK1.{card.Id:N}.{card.StudentUserId:N}.{issued}.{expires}.{nonce}";
        var signature = Base64UrlEncode(
            HMACSHA256.HashData(ReadSecret(card), Encoding.UTF8.GetBytes(unsigned)));

        return ($"{unsigned}.{signature}", now.AddSeconds(QrLifetimeSeconds));
    }

    private static ParsedCardToken ParseToken(string? token)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            throw AppException.Validation("QR_REQUIRED", "Provide the card QR token.");
        }

        var parts = token.Trim().Split('.');
        if (parts.Length != 7 || !string.Equals(parts[0], "CK1", StringComparison.Ordinal))
        {
            throw AppException.Validation("INVALID_QR", "The card QR is not valid.");
        }

        if (!Guid.TryParseExact(parts[1], "N", out var cardId) ||
            !Guid.TryParseExact(parts[2], "N", out var studentId) ||
            !long.TryParse(parts[3], out var issued) ||
            !long.TryParse(parts[4], out var expires) ||
            string.IsNullOrWhiteSpace(parts[5]) ||
            string.IsNullOrWhiteSpace(parts[6]))
        {
            throw AppException.Validation("INVALID_QR", "The card QR is not valid.");
        }

        try
        {
            return new ParsedCardToken(
                cardId,
                studentId,
                DateTimeOffset.FromUnixTimeSeconds(issued).UtcDateTime,
                DateTimeOffset.FromUnixTimeSeconds(expires).UtcDateTime,
                string.Join('.', parts, 0, 6),
                parts[6]);
        }
        catch (ArgumentOutOfRangeException)
        {
            throw AppException.Validation("INVALID_QR", "The card QR is not valid.");
        }
    }

    private static byte[] ReadSecret(DigitalCard card)
    {
        try
        {
            return Convert.FromBase64String(card.QrSecretProtected);
        }
        catch (FormatException)
        {
            throw new AppException(
                "CARD_SECRET_INVALID",
                "The card secret is not valid. Ask an administrator to reissue the card.",
                500);
        }
    }

    private static string Base64UrlEncode(byte[] value) =>
        Convert.ToBase64String(value)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');

    private static byte[]? Base64UrlDecode(string value)
    {
        try
        {
            var padded = value.Replace('-', '+').Replace('_', '/');
            padded += (padded.Length % 4) switch
            {
                2 => "==",
                3 => "=",
                _ => string.Empty,
            };
            return Convert.FromBase64String(padded);
        }
        catch (FormatException)
        {
            return null;
        }
    }

    private static CardStatus EffectiveStatus(DigitalCard card, DateTime now) =>
        card.Status == CardStatus.Active && card.ExpiresAtUtc <= now
            ? CardStatus.Expired
            : card.Status;

    private static CardRequestDto MapRequest(
        CardRequest request,
        DigitalCard? card,
        DateTime now) => new(
        request.Id,
        request.StudentUserId,
        request.Student.FullName ?? request.Student.Username,
        request.Student.StudentProfile?.RegNo ?? request.Student.Username,
        request.Student.Department?.Name,
        request.Status.ToString(),
        request.CreatedAtUtc,
        request.ReviewedAtUtc,
        request.RejectionReason,
        card is null ? null : MapCard(card, now));

    private static CardDto MapCard(DigitalCard card, DateTime now) => new(
        card.Id,
        card.CardNumber,
        EffectiveStatus(card, now).ToString(),
        card.IssuedAtUtc,
        card.ExpiresAtUtc,
        EffectiveStatus(card, now) == CardStatus.Expired);

    private static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static AuditLog Audit(
        Guid? userId,
        string action,
        Guid entityId,
        string? ipAddress,
        string? userAgent,
        DateTime now) => new()
    {
        UserId = userId,
        Action = action,
        Entity = nameof(CardRequest),
        EntityId = entityId.ToString(),
        IpAddress = ipAddress,
        UserAgent = userAgent,
        CreatedAtUtc = now,
        UpdatedAtUtc = now,
    };

    private sealed record ParsedCardToken(
        Guid CardId,
        Guid StudentUserId,
        DateTime IssuedAtUtc,
        DateTime ExpiresAtUtc,
        string Unsigned,
        string Signature);
}
