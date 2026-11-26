using CampusKey.Api.Authorization;
using CampusKey.Application.Staff;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CampusKey.Api.Controllers;

[Route("api/v1/staff")]
public class StaffController : ApiControllerBase
{
    private readonly IStaffAccountService _staff;

    public StaffController(IStaffAccountService staff) => _staff = staff;

    /// <summary>All staff accounts (Super Admin only).</summary>
    [HttpGet]
    [Authorize(Policy = Policies.SuperAdmin)]
    public async Task<ActionResult<IReadOnlyList<StaffAccountDto>>> List(CancellationToken ct) =>
        Ok(await _staff.ListAsync(CurrentUserId, ct));

    /// <summary>Creates a staff account and emails one-time credentials when an email is supplied.</summary>
    [HttpPost]
    [Authorize(Policy = Policies.SuperAdmin)]
    public async Task<ActionResult<CreateStaffResult>> Create(
        CreateStaffRequest request,
        CancellationToken ct)
    {
        var result = await _staff.CreateAsync(
            request, CurrentUserId, ClientIp, ClientUserAgent, ct);

        return Created($"/api/v1/staff/{result.Staff.Id}", result);
    }

    /// <summary>Enables or disables a staff account. The last active Super Admin cannot be disabled.</summary>
    [HttpPost("{id:guid}/status")]
    [Authorize(Policy = Policies.SuperAdmin)]
    public async Task<ActionResult<StaffAccountDto>> SetStatus(
        Guid id,
        SetStaffActiveRequest request,
        CancellationToken ct) =>
        Ok(await _staff.SetActiveAsync(
            id, request, CurrentUserId, ClientIp, ClientUserAgent, ct));
}
