using CampusKey.Application.Face;
using CampusKey.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CampusKey.Api.Controllers;

[ApiController]
[Route("health")]
[AllowAnonymous]
public class HealthController : ControllerBase
{
    private readonly CampusKeyDbContext _db;

    public HealthController(CampusKeyDbContext db) => _db = db;

    /// <summary>Process is up (no dependencies checked).</summary>
    [HttpGet("live")]
    public IActionResult Live() => Ok(new { status = "ok", utc = DateTime.UtcNow });

    /// <summary>Database connectivity check used by deployment readiness probes.</summary>
    [HttpGet("ready")]
    public async Task<IActionResult> Ready(CancellationToken ct)
    {
        var canConnect = await _db.Database.CanConnectAsync(ct);

        var payload = new
        {
            status = canConnect ? "ok" : "degraded",
            database = canConnect ? "connected" : "unreachable",
            utc = DateTime.UtcNow,
        };

        return canConnect ? Ok(payload) : StatusCode(StatusCodes.Status503ServiceUnavailable, payload);
    }

    /// <summary>Face biometrics engine readiness and ONNX model pipeline status.</summary>
    [HttpGet("face")]
    public IActionResult Face([FromServices] IFaceEngine faceEngine)
    {
        var ready = faceEngine.IsReady;
        var payload = new
        {
            status = ready ? "ok" : "degraded",
            ready,
            models = new
            {
                detector = faceEngine.DetectorModelName,
                liveness = faceEngine.LivenessModelName,
                embedding = faceEngine.EmbeddingModelName,
                version = faceEngine.ModelVersion
            },
            utc = DateTime.UtcNow
        };

        return ready ? Ok(payload) : StatusCode(StatusCodes.Status503ServiceUnavailable, payload);
    }
}
