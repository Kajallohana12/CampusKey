using CampusKey.Api.Authorization;
using CampusKey.Application.Departments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CampusKey.Api.Controllers;

[Route("api/v1/departments")]
public class DepartmentsController : ApiControllerBase
{
    private readonly IDepartmentService _departments;

    public DepartmentsController(IDepartmentService departments) => _departments = departments;

    /// <summary>Active departments, used by the public admission form.</summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<IReadOnlyList<DepartmentDto>>> List(CancellationToken ct) =>
        Ok(await _departments.ListActiveAsync(ct));

    /// <summary>Every department, including inactive ones, for the admin panel.</summary>
    [HttpGet("all")]
    [Authorize(Policy = Policies.SuperAdmin)]
    public async Task<ActionResult<IReadOnlyList<DepartmentDto>>> ListAll(CancellationToken ct) =>
        Ok(await _departments.ListAllAsync(ct));

    /// <summary>Create a new department for the university.</summary>
    [HttpPost]
    [Authorize(Policy = Policies.SuperAdmin)]
    public async Task<ActionResult<DepartmentDto>> Create(
        CreateDepartmentRequest request,
        CancellationToken ct)
    {
        var department = await _departments.CreateAsync(
            request, CurrentUserId, ClientIp, ClientUserAgent, ct);

        return Created($"/api/v1/departments/{department.Id}", department);
    }
}
