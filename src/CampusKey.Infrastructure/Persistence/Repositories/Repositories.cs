using System.Data;
using CampusKey.Application.Abstractions;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace CampusKey.Infrastructure.Persistence.Repositories;

public class UserRepository : IUserRepository
{
    private readonly CampusKeyDbContext _db;

    public UserRepository(CampusKeyDbContext db) => _db = db;

    public Task<User?> FindByUsernameAsync(string username, CancellationToken ct = default) =>
        _db.Users
            .Include(u => u.StudentProfile)
            .Include(u => u.Department)
            .FirstOrDefaultAsync(u => u.Username == username, ct);

    public Task<User?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        _db.Users
            .Include(u => u.StudentProfile)
            .Include(u => u.Department)
            .FirstOrDefaultAsync(u => u.Id == id, ct);

    public Task<bool> UsernameExistsAsync(string username, CancellationToken ct = default) =>
        _db.Users.AnyAsync(u => u.Username == username, ct);

    public Task<bool> EmailExistsAsync(string email, CancellationToken ct = default) =>
        _db.Users.AnyAsync(u => u.Email != null && u.Email == email, ct);

    public Task<bool> AnyAsync(CancellationToken ct = default) =>
        _db.Users.AnyAsync(ct);

    public async Task<int> CountAsync(
        Role? role,
        Guid? departmentId,
        CancellationToken ct = default)
    {
        var query = _db.Users.AsQueryable();

        if (role is { } selectedRole)
        {
            query = query.Where(u => u.Role == selectedRole);
        }

        if (departmentId is { } selectedDepartment)
        {
            query = query.Where(u => u.DepartmentId == selectedDepartment);
        }

        return await query.CountAsync(ct);
    }

    public async Task<IReadOnlyList<User>> ListStudentsAsync(
        Guid? departmentId,
        CancellationToken ct = default)
    {
        var query = _db.Users
            .Include(u => u.StudentProfile)
            .Include(u => u.Department)
            .Where(u => u.Role == Role.Student);

        if (departmentId is { } selected)
        {
            query = query.Where(u => u.DepartmentId == selected);
        }

        return await query
            .OrderByDescending(u => u.CreatedAtUtc)
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<User>> ListStaffAsync(CancellationToken ct = default) =>
        await _db.Users
            .Include(u => u.Department)
            .Where(u => u.Role != Role.Student)
            .OrderBy(u => u.FullName ?? u.Username)
            .ToListAsync(ct);

    public async Task AddAsync(User user, CancellationToken ct = default) =>
        await _db.Users.AddAsync(user, ct);

    public void Update(User user) => _db.Users.Update(user);
}

public class RefreshTokenRepository : IRefreshTokenRepository
{
    private readonly CampusKeyDbContext _db;

    public RefreshTokenRepository(CampusKeyDbContext db) => _db = db;

    public Task<RefreshToken?> FindByHashAsync(string tokenHash, CancellationToken ct = default) =>
        _db.RefreshTokens
            .Include(t => t.User)
            .ThenInclude(u => u.StudentProfile)
            .FirstOrDefaultAsync(t => t.TokenHash == tokenHash, ct);

    public async Task RevokeFamilyAsync(Guid familyId, DateTime revokedAtUtc, CancellationToken ct = default)
    {
        var tokens = await _db.RefreshTokens
            .Where(t => t.FamilyId == familyId && t.RevokedAtUtc == null)
            .ToListAsync(ct);

        foreach (var token in tokens)
        {
            token.RevokedAtUtc = revokedAtUtc;
            token.UpdatedAtUtc = revokedAtUtc;
        }
    }

    public async Task RevokeAllForUserAsync(Guid userId, DateTime revokedAtUtc, CancellationToken ct = default)
    {
        var tokens = await _db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAtUtc == null)
            .ToListAsync(ct);

        foreach (var token in tokens)
        {
            token.RevokedAtUtc = revokedAtUtc;
            token.UpdatedAtUtc = revokedAtUtc;
        }
    }

    public async Task AddAsync(RefreshToken token, CancellationToken ct = default) =>
        await _db.RefreshTokens.AddAsync(token, ct);

    public void Update(RefreshToken token) => _db.RefreshTokens.Update(token);
}

public class TwoFactorRepository : ITwoFactorRepository
{
    private readonly CampusKeyDbContext _db;

    public TwoFactorRepository(CampusKeyDbContext db) => _db = db;

    public Task<TwoFactorCode?> FindByTokenAsync(string twoFactorToken, CancellationToken ct = default) =>
        _db.TwoFactorCodes
            .Include(c => c.User)
            .ThenInclude(u => u.StudentProfile)
            .Include(c => c.User)
            .ThenInclude(u => u.Department)
            .FirstOrDefaultAsync(c => c.TwoFactorToken == twoFactorToken, ct);

    public async Task InvalidateAllForUserAsync(Guid userId, DateTime now, CancellationToken ct = default)
    {
        var existing = await _db.TwoFactorCodes
            .Where(c => c.UserId == userId && c.UsedAtUtc == null && c.ExpiresAtUtc > now)
            .ToListAsync(ct);

        foreach (var code in existing)
        {
            code.UsedAtUtc = now;
            code.UpdatedAtUtc = now;
        }
    }

    public async Task AddAsync(TwoFactorCode code, CancellationToken ct = default) =>
        await _db.TwoFactorCodes.AddAsync(code, ct);

    public void Update(TwoFactorCode code) => _db.TwoFactorCodes.Update(code);
}

public class AuditLogRepository : IAuditLogRepository
{
    private readonly CampusKeyDbContext _db;

    public AuditLogRepository(CampusKeyDbContext db) => _db = db;

    public async Task AddAsync(AuditLog log, CancellationToken ct = default) =>
        await _db.AuditLogs.AddAsync(log, ct);
}

public class StudentApplicationRepository : IStudentApplicationRepository
{
    private readonly CampusKeyDbContext _db;

    public StudentApplicationRepository(CampusKeyDbContext db) => _db = db;

    public Task<StudentApplication?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        _db.StudentApplications
            .Include(a => a.Department)
            .FirstOrDefaultAsync(a => a.Id == id, ct);

    public async Task<IReadOnlyList<StudentApplication>> ListAsync(
        ApplicationStatus? status,
        Guid? departmentId,
        CancellationToken ct = default)
    {
        var query = _db.StudentApplications
            .Include(a => a.Department)
            .AsQueryable();

        if (status is { } selectedStatus)
        {
            query = query.Where(a => a.Status == selectedStatus);
        }

        if (departmentId is { } selectedDepartment)
        {
            query = query.Where(a => a.DepartmentId == selectedDepartment);
        }

        return await query
            .OrderByDescending(a => a.CreatedAtUtc)
            .ToListAsync(ct);
    }

    public Task<bool> HasActiveForRegNoAsync(string regNo, CancellationToken ct = default) =>
        _db.StudentApplications.AnyAsync(
            a => a.RegNo == regNo && a.Status != ApplicationStatus.Rejected, ct);

    public Task<bool> HasActiveForEmailAsync(string email, CancellationToken ct = default) =>
        _db.StudentApplications.AnyAsync(
            a => a.Email == email && a.Status != ApplicationStatus.Rejected, ct);

    public async Task AddAsync(StudentApplication application, CancellationToken ct = default) =>
        await _db.StudentApplications.AddAsync(application, ct);

    public void Update(StudentApplication application) => _db.StudentApplications.Update(application);
}

public class DepartmentRepository : IDepartmentRepository
{
    private readonly CampusKeyDbContext _db;

    public DepartmentRepository(CampusKeyDbContext db) => _db = db;

    public async Task<IReadOnlyList<Department>> ListActiveAsync(CancellationToken ct = default) =>
        await _db.Departments
            .Where(d => d.IsActive)
            .OrderBy(d => d.Name)
            .ToListAsync(ct);

    public async Task<IReadOnlyList<Department>> ListAllAsync(CancellationToken ct = default) =>
        await _db.Departments
            .OrderBy(d => d.Name)
            .ToListAsync(ct);

    public Task<Department?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        _db.Departments.FirstOrDefaultAsync(d => d.Id == id, ct);

    public Task<bool> NameExistsAsync(string name, CancellationToken ct = default) =>
        _db.Departments.AnyAsync(d => d.Name.ToLower() == name.ToLower(), ct);

    public Task<bool> CodeExistsAsync(string code, CancellationToken ct = default) =>
        _db.Departments.AnyAsync(d => d.Code.ToLower() == code.ToLower(), ct);

    public async Task AddAsync(Department department, CancellationToken ct = default) =>
        await _db.Departments.AddAsync(department, ct);
}

public class NotificationRepository : INotificationRepository
{
    private readonly CampusKeyDbContext _db;

    public NotificationRepository(CampusKeyDbContext db) => _db = db;

    public async Task AddAsync(Notification notification, CancellationToken ct = default) =>
        await _db.Notifications.AddAsync(notification, ct);
}

public class UnitOfWork : IUnitOfWork
{
    private readonly CampusKeyDbContext _db;

    public UnitOfWork(CampusKeyDbContext db) => _db = db;

    public Task<int> SaveChangesAsync(CancellationToken ct = default) => _db.SaveChangesAsync(ct);

    public async Task<T> ExecuteInTransactionAsync<T>(
        Func<CancellationToken, Task<T>> operation,
        IsolationLevel isolationLevel = IsolationLevel.ReadCommitted,
        CancellationToken ct = default)
    {
        // A retrying execution strategy rejects user-initiated transactions, so
        // the transaction has to be created inside the strategy callback.
        var strategy = _db.Database.CreateExecutionStrategy();

        return await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _db.Database.BeginTransactionAsync(isolationLevel, ct);
            var result = await operation(ct);
            await transaction.CommitAsync(ct);
            return result;
        });
    }

    public Task ExecuteInTransactionAsync(
        Func<CancellationToken, Task> operation,
        IsolationLevel isolationLevel = IsolationLevel.ReadCommitted,
        CancellationToken ct = default) =>
        ExecuteInTransactionAsync(
            async token =>
            {
                await operation(token);
                return true;
            },
            isolationLevel,
            ct);
}
