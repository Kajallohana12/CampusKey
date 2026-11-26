using CampusKey.Api.Authorization;
using CampusKey.Application.Face;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CampusKey.Api.Controllers;

[Route("api/v1/face")]
[Authorize(Policy = Policies.Student)]
public class FaceController : ApiControllerBase
{
    private readonly IFaceService _face;

    public FaceController(IFaceService face) => _face = face;

    /// <summary>Enrolment state, model information and recent attempt summary.</summary>
    [HttpGet("status")]
    public async Task<ActionResult<FaceStatusResponse>> Status(CancellationToken ct) =>
        Ok(await _face.GetStatusAsync(CurrentUserId, ct));

    /// <summary>Last ten face verification attempts for the signed-in student.</summary>
    [HttpGet("attempts")]
    public async Task<ActionResult<IReadOnlyList<FaceAttemptDto>>> Attempts(CancellationToken ct) =>
        Ok(await _face.GetRecentAttemptsAsync(CurrentUserId, ct));

    /// <summary>
    /// Issues a single-use, time-limited challenge. Every register or verify
    /// request must consume a fresh challenge, preventing request replay.
    /// </summary>
    [HttpPost("challenge")]
    public async Task<ActionResult<FaceChallengeResponse>> Challenge(CancellationToken ct) =>
        Ok(await _face.IssueChallengeAsync(CurrentUserId, ct));

    /// <summary>Enrol or replace the student's face embedding after liveness and quality checks.</summary>
    [HttpPost("register")]
    public async Task<ActionResult<FaceRegisterResult>> Register(
        RegisterFaceRequest request,
        CancellationToken ct) =>
        Ok(await _face.RegisterAsync(
            CurrentUserId,
            request,
            ClientIp,
            ClientUserAgent,
            ct));

    /// <summary>1:1 face verification against the enrolled embedding.</summary>
    [HttpPost("verify")]
    public async Task<ActionResult<FaceVerifyResult>> Verify(
        VerifyFaceRequest request,
        CancellationToken ct) =>
        Ok(await _face.VerifyAsync(
            CurrentUserId,
            request,
            ClientIp,
            DeviceInfo,
            ct));

    private string? DeviceInfo
    {
        get
        {
            var value = Request.Headers["X-Device-Info"].ToString();
            if (string.IsNullOrWhiteSpace(value))
            {
                value = ClientUserAgent ?? string.Empty;
            }

            return value.Length > 256 ? value[..256] : value is { Length: > 0 } ? value : null;
        }
    }
}
