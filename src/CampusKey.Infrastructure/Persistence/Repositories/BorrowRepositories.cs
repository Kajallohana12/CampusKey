using CampusKey.Application.Abstractions;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace CampusKey.Infrastructure.Persistence.Repositories;

public class BorrowRepository : IBorrowRepository
{
    private readonly CampusKeyDbContext _db;

    public BorrowRepository(CampusKeyDbContext db) => _db = db;

    public Task<BorrowPost?> GetPostByIdAsync(Guid id, CancellationToken ct = default) =>
        PostQuery().FirstOrDefaultAsync(p => p.Id == id, ct);

    public async Task<IReadOnlyList<BorrowPost>> ListPostsAsync(
        bool onlyOpen,
        Guid? ownerId,
        CancellationToken ct = default)
    {
        var query = PostQuery().AsNoTracking();

        if (onlyOpen)
        {
            query = query.Where(p => p.Status == BorrowPostStatus.Open);
        }

        if (ownerId is { } owner)
        {
            query = query.Where(p => p.OwnerUserId == owner);
        }

        return await query
            .OrderByDescending(p => p.CreatedAtUtc)
            .ToListAsync(ct);
    }

    public Task<BorrowOffer?> GetOfferByIdAsync(Guid id, CancellationToken ct = default) =>
        _db.BorrowOffers
            .Include(o => o.Post)
            .ThenInclude(p => p.Owner)
            .ThenInclude(u => u.StudentProfile)
            .Include(o => o.Post)
            .ThenInclude(p => p.Owner)
            .ThenInclude(u => u.Department)
            .Include(o => o.Post)
            .ThenInclude(p => p.Offers)
            .ThenInclude(x => x.Lender)
            .ThenInclude(u => u.StudentProfile)
            .Include(o => o.Post)
            .ThenInclude(p => p.Handovers)
            .Include(o => o.Lender)
            .ThenInclude(u => u.StudentProfile)
            .Include(o => o.Lender)
            .ThenInclude(u => u.Department)
            .AsSplitQuery()
            .FirstOrDefaultAsync(o => o.Id == id, ct);

    public Task<BorrowOffer?> GetOfferForPostAndLenderAsync(
        Guid postId,
        Guid lenderId,
        CancellationToken ct = default) =>
        _db.BorrowOffers.FirstOrDefaultAsync(
            o => o.PostId == postId && o.LenderUserId == lenderId,
            ct);

    public async Task<IReadOnlyList<BorrowOffer>> ListOffersForLenderAsync(
        Guid lenderId,
        CancellationToken ct = default) =>
        await _db.BorrowOffers
            .AsNoTracking()
            .Include(o => o.Post)
            .ThenInclude(p => p.Owner)
            .ThenInclude(u => u.StudentProfile)
            .Include(o => o.Post)
            .ThenInclude(p => p.Owner)
            .ThenInclude(u => u.Department)
            .Include(o => o.Post)
            .ThenInclude(p => p.Handovers)
            .Where(o => o.LenderUserId == lenderId)
            .OrderByDescending(o => o.CreatedAtUtc)
            .AsSplitQuery()
            .ToListAsync(ct);

    public Task<BorrowHandover?> GetHandoverByOfferIdAsync(
        Guid offerId,
        CancellationToken ct = default) =>
        HandoverQuery().FirstOrDefaultAsync(h => h.OfferId == offerId, ct);

    public async Task<IReadOnlyList<BorrowHandover>> ListHandoversForUserAsync(
        Guid userId,
        CancellationToken ct = default) =>
        await HandoverQuery()
            .AsNoTracking()
            .Where(h => h.LenderUserId == userId || h.BorrowerUserId == userId)
            .OrderByDescending(h => h.HandedOverAtUtc)
            .ToListAsync(ct);

    public async Task AddPostAsync(BorrowPost post, CancellationToken ct = default) =>
        await _db.BorrowPosts.AddAsync(post, ct);

    public async Task AddOfferAsync(BorrowOffer offer, CancellationToken ct = default) =>
        await _db.BorrowOffers.AddAsync(offer, ct);

    public async Task AddHandoverAsync(BorrowHandover handover, CancellationToken ct = default) =>
        await _db.BorrowHandovers.AddAsync(handover, ct);

    public void UpdatePost(BorrowPost post) => _db.BorrowPosts.Update(post);

    public void UpdateOffer(BorrowOffer offer) => _db.BorrowOffers.Update(offer);

    private IQueryable<BorrowPost> PostQuery() =>
        _db.BorrowPosts
            .Include(p => p.Owner)
            .ThenInclude(u => u.StudentProfile)
            .Include(p => p.Owner)
            .ThenInclude(u => u.Department)
            .Include(p => p.Offers)
            .ThenInclude(o => o.Lender)
            .ThenInclude(u => u.StudentProfile)
            .Include(p => p.Handovers)
            .AsSplitQuery();

    private IQueryable<BorrowHandover> HandoverQuery() =>
        _db.BorrowHandovers
            .Include(h => h.Post)
            .Include(h => h.Lender)
            .Include(h => h.Borrower)
            .ThenInclude(u => u.StudentProfile)
            .Include(h => h.Borrower)
            .ThenInclude(u => u.Department);
}
