namespace CampusKey.Application.Dashboard;

/// <summary>
/// Raw counts returned by the persistence layer. The dashboard service turns
/// these into role-specific cards so the clients never calculate statistics.
/// </summary>
public sealed record DashboardCounts(
    int Students,
    int Staff,
    int PendingAdmissions,
    int ApprovedAdmissions,
    int ActiveCards,
    int PendingCardRequests,
    int OpenBorrowPosts,
    int ActiveBorrowHandovers,
    int ScansToday,
    int MyScansToday,
    int Departments,
    int ActiveExamTerms,
    int PendingExamRequests,
    int IssuedAdmitCards,
    int ActiveBookLoans,
    int OverdueBookLoans,
    int AvailableBookCopies,
    int Books,
    int PendingLabRequests,
    int ActiveLabs,
    int MyLabs,
    int ParkingInside,
    int ActiveSportsLoans,
    int OverdueSportsLoans,
    int AvailableSportsEquipment,
    int SportsEquipmentItems,
    string? MyCardStatus,
    int MyOpenBorrowPosts,
    int MyPendingOffers,
    int MyActiveHandovers);

public sealed record ActivityEntry(
    string Action,
    string? Actor,
    string? Entity,
    DateTime CreatedAtUtc);

public sealed record DashboardSnapshot(
    DashboardCounts Counts,
    IReadOnlyList<ActivityEntry> RecentActivity);

public sealed record DashboardStatDto(
    string Key,
    string Label,
    string Value,
    string? Hint,
    string? Link);

public sealed record DashboardActivityDto(
    string Action,
    string Label,
    string? Actor,
    DateTime CreatedAtUtc);

public sealed record DashboardDto(
    string Role,
    DateTime GeneratedAtUtc,
    IReadOnlyList<DashboardStatDto> Stats,
    IReadOnlyList<DashboardActivityDto> RecentActivity);
