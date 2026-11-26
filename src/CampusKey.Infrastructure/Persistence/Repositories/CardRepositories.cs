using CampusKey.Application.Abstractions;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace CampusKey.Infrastructure.Persistence.Repositories;

public class CardRepository : ICardRepository
{
    private readonly CampusKeyDbContext _db;

    public CardRepository(CampusKeyDbContext db) => _db = db;

    public Task<CardRequest?> GetRequestByIdAsync(Guid id, CancellationToken ct = default) =>
        RequestQuery().FirstOrDefaultAsync(r => r.Id == id, ct);

    public Task<CardRequest?> GetLatestRequestForStudentAsync(
        Guid studentId,
        CancellationToken ct = default) =>
        RequestQuery()
            .Where(r => r.StudentUserId == studentId)
            .OrderByDescending(r => r.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);

    public Task<CardRequest?> GetPendingRequestForStudentAsync(
        Guid studentId,
        CancellationToken ct = default) =>
        RequestQuery().FirstOrDefaultAsync(
            r => r.StudentUserId == studentId && r.Status == CardRequestStatus.Pending,
            ct);

    public async Task<IReadOnlyList<CardRequest>> ListRequestsAsync(
        CardRequestStatus? status,
        Guid? departmentId,
        CancellationToken ct = default)
    {
        var query = RequestQuery();

        if (status is { } selected)
        {
            query = query.Where(r => r.Status == selected);
        }

        if (departmentId is { } department)
        {
            query = query.Where(r => r.Student.DepartmentId == department);
        }

        return await query
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToListAsync(ct);
    }

    public Task<DigitalCard?> GetCardByStudentIdAsync(
        Guid studentId,
        CancellationToken ct = default) =>
        CardQuery().FirstOrDefaultAsync(c => c.StudentUserId == studentId, ct);

    public Task<DigitalCard?> GetCardByIdAsync(Guid id, CancellationToken ct = default) =>
        CardQuery().FirstOrDefaultAsync(c => c.Id == id, ct);

    public Task<bool> CardNumberExistsAsync(string cardNumber, CancellationToken ct = default) =>
        _db.DigitalCards.AnyAsync(c => c.CardNumber == cardNumber, ct);

    public async Task AddRequestAsync(CardRequest request, CancellationToken ct = default) =>
        await _db.CardRequests.AddAsync(request, ct);

    public async Task AddCardAsync(DigitalCard card, CancellationToken ct = default) =>
        await _db.DigitalCards.AddAsync(card, ct);

    public async Task AddScanLogAsync(CardScanLog log, CancellationToken ct = default) =>
        await _db.CardScanLogs.AddAsync(log, ct);

    public void UpdateRequest(CardRequest request) => _db.CardRequests.Update(request);

    public void UpdateCard(DigitalCard card) => _db.DigitalCards.Update(card);

    private IQueryable<CardRequest> RequestQuery() =>
        _db.CardRequests
            .Include(r => r.Student)
            .ThenInclude(s => s.StudentProfile)
            .Include(r => r.Student)
            .ThenInclude(s => s.Department)
            .Include(r => r.Student)
            .ThenInclude(s => s.DigitalCard)
            .Include(r => r.ReviewedBy)
            .AsSplitQuery();

    private IQueryable<DigitalCard> CardQuery() =>
        _db.DigitalCards
            .Include(c => c.Student)
            .ThenInclude(s => s.StudentProfile)
            .Include(c => c.Student)
            .ThenInclude(s => s.Department)
            .AsSplitQuery();
}
