using CampusKey.Application.Dashboard;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Abstractions;

public interface IDashboardRepository
{
    Task<DashboardSnapshot> GetSnapshotAsync(
        Guid userId,
        Role role,
        Guid? departmentId,
        DateTime utcDayStart,
        CancellationToken ct = default);
}
