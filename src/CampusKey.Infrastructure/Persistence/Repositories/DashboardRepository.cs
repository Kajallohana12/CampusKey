using CampusKey.Application.Abstractions;
using CampusKey.Application.Dashboard;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace CampusKey.Infrastructure.Persistence.Repositories;

/// <summary>
/// Live dashboard queries. Every value is read from the database; there are no
/// hard-coded or demo statistics. Department Admins are scoped to their own
/// department, students only see their own service counts, and Super Admins see
/// the whole campus.
/// </summary>
public class DashboardRepository : IDashboardRepository
{
    private readonly CampusKeyDbContext _db;

    public DashboardRepository(CampusKeyDbContext db) => _db = db;

    public async Task<DashboardSnapshot> GetSnapshotAsync(
        Guid userId,
        Role role,
        Guid? departmentId,
        DateTime utcDayStart,
        CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;

        var users = _db.Users.AsNoTracking();
        if (departmentId is { } scopedDepartment)
        {
            users = users.Where(u => u.DepartmentId == scopedDepartment);
        }

        var applications = _db.StudentApplications.AsNoTracking();
        if (departmentId is { } applicationDepartment)
        {
            applications = applications.Where(a => a.DepartmentId == applicationDepartment);
        }

        var cards = _db.DigitalCards.AsNoTracking();
        if (departmentId is { } cardDepartment)
        {
            cards = cards.Where(c => c.Student.DepartmentId == cardDepartment);
        }

        var cardRequests = _db.CardRequests.AsNoTracking();
        if (departmentId is { } cardRequestDepartment)
        {
            cardRequests = cardRequests.Where(r => r.Student.DepartmentId == cardRequestDepartment);
        }

        // Scans are shown to Department Admins scoped to their own students,
        // matching the class contract; Super Admins see the campus total.
        var scans = _db.CardScanLogs.AsNoTracking();
        if (departmentId is { } scanDepartment)
        {
            scans = scans.Where(s => s.DigitalCard.Student.DepartmentId == scanDepartment);
        }

        var myCardStatus = await _db.DigitalCards
            .AsNoTracking()
            .Where(c => c.StudentUserId == userId)
            .OrderByDescending(c => c.IssuedAtUtc)
            .Select(c => c.Status.ToString())
            .FirstOrDefaultAsync(ct);

        if (myCardStatus is null &&
            await _db.CardRequests.AnyAsync(
                r => r.StudentUserId == userId && r.Status == CardRequestStatus.Pending, ct))
        {
            myCardStatus = "Pending";
        }

        myCardStatus ??= "NotRequested";

        var counts = new DashboardCounts(
            Students: await users.CountAsync(u => u.Role == Role.Student, ct),
            Staff: await users.CountAsync(u => u.Role != Role.Student, ct),
            PendingAdmissions: await applications.CountAsync(
                a => a.Status == ApplicationStatus.Pending, ct),
            ApprovedAdmissions: await applications.CountAsync(
                a => a.Status == ApplicationStatus.Approved, ct),
            ActiveCards: await cards.CountAsync(
                c => c.Status == CardStatus.Active && c.ExpiresAtUtc > now, ct),
            PendingCardRequests: await cardRequests.CountAsync(
                r => r.Status == CardRequestStatus.Pending, ct),
            OpenBorrowPosts: await _db.BorrowPosts.CountAsync(
                p => p.Status == BorrowPostStatus.Open, ct),
            ActiveBorrowHandovers: await _db.BorrowHandovers.CountAsync(
                h => h.Status == BorrowHandoverStatus.Active
                    || h.Status == BorrowHandoverStatus.Overdue, ct),
            ScansToday: await scans.CountAsync(
                s => s.CreatedAtUtc >= utcDayStart, ct),
            MyScansToday: await _db.CardScanLogs.CountAsync(
                s => s.ScannedByUserId == userId && s.CreatedAtUtc >= utcDayStart, ct),
            Departments: await _db.Departments.CountAsync(d => d.IsActive, ct),
            ActiveExamTerms: await _db.ExamTerms.CountAsync(t => t.IsActive, ct),
            PendingExamRequests: await _db.AdmitCardRequests.CountAsync(
                r => r.Status == ExamRequestStatus.Pending, ct),
            IssuedAdmitCards: await _db.AdmitCards.CountAsync(c => c.IsActive, ct),
            ActiveBookLoans: await _db.BookLoans.CountAsync(
                l => l.Status == BookLoanStatus.Active || l.Status == BookLoanStatus.Overdue, ct),
            OverdueBookLoans: await _db.BookLoans.CountAsync(
                l => l.Status == BookLoanStatus.Overdue
                    || (l.Status == BookLoanStatus.Active && l.DueAtUtc < now), ct),
            AvailableBookCopies: await _db.BookCopies.CountAsync(
                c => c.Status == BookCopyStatus.Available, ct),
            Books: await _db.Books.CountAsync(ct),
            PendingLabRequests: await _db.LabPasswordRequests.CountAsync(
                r => r.Status == LabPasswordRequestStatus.Pending
                    || r.Status == LabPasswordRequestStatus.InProgress, ct),
            ActiveLabs: await _db.Labs.CountAsync(l => l.IsActive, ct),
            MyLabs: await _db.LabAdminAssignments.CountAsync(a => a.UserId == userId, ct),
            ParkingInside: await _db.ParkingSessions.CountAsync(
                s => s.Status == ParkingSessionStatus.Inside, ct),
            ActiveSportsLoans: await _db.SportsEquipmentLoans.CountAsync(
                l => l.Status == SportsEquipmentLoanStatus.Active
                    || l.Status == SportsEquipmentLoanStatus.Overdue, ct),
            OverdueSportsLoans: await _db.SportsEquipmentLoans.CountAsync(
                l => l.Status == SportsEquipmentLoanStatus.Overdue
                    || (l.Status == SportsEquipmentLoanStatus.Active && l.DueAtUtc < now), ct),
            AvailableSportsEquipment: await _db.SportsEquipments
                .Where(e => e.IsActive)
                .SumAsync(e => (int?)e.AvailableQuantity, ct) ?? 0,
            SportsEquipmentItems: await _db.SportsEquipments.CountAsync(e => e.IsActive, ct),
            MyCardStatus: myCardStatus,
            MyOpenBorrowPosts: await _db.BorrowPosts.CountAsync(
                p => p.OwnerUserId == userId && p.Status == BorrowPostStatus.Open, ct),
            MyPendingOffers: await _db.BorrowOffers.CountAsync(
                o => o.Post.OwnerUserId == userId && o.Status == BorrowOfferStatus.Pending, ct),
            MyActiveHandovers: await _db.BorrowHandovers.CountAsync(
                h => (h.BorrowerUserId == userId || h.LenderUserId == userId)
                    && h.Status != BorrowHandoverStatus.Returned, ct));

        var activity = await RecentActivityAsync(userId, role, departmentId, ct);

        return new DashboardSnapshot(counts, activity);
    }

    private async Task<IReadOnlyList<ActivityEntry>> RecentActivityAsync(
        Guid userId,
        Role role,
        Guid? departmentId,
        CancellationToken ct)
    {
        IQueryable<AuditLog> logs = _db.AuditLogs.AsNoTracking();

        if (role == Role.SuperAdmin)
        {
            // No additional filter: the Super Admin sees the whole audit trail.
        }
        else if (role == Role.DepartmentAdmin && departmentId is { } scopedDepartment)
        {
            logs = logs.Where(l =>
                l.User != null && l.User.DepartmentId == scopedDepartment);
        }
        else
        {
            logs = logs.Where(l => l.UserId == userId);
        }

        return await logs
            .OrderByDescending(l => l.CreatedAtUtc)
            .Take(8)
            .Select(l => new ActivityEntry(
                l.Action,
                l.User != null ? l.User.FullName ?? l.User.Username : null,
                l.Entity,
                l.CreatedAtUtc))
            .ToListAsync(ct);
    }
}
