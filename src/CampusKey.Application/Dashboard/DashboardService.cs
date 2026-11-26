using System.Globalization;
using CampusKey.Application.Abstractions;
using CampusKey.Application.Common;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Dashboard;

public interface IDashboardService
{
    Task<DashboardDto> GetAsync(Guid userId, CancellationToken ct = default);
}

/// <summary>
/// Builds the role-specific dashboard. The persistence layer returns raw counts;
/// this service decides which cards each role needs and maps audit actions to
/// readable activity labels.
/// </summary>
public class DashboardService : IDashboardService
{
    private readonly IUserRepository _users;
    private readonly IDashboardRepository _dashboard;
    private readonly TimeProvider _clock;

    public DashboardService(
        IUserRepository users,
        IDashboardRepository dashboard,
        TimeProvider clock)
    {
        _users = users;
        _dashboard = dashboard;
        _clock = clock;
    }

    public async Task<DashboardDto> GetAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _users.GetByIdAsync(userId, ct) ?? throw AppException.NotFound("User");
        var now = _clock.GetUtcNow().UtcDateTime;
        var scope = user.Role == Role.DepartmentAdmin ? user.DepartmentId : null;

        var snapshot = await _dashboard.GetSnapshotAsync(
            user.Id,
            user.Role,
            scope,
            now.Date,
            ct);

        var stats = BuildStats(user.Role, snapshot.Counts);
        var activity = snapshot.RecentActivity
            .Select(entry => new DashboardActivityDto(
                entry.Action,
                LabelFor(entry.Action),
                entry.Actor,
                DateTime.SpecifyKind(entry.CreatedAtUtc, DateTimeKind.Utc)))
            .ToList();

        return new DashboardDto(user.Role.ToString(), now, stats, activity);
    }

    private static IReadOnlyList<DashboardStatDto> BuildStats(Role role, DashboardCounts counts)
    {
        var departmentHint = role == Role.DepartmentAdmin ? "In your department" : "Across all departments";

        return role switch
        {
            Role.Student =>
            [
                new("card", "Digital card", CardLabel(counts.MyCardStatus), "Digital ID status", "/my-card"),
                Number("my-posts", "My open requests", counts.MyOpenBorrowPosts, "Borrow requests waiting for an offer", "/borrow"),
                Number("my-offers", "Offers received", counts.MyPendingOffers, "Offers waiting for your decision", "/borrow"),
                Number("my-handovers", "Active handovers", counts.MyActiveHandovers, "Items currently on loan", "/borrow"),
            ],

            Role.SuperAdmin =>
            [
                Number("students", "Students", counts.Students, departmentHint, "/students"),
                Number("staff", "Staff accounts", counts.Staff, "Administrators and campus staff", "/staff"),
                Number("pending-admissions", "Pending admissions", counts.PendingAdmissions, "Applications awaiting review", "/admissions"),
                Number("pending-card-requests", "Card requests", counts.PendingCardRequests, "Digital ID requests awaiting review", "/card-requests"),
                Number("active-cards", "Active cards", counts.ActiveCards, "Issued and currently valid"),
                Number("departments", "Departments", counts.Departments, "Active teaching departments", "/departments"),
            ],

            Role.DepartmentAdmin =>
            [
                Number("students", "Students", counts.Students, departmentHint, "/students"),
                Number("pending-admissions", "Pending admissions", counts.PendingAdmissions, "Applications awaiting review", "/admissions"),
                Number("pending-card-requests", "Card requests", counts.PendingCardRequests, "Digital ID requests awaiting review", "/card-requests"),
                Number("active-cards", "Active cards", counts.ActiveCards, "Issued and currently valid"),
                Number("scans-today", "Scans today", counts.ScansToday, "QR identity checks since midnight"),
            ],

            Role.ExamAdmin =>
            [
                Number("active-exam-terms", "Active exam terms", counts.ActiveExamTerms, "Exam sessions currently open"),
                Number("pending-exam-requests", "Pending admit cards", counts.PendingExamRequests, "Requests awaiting your review"),
                Number("issued-admit-cards", "Issued admit cards", counts.IssuedAdmitCards, "Active admit cards on record"),
            ],

            Role.Librarian =>
            [
                Number("active-loans", "Active loans", counts.ActiveBookLoans, "Books currently issued"),
                Number("overdue-loans", "Overdue loans", counts.OverdueBookLoans, "Loans past their due date"),
                Number("available-copies", "Available copies", counts.AvailableBookCopies, "Copies ready to issue"),
                Number("books", "Catalogue titles", counts.Books, "Titles in the catalogue"),
            ],

            Role.LabAdmin =>
            [
                Number("my-labs", "Assigned labs", counts.MyLabs, "Labs assigned to your account"),
                Number("pending-lab-requests", "Password requests", counts.PendingLabRequests, "Requests awaiting a response"),
                Number("active-labs", "Active labs", counts.ActiveLabs, "Labs available on campus"),
            ],

            Role.SecurityGuard =>
            [
                Number("my-scans-today", "My scans today", counts.MyScansToday, "QR checks you performed since midnight"),
                Number("scans-today", "Scans today", counts.ScansToday, "Campus-wide QR checks since midnight"),
                Number("active-cards", "Active cards", counts.ActiveCards, "Digital IDs currently valid"),
                Number("parking-inside", "Vehicles inside", counts.ParkingInside, "Cars currently checked in"),
            ],

            Role.Ssc =>
            [
                Number("active-equipment-loans", "Active loans", counts.ActiveSportsLoans, "Equipment currently issued"),
                Number("overdue-equipment-loans", "Overdue loans", counts.OverdueSportsLoans, "Loans past their due date"),
                Number("available-equipment", "Available equipment", counts.AvailableSportsEquipment, "Units ready to issue"),
                Number("equipment-items", "Equipment items", counts.SportsEquipmentItems, "Active equipment types"),
            ],

            _ =>
            [
                Number("students", "Students", counts.Students, departmentHint),
                Number("active-cards", "Active cards", counts.ActiveCards, "Issued and currently valid"),
                Number("open-borrow-posts", "Open borrow posts", counts.OpenBorrowPosts, "Campus-wide requests"),
            ],
        };
    }

    private static DashboardStatDto Number(
        string key,
        string label,
        int value,
        string? hint,
        string? link = null) =>
        new(
            key,
            label,
            value.ToString("N0", CultureInfo.InvariantCulture),
            hint,
            link);

    private static string CardLabel(string? status) => status switch
    {
        "Active" => "Active",
        "Pending" => "Pending",
        "Revoked" => "Revoked",
        "Expired" => "Expired",
        _ => "Not requested",
    };

    private static string LabelFor(string action) => action switch
    {
        "auth.login" => "Signed in",
        "auth.login_failed" => "Failed sign-in attempt",
        "auth.logout" => "Signed out",
        "auth.password_changed" => "Changed password",
        "setup.completed" => "Initial administrator created",
        "admission.submitted" => "Admission application submitted",
        "admission.approved" => "Admission approved",
        "admission.rejected" => "Admission rejected",
        "student.created" => "Student account created",
        "staff.created" => "Staff account created",
        "staff.activated" => "Staff account enabled",
        "staff.deactivated" => "Staff account disabled",
        "card.requested" => "Digital card requested",
        "card.request.approved" => "Digital card approved",
        "card.request.rejected" => "Digital card request rejected",
        "card.revoked" => "Digital card revoked",
        "department.created" => "Department created",
        "borrow.post.created" => "Borrow request created",
        "borrow.offer.created" => "Borrow offer submitted",
        "borrow.offer.accepted" => "Borrow offer accepted",
        "borrow.offer.declined" => "Borrow offer declined",
        "borrow.handover.created" => "Borrow handover recorded",
        _ => action.Replace('.', ' ').Replace('_', ' '),
    };
}
