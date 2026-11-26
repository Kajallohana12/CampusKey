using CampusKey.Domain.Entities;

namespace CampusKey.Application.Abstractions;

public interface IBorrowRepository
{
    Task<BorrowPost?> GetPostByIdAsync(Guid id, CancellationToken ct = default);

    Task<IReadOnlyList<BorrowPost>> ListPostsAsync(
        bool onlyOpen,
        Guid? ownerId,
        CancellationToken ct = default);

    Task<BorrowOffer?> GetOfferByIdAsync(Guid id, CancellationToken ct = default);

    Task<BorrowOffer?> GetOfferForPostAndLenderAsync(
        Guid postId,
        Guid lenderId,
        CancellationToken ct = default);

    Task<IReadOnlyList<BorrowOffer>> ListOffersForLenderAsync(
        Guid lenderId,
        CancellationToken ct = default);

    Task<BorrowHandover?> GetHandoverByOfferIdAsync(Guid offerId, CancellationToken ct = default);

    Task<IReadOnlyList<BorrowHandover>> ListHandoversForUserAsync(
        Guid userId,
        CancellationToken ct = default);

    Task AddPostAsync(BorrowPost post, CancellationToken ct = default);

    Task AddOfferAsync(BorrowOffer offer, CancellationToken ct = default);

    Task AddHandoverAsync(BorrowHandover handover, CancellationToken ct = default);

    void UpdatePost(BorrowPost post);

    void UpdateOffer(BorrowOffer offer);
}
