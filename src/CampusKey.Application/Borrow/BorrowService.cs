using CampusKey.Application.Abstractions;
using CampusKey.Application.Cards;
using CampusKey.Application.Common;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Borrow;

public interface IBorrowService
{
    Task<IReadOnlyList<BorrowPostDto>> ListOpenAsync(
        Guid studentId,
        CancellationToken ct = default);

    Task<IReadOnlyList<BorrowPostDto>> ListMineAsync(
        Guid studentId,
        CancellationToken ct = default);

    Task<BorrowPostDto> GetAsync(
        Guid postId,
        Guid studentId,
        CancellationToken ct = default);

    Task<BorrowPostDto> CreatePostAsync(
        CreateBorrowPostRequest request,
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<BorrowOfferDto> CreateOfferAsync(
        Guid postId,
        CreateBorrowOfferRequest request,
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<IReadOnlyList<BorrowOfferDto>> ListOffersAsync(
        Guid postId,
        Guid studentId,
        CancellationToken ct = default);

    Task<IReadOnlyList<MyBorrowOfferDto>> ListMyOffersAsync(
        Guid studentId,
        CancellationToken ct = default);

    Task<AcceptBorrowOfferResult> AcceptOfferAsync(
        Guid offerId,
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<BorrowOfferDto> DeclineOfferAsync(
        Guid offerId,
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<BorrowHandoverDto> CreateHandoverAsync(
        CreateBorrowHandoverRequest request,
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<IReadOnlyList<BorrowHandoverDto>> ListHandoversAsync(
        Guid studentId,
        CancellationToken ct = default);
}

/// <summary>
/// Basic FYP-I borrowing: a student posts a request, another student offers the
/// item, the owner accepts one offer, and the lender scans the borrower's
/// rotating card QR at handover. Returns, condition photos and overdue reports
/// belong to FYP-II.
/// </summary>
public sealed class BorrowService : IBorrowService
{
    private const int MaxLoanDays = 30;

    private readonly IBorrowRepository _borrow;
    private readonly ICardService _cards;
    private readonly IUserRepository _users;
    private readonly INotificationRepository _notifications;
    private readonly IAuditLogRepository _audit;
    private readonly IUnitOfWork _unitOfWork;
    private readonly TimeProvider _clock;

    public BorrowService(
        IBorrowRepository borrow,
        ICardService cards,
        IUserRepository users,
        INotificationRepository notifications,
        IAuditLogRepository audit,
        IUnitOfWork unitOfWork,
        TimeProvider clock)
    {
        _borrow = borrow;
        _cards = cards;
        _users = users;
        _notifications = notifications;
        _audit = audit;
        _unitOfWork = unitOfWork;
        _clock = clock;
    }

    public async Task<IReadOnlyList<BorrowPostDto>> ListOpenAsync(
        Guid studentId,
        CancellationToken ct = default)
    {
        await LoadStudentAsync(studentId, ct);
        var posts = await _borrow.ListPostsAsync(onlyOpen: true, ownerId: null, ct);
        return posts.Select(p => MapPost(p, studentId, includeOffers: false)).ToList();
    }

    public async Task<IReadOnlyList<BorrowPostDto>> ListMineAsync(
        Guid studentId,
        CancellationToken ct = default)
    {
        await LoadStudentAsync(studentId, ct);
        var posts = await _borrow.ListPostsAsync(onlyOpen: false, ownerId: studentId, ct);
        return posts.Select(p => MapPost(p, studentId, includeOffers: true)).ToList();
    }

    public async Task<BorrowPostDto> GetAsync(
        Guid postId,
        Guid studentId,
        CancellationToken ct = default)
    {
        await LoadStudentAsync(studentId, ct);
        var post = await _borrow.GetPostByIdAsync(postId, ct)
            ?? throw AppException.NotFound("Borrow post");

        var isOwner = post.OwnerUserId == studentId;
        if (!isOwner && post.Status != BorrowPostStatus.Open)
        {
            throw AppException.NotFound("Borrow post");
        }

        return MapPost(post, studentId, includeOffers: isOwner);
    }

    public async Task<BorrowPostDto> CreatePostAsync(
        CreateBorrowPostRequest request,
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var student = await LoadStudentAsync(studentId, ct);
        var now = _clock.GetUtcNow().UtcDateTime;
        var title = Clean(request.Title) ?? string.Empty;
        var description = Clean(request.Description);
        var category = Clean(request.Category);

        if (title.Length is < 3 or > 160)
        {
            throw AppException.Validation(
                "INVALID_TITLE",
                "Title must be between 3 and 160 characters.");
        }

        if (description is { Length: > 2000 })
        {
            throw AppException.Validation(
                "INVALID_DESCRIPTION",
                "Description must be 2000 characters or fewer.");
        }

        if (category is { Length: > 64 })
        {
            throw AppException.Validation(
                "INVALID_CATEGORY",
                "Category must be 64 characters or fewer.");
        }

        var post = new BorrowPost
        {
            OwnerUserId = student.Id,
            Owner = student,
            Title = title,
            Description = description,
            Category = category,
            PresetKey = Clean(request.PresetKey),
            Status = BorrowPostStatus.Open,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _borrow.AddPostAsync(post, ct);
        await _audit.AddAsync(Audit(
            student.Id, "borrow.post.created", nameof(BorrowPost), post.Id, ipAddress, userAgent, now), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return MapPost(post, student.Id, includeOffers: true);
    }

    public async Task<BorrowOfferDto> CreateOfferAsync(
        Guid postId,
        CreateBorrowOfferRequest request,
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var student = await LoadStudentAsync(studentId, ct);
        var now = _clock.GetUtcNow().UtcDateTime;
        var post = await _borrow.GetPostByIdAsync(postId, ct)
            ?? throw AppException.NotFound("Borrow post");

        if (post.OwnerUserId == studentId)
        {
            throw AppException.Validation(
                "OWN_POST",
                "You cannot offer an item on your own request.");
        }

        if (post.Status != BorrowPostStatus.Open)
        {
            throw AppException.Conflict(
                "POST_NOT_OPEN",
                "This request is no longer accepting offers.");
        }

        var message = Clean(request.Message);
        if (message is { Length: > 1000 })
        {
            throw AppException.Validation(
                "INVALID_MESSAGE",
                "Message must be 1000 characters or fewer.");
        }

        var existing = await _borrow.GetOfferForPostAndLenderAsync(postId, studentId, ct);
        if (existing is not null)
        {
            if (existing.Status != BorrowOfferStatus.Pending)
            {
                throw AppException.Conflict(
                    "OFFER_ALREADY_RESPONDED",
                    "Your earlier offer has already been answered.");
            }

            existing.Message = message;
            if (!string.IsNullOrWhiteSpace(request.ItemPhoto))
            {
                existing.ItemPhoto = request.ItemPhoto;
            }
            if (request.AvailableFromUtc.HasValue)
            {
                existing.AvailableFromUtc = request.AvailableFromUtc.Value.ToUniversalTime();
            }
            if (request.ReturnDueUtc.HasValue)
            {
                existing.ReturnDueUtc = request.ReturnDueUtc.Value.ToUniversalTime();
            }
            existing.UpdatedAtUtc = now;
            _borrow.UpdateOffer(existing);
            await _unitOfWork.SaveChangesAsync(ct);
            return MapOffer(existing, student);
        }

        var offer = new BorrowOffer
        {
            PostId = post.Id,
            Post = post,
            LenderUserId = student.Id,
            Lender = student,
            Message = message,
            ItemPhoto = request.ItemPhoto,
            AvailableFromUtc = request.AvailableFromUtc?.ToUniversalTime(),
            ReturnDueUtc = request.ReturnDueUtc?.ToUniversalTime(),
            Status = BorrowOfferStatus.Pending,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _borrow.AddOfferAsync(offer, ct);
        await _notifications.AddAsync(new Notification
        {
            UserId = post.OwnerUserId,
            Title = "New borrow offer",
            Body = $"{student.FullName ?? student.Username} offered to lend an item for \"{post.Title}\".",
            Type = NotificationType.Info,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);
        await _audit.AddAsync(Audit(
            student.Id, "borrow.offer.created", nameof(BorrowOffer), offer.Id, ipAddress, userAgent, now), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return MapOffer(offer, student);
    }

    public async Task<IReadOnlyList<BorrowOfferDto>> ListOffersAsync(
        Guid postId,
        Guid studentId,
        CancellationToken ct = default)
    {
        await LoadStudentAsync(studentId, ct);
        var post = await _borrow.GetPostByIdAsync(postId, ct)
            ?? throw AppException.NotFound("Borrow post");

        if (post.OwnerUserId != studentId)
        {
            throw AppException.Forbidden("Only the student who posted the request can view all offers.");
        }

        return post.Offers
            .OrderByDescending(o => o.CreatedAtUtc)
            .Select(o => MapOffer(o))
            .ToList();
    }

    public async Task<IReadOnlyList<MyBorrowOfferDto>> ListMyOffersAsync(
        Guid studentId,
        CancellationToken ct = default)
    {
        await LoadStudentAsync(studentId, ct);
        var offers = await _borrow.ListOffersForLenderAsync(studentId, ct);
        return offers.Select(offer =>
        {
            var handover = offer.Post.Handovers
                .FirstOrDefault(h => h.OfferId == offer.Id);

            return new MyBorrowOfferDto(
                offer.Id,
                offer.PostId,
                offer.Post.Title,
                offer.Post.Status.ToString(),
                offer.Post.OwnerUserId,
                offer.Post.Owner.FullName ?? offer.Post.Owner.Username,
                offer.Post.Owner.StudentProfile?.RegNo ?? offer.Post.Owner.Username,
                offer.Post.Owner.Department?.Name,
                offer.Message,
                offer.ItemPhoto,
                offer.AvailableFromUtc,
                offer.ReturnDueUtc,
                offer.Status.ToString(),
                offer.CreatedAtUtc,
                offer.RespondedAtUtc,
                handover is not null,
                handover?.Status.ToString(),
                handover?.DueAtUtc);
        }).ToList();
    }

    public async Task<AcceptBorrowOfferResult> AcceptOfferAsync(
        Guid offerId,
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var student = await LoadStudentAsync(studentId, ct);
        var now = _clock.GetUtcNow().UtcDateTime;
        var offer = await _borrow.GetOfferByIdAsync(offerId, ct)
            ?? throw AppException.NotFound("Borrow offer");
        var post = offer.Post;

        if (post.OwnerUserId != studentId)
        {
            throw AppException.Forbidden("Only the student who posted the request can accept an offer.");
        }

        if (post.Status != BorrowPostStatus.Open)
        {
            throw AppException.Conflict(
                "POST_NOT_OPEN",
                "This request has already been matched or cancelled.");
        }

        if (offer.Status != BorrowOfferStatus.Pending)
        {
            throw AppException.Conflict(
                "OFFER_NOT_PENDING",
                "This offer has already been answered.");
        }

        offer.Status = BorrowOfferStatus.Accepted;
        offer.RespondedAtUtc = now;
        offer.UpdatedAtUtc = now;
        _borrow.UpdateOffer(offer);

        foreach (var other in post.Offers.Where(o =>
                     o.Id != offer.Id && o.Status == BorrowOfferStatus.Pending))
        {
            other.Status = BorrowOfferStatus.Declined;
            other.RespondedAtUtc = now;
            other.UpdatedAtUtc = now;
            _borrow.UpdateOffer(other);
        }

        post.Status = BorrowPostStatus.Claimed;
        post.UpdatedAtUtc = now;
        _borrow.UpdatePost(post);

        await _notifications.AddAsync(new Notification
        {
            UserId = offer.LenderUserId,
            Title = "Borrow offer accepted",
            Body = $"Your offer for \"{post.Title}\" was accepted. "
                + "Scan the borrower's card QR when you hand over the item.",
            Type = NotificationType.Approval,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _audit.AddAsync(Audit(
            student.Id, "borrow.offer.accepted", nameof(BorrowOffer), offer.Id, ipAddress, userAgent, now), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return new AcceptBorrowOfferResult(
            MapPost(post, student.Id, includeOffers: true),
            MapOffer(offer));
    }

    public async Task<BorrowOfferDto> DeclineOfferAsync(
        Guid offerId,
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var student = await LoadStudentAsync(studentId, ct);
        var now = _clock.GetUtcNow().UtcDateTime;
        var offer = await _borrow.GetOfferByIdAsync(offerId, ct)
            ?? throw AppException.NotFound("Borrow offer");

        if (offer.Post.OwnerUserId != studentId)
        {
            throw AppException.Forbidden("Only the student who posted the request can decline an offer.");
        }

        if (offer.Status != BorrowOfferStatus.Pending)
        {
            throw AppException.Conflict(
                "OFFER_NOT_PENDING",
                "This offer has already been answered.");
        }

        offer.Status = BorrowOfferStatus.Declined;
        offer.RespondedAtUtc = now;
        offer.UpdatedAtUtc = now;
        _borrow.UpdateOffer(offer);

        await _notifications.AddAsync(new Notification
        {
            UserId = offer.LenderUserId,
            Title = "Borrow offer declined",
            Body = $"Your offer for \"{offer.Post.Title}\" was declined.",
            Type = NotificationType.Rejection,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _audit.AddAsync(Audit(
            student.Id, "borrow.offer.declined", nameof(BorrowOffer), offer.Id, ipAddress, userAgent, now), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return MapOffer(offer);
    }

    public Task<BorrowHandoverDto> CreateHandoverAsync(
        CreateBorrowHandoverRequest request,
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default) =>
        // The scan log and the handover must commit together: a wrong borrower
        // (or a later failure) rolls the audit row back instead of leaving a
        // permanent "handover" scan on record.
        _unitOfWork.ExecuteInTransactionAsync(
            token => CreateHandoverCoreAsync(request, studentId, ipAddress, userAgent, token),
            ct: ct);

    private async Task<BorrowHandoverDto> CreateHandoverCoreAsync(
        CreateBorrowHandoverRequest request,
        Guid studentId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct)
    {
        var student = await LoadStudentAsync(studentId, ct);
        var now = _clock.GetUtcNow().UtcDateTime;
        var dueAt = request.DueAtUtc.UtcDateTime;

        var offer = await _borrow.GetOfferByIdAsync(request.OfferId, ct)
            ?? throw AppException.NotFound("Borrow offer");
        var post = offer.Post;

        if (offer.LenderUserId != studentId)
        {
            throw AppException.Forbidden("Only the student who offered the item can record the handover.");
        }

        if (await _borrow.GetHandoverByOfferIdAsync(offer.Id, ct) is not null)
        {
            throw AppException.Conflict(
                "HANDOVER_ALREADY_RECORDED",
                "This handover has already been recorded.");
        }

        if (dueAt <= now)
        {
            throw AppException.Validation(
                "INVALID_DUE_AT",
                "The return time must be in the future.");
        }

        if (dueAt > now.AddDays(MaxLoanDays))
        {
            throw AppException.Validation(
                "INVALID_DUE_AT",
                $"The return time cannot be more than {MaxLoanDays} days away.");
        }

        if (offer.Status != BorrowOfferStatus.Accepted)
        {
            throw AppException.Conflict(
                "OFFER_NOT_ACCEPTED",
                "The offer must be accepted before handover.");
        }

        if (post.Status != BorrowPostStatus.Claimed)
        {
            throw AppException.Conflict(
                "POST_NOT_CLAIMED",
                "This request is not waiting for handover.");
        }

        // The scan log and the handover must commit together: a wrong borrower
        // (or a later failure) now rolls the audit row back instead of leaving a
        // permanent "handover" scan on record.
        var scan = await _cards.ScanAsync(
            new ScanCardRequest(
                request.QrToken,
                nameof(CardScanPurpose.BorrowHandover),
                offer.Id),
            studentId,
            ipAddress,
            ct);

        if (scan.StudentUserId != post.OwnerUserId)
        {
            throw AppException.Validation(
                "WRONG_BORROWER",
                "The scanned card does not belong to the student who posted this request.");
        }

        var handover = new BorrowHandover
        {
            PostId = post.Id,
            Post = post,
            OfferId = offer.Id,
            Offer = offer,
            LenderUserId = studentId,
            Lender = student,
            BorrowerUserId = post.OwnerUserId,
            Borrower = post.Owner,
            HandedOverAtUtc = now,
            DueAtUtc = dueAt,
            Status = BorrowHandoverStatus.Active,
            BorrowerVerifiedVia = "QrScan",
            BorrowerScanLogId = scan.ScanLogId,
            HandoverNotes = Clean(request.Notes),
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _borrow.AddHandoverAsync(handover, ct);

        post.Status = BorrowPostStatus.Completed;
        post.UpdatedAtUtc = now;
        _borrow.UpdatePost(post);

        await _notifications.AddAsync(new Notification
        {
            UserId = post.OwnerUserId,
            Title = "Item handed over",
            Body = $"{student.FullName ?? student.Username} handed over the item for \"{post.Title}\". "
                + $"Return it by {dueAt:u}.",
            Type = NotificationType.Delivery,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _notifications.AddAsync(new Notification
        {
            UserId = studentId,
            Title = "Handover recorded",
            Body = $"The handover for \"{post.Title}\" was recorded after scanning the borrower's card.",
            Type = NotificationType.Delivery,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _audit.AddAsync(Audit(
            student.Id, "borrow.handover.created", nameof(BorrowHandover), handover.Id, ipAddress, userAgent, now), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return MapHandover(handover);
    }

    public async Task<IReadOnlyList<BorrowHandoverDto>> ListHandoversAsync(
        Guid studentId,
        CancellationToken ct = default)
    {
        await LoadStudentAsync(studentId, ct);
        var handovers = await _borrow.ListHandoversForUserAsync(studentId, ct);
        return handovers.Select(MapHandover).ToList();
    }

    private async Task<User> LoadStudentAsync(Guid studentId, CancellationToken ct)
    {
        var student = await _users.GetByIdAsync(studentId, ct)
            ?? throw AppException.NotFound("Student");

        if (student.Role != Role.Student)
        {
            throw AppException.Forbidden("Only students can use the borrowing module.");
        }

        return student;
    }

    private static BorrowPostDto MapPost(
        BorrowPost post,
        Guid viewerId,
        bool includeOffers)
    {
        var offers = post.Offers?.ToList() ?? new List<BorrowOffer>();
        var myOffer = offers.FirstOrDefault(o => o.LenderUserId == viewerId);

        return new BorrowPostDto(
            post.Id,
            post.Title,
            post.Description,
            post.Category,
            post.PresetKey,
            post.Status.ToString(),
            post.OwnerUserId,
            post.Owner.FullName ?? post.Owner.Username,
            post.Owner.StudentProfile?.RegNo ?? post.Owner.Username,
            post.Owner.Department?.Name,
            post.CreatedAtUtc,
            offers.Count,
            myOffer is null ? null : MapOffer(myOffer),
            includeOffers
                ? offers.OrderByDescending(o => o.CreatedAtUtc).Select(MapOffer).ToList()
                : null);
    }

    private static BorrowOfferDto MapOffer(BorrowOffer offer) => new(
        offer.Id,
        offer.PostId,
        offer.LenderUserId,
        offer.Lender.FullName ?? offer.Lender.Username,
        offer.Lender.StudentProfile?.RegNo ?? offer.Lender.Username,
        offer.Message,
        offer.ItemPhoto,
        offer.AvailableFromUtc,
        offer.ReturnDueUtc,
        offer.Status.ToString(),
        offer.CreatedAtUtc,
        offer.RespondedAtUtc);

    private static BorrowOfferDto MapOffer(BorrowOffer offer, User lender) => new(
        offer.Id,
        offer.PostId,
        offer.LenderUserId,
        lender.FullName ?? lender.Username,
        lender.StudentProfile?.RegNo ?? lender.Username,
        offer.Message,
        offer.ItemPhoto,
        offer.AvailableFromUtc,
        offer.ReturnDueUtc,
        offer.Status.ToString(),
        offer.CreatedAtUtc,
        offer.RespondedAtUtc);

    private static BorrowHandoverDto MapHandover(BorrowHandover handover) => new(
        handover.Id,
        handover.PostId,
        handover.Post.Title,
        handover.OfferId,
        handover.Status.ToString(),
        handover.LenderUserId,
        handover.Lender.FullName ?? handover.Lender.Username,
        handover.BorrowerUserId,
        handover.Borrower.FullName ?? handover.Borrower.Username,
        handover.Borrower.StudentProfile?.RegNo ?? handover.Borrower.Username,
        handover.Borrower.Department?.Name,
        handover.HandedOverAtUtc,
        handover.DueAtUtc,
        handover.ReturnedAtUtc,
        handover.HandoverNotes,
        handover.ReturnNotes);

    private static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static AuditLog Audit(
        Guid? userId,
        string action,
        string entity,
        Guid entityId,
        string? ipAddress,
        string? userAgent,
        DateTime now) => new()
    {
        UserId = userId,
        Action = action,
        Entity = entity,
        EntityId = entityId.ToString(),
        IpAddress = ipAddress,
        UserAgent = userAgent,
        CreatedAtUtc = now,
        UpdatedAtUtc = now,
    };
}
