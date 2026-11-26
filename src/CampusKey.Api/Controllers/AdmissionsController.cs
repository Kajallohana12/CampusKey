using CampusKey.Api.Authorization;
using CampusKey.Application.Admissions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CampusKey.Api.Controllers;

[Route("api/v1/admissions")]
public class AdmissionsController : ApiControllerBase
{
    private readonly IAdmissionService _admissions;

    public AdmissionsController(IAdmissionService admissions) => _admissions = admissions;

    /// <summary>Public admission form submission.</summary>
    [HttpPost]
    [AllowAnonymous]
    public async Task<ActionResult<AdmissionDto>> Submit(SubmitAdmissionRequest request, CancellationToken ct)
    {
        var application = await _admissions.SubmitAsync(request, ClientIp, ClientUserAgent, ct);
        return Created($"/api/v1/admissions/{application.Id}", application);
    }

    /// <summary>Applications for the reviewer's department (Super Admin sees all).</summary>
    [HttpGet]
    [Authorize(Policy = Policies.AdmissionReviewers)]
    public async Task<ActionResult<IReadOnlyList<AdmissionDto>>> List(
        [FromQuery] string? status,
        CancellationToken ct) =>
        Ok(await _admissions.ListAsync(status, CurrentUserId, ct));

    /// <summary>Approves the application and returns the one-time temporary password.</summary>
    [HttpPost("{id:guid}/approve")]
    [Authorize(Policy = Policies.AdmissionReviewers)]
    public async Task<ActionResult<ApproveAdmissionResult>> Approve(Guid id, CancellationToken ct) =>
        Ok(await _admissions.ApproveAsync(id, CurrentUserId, ClientIp, ClientUserAgent, ct));

    [HttpPost("{id:guid}/reject")]
    [Authorize(Policy = Policies.AdmissionReviewers)]
    public async Task<ActionResult<AdmissionDto>> Reject(
        Guid id,
        RejectAdmissionRequest request,
        CancellationToken ct) =>
        Ok(await _admissions.RejectAsync(id, request, CurrentUserId, ClientIp, ClientUserAgent, ct));
}
