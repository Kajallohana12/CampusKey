using CampusKey.Application.Setup;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CampusKey.Api.Controllers;

[Route("api/v1/setup")]
public class SetupController : ApiControllerBase
{
    private readonly ISetupService _setup;

    public SetupController(ISetupService setup) => _setup = setup;

    /// <summary>Reports whether the installation still needs its first Super Admin.</summary>
    [HttpGet("status")]
    [AllowAnonymous]
    public async Task<ActionResult<SetupStatusDto>> Status(CancellationToken ct) =>
        Ok(await _setup.GetStatusAsync(ct));

    /// <summary>
    /// Creates the first Super Admin. Only works while no user accounts exist, so
    /// it cannot be used to add administrators after setup is complete.
    /// </summary>
    [HttpPost]
    [AllowAnonymous]
    public async Task<ActionResult<SetupResult>> Create(
        SetupRequest request,
        CancellationToken ct)
    {
        var result = await _setup.CreateFirstAdministratorAsync(
            request, ClientIp, ClientUserAgent, ct);

        return Created("/api/v1/auth/me", result);
    }
}
