using System.Data;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Abstractions;

public interface IUserRepository
{
    Task<User?> FindByUsernameAsync(string username, CancellationToken ct = default);

    Task<User?> GetByIdAsync(Guid id, CancellationToken ct = default);

    Task<bool> UsernameExistsAsync(string username, CancellationToken ct = default);

    Task<bool> EmailExistsAsync(string email, CancellationToken ct = default);

    Task<bool> AnyAsync(CancellationToken ct = default);

    Task<int> CountAsync(
        Role? role,
        Guid? departmentId,
        CancellationToken ct = default);

    Task<IReadOnlyList<User>> ListStudentsAsync(
        Guid? departmentId,
        CancellationToken ct = default);

    Task<IReadOnlyList<User>> ListStaffAsync(CancellationToken ct = default);

    Task AddAsync(User user, CancellationToken ct = default);

    void Update(User user);
}

public interface IRefreshTokenRepository
{
    Task<RefreshToken?> FindByHashAsync(string tokenHash, CancellationToken ct = default);

    Task RevokeFamilyAsync(Guid familyId, DateTime revokedAtUtc, CancellationToken ct = default);

    Task RevokeAllForUserAsync(Guid userId, DateTime revokedAtUtc, CancellationToken ct = default);

    Task AddAsync(RefreshToken token, CancellationToken ct = default);

    void Update(RefreshToken token);
}

public interface ITwoFactorRepository
{
    Task<TwoFactorCode?> FindByTokenAsync(string twoFactorToken, CancellationToken ct = default);

    Task InvalidateAllForUserAsync(Guid userId, DateTime now, CancellationToken ct = default);

    Task AddAsync(TwoFactorCode code, CancellationToken ct = default);

    void Update(TwoFactorCode code);
}

public interface IAuditLogRepository
{
    Task AddAsync(AuditLog log, CancellationToken ct = default);
}

public interface IStudentApplicationRepository
{
    Task<StudentApplication?> GetByIdAsync(Guid id, CancellationToken ct = default);

    Task<IReadOnlyList<StudentApplication>> ListAsync(
        ApplicationStatus? status,
        Guid? departmentId,
        CancellationToken ct = default);

    Task<bool> HasActiveForRegNoAsync(string regNo, CancellationToken ct = default);

    Task<bool> HasActiveForEmailAsync(string email, CancellationToken ct = default);

    Task AddAsync(StudentApplication application, CancellationToken ct = default);

    void Update(StudentApplication application);
}

public interface IDepartmentRepository
{
    Task<IReadOnlyList<Department>> ListActiveAsync(CancellationToken ct = default);

    Task<IReadOnlyList<Department>> ListAllAsync(CancellationToken ct = default);

    Task<Department?> GetByIdAsync(Guid id, CancellationToken ct = default);

    Task<bool> NameExistsAsync(string name, CancellationToken ct = default);

    Task<bool> CodeExistsAsync(string code, CancellationToken ct = default);

    Task AddAsync(Department department, CancellationToken ct = default);
}

public interface INotificationRepository
{
    Task AddAsync(Notification notification, CancellationToken ct = default);
}

public interface IUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken ct = default);

    /// <summary>
    /// Runs <paramref name="operation"/> inside one transaction and commits it.
    /// Any exception rolls everything back, so multi-step writes either all
    /// succeed or none do. Uses EF's execution strategy, which means it is safe
    /// with <c>EnableRetryOnFailure</c> (a plain user-initiated transaction is
    /// not).
    /// </summary>
    Task<T> ExecuteInTransactionAsync<T>(
        Func<CancellationToken, Task<T>> operation,
        IsolationLevel isolationLevel = IsolationLevel.ReadCommitted,
        CancellationToken ct = default);

    Task ExecuteInTransactionAsync(
        Func<CancellationToken, Task> operation,
        IsolationLevel isolationLevel = IsolationLevel.ReadCommitted,
        CancellationToken ct = default);
}
