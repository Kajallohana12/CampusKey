using System.Text.RegularExpressions;
using CampusKey.Application.Abstractions;
using CampusKey.Application.Common;
using CampusKey.Domain.Entities;

namespace CampusKey.Application.Departments;

public sealed record DepartmentDto(Guid Id, string Name, string Code, bool IsActive);

public sealed record CreateDepartmentRequest(string Name, string? Code = null);

public interface IDepartmentService
{
    Task<IReadOnlyList<DepartmentDto>> ListActiveAsync(CancellationToken ct = default);

    Task<IReadOnlyList<DepartmentDto>> ListAllAsync(CancellationToken ct = default);

    Task<DepartmentDto> CreateAsync(
        CreateDepartmentRequest request,
        Guid actorUserId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);
}

/// <summary>
/// Department reference data. The public list feeds admission and student forms;
/// Super Admins can add new departments as the university grows.
/// </summary>
public partial class DepartmentService : IDepartmentService
{
    private readonly IDepartmentRepository _departments;
    private readonly IAuditLogRepository _audit;
    private readonly IUnitOfWork _unitOfWork;
    private readonly TimeProvider _clock;

    public DepartmentService(
        IDepartmentRepository departments,
        IAuditLogRepository audit,
        IUnitOfWork unitOfWork,
        TimeProvider clock)
    {
        _departments = departments;
        _audit = audit;
        _unitOfWork = unitOfWork;
        _clock = clock;
    }

    public async Task<IReadOnlyList<DepartmentDto>> ListActiveAsync(CancellationToken ct = default)
    {
        var departments = await _departments.ListActiveAsync(ct);
        return departments.Select(Map).ToList();
    }

    public async Task<IReadOnlyList<DepartmentDto>> ListAllAsync(CancellationToken ct = default)
    {
        var departments = await _departments.ListAllAsync(ct);
        return departments.Select(Map).ToList();
    }

    public async Task<DepartmentDto> CreateAsync(
        CreateDepartmentRequest request,
        Guid actorUserId,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default)
    {
        var name = request.Name?.Trim() ?? string.Empty;
        var code = (request.Code ?? string.Empty).Trim().ToUpperInvariant();

        if (name.Length is < 2 or > 128)
        {
            throw AppException.Validation(
                "INVALID_DEPARTMENT_NAME",
                "Department name must be between 2 and 128 characters.");
        }

        if (code.Length is < 2 or > 16 || !CodeRegex().IsMatch(code))
        {
            throw AppException.Validation(
                "INVALID_DEPARTMENT_CODE",
                "Department code must be 2–16 letters, digits or hyphens (for example CS or BBA).");
        }

        if (await _departments.NameExistsAsync(name, ct))
        {
            throw AppException.Conflict(
                "DEPARTMENT_NAME_IN_USE",
                "A department with that name already exists.");
        }

        if (await _departments.CodeExistsAsync(code, ct))
        {
            throw AppException.Conflict(
                "DEPARTMENT_CODE_IN_USE",
                "A department with that code already exists.");
        }

        var now = _clock.GetUtcNow().UtcDateTime;
        var department = new Department
        {
            Name = name,
            Code = code,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _departments.AddAsync(department, ct);
        await _audit.AddAsync(new AuditLog
        {
            UserId = actorUserId,
            Action = "department.created",
            Entity = nameof(Department),
            EntityId = department.Id.ToString(),
            IpAddress = ipAddress,
            UserAgent = userAgent,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _unitOfWork.SaveChangesAsync(ct);

        return Map(department);
    }

    private static DepartmentDto Map(Department department) =>
        new(department.Id, department.Name, department.Code, department.IsActive);

    [GeneratedRegex("^[A-Z0-9][A-Z0-9-]*$")]
    private static partial Regex CodeRegex();
}
