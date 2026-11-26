using System.Security.Claims;
using CampusKey.Application.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CampusKey.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
public class AuthController : ApiControllerBase
{
    private readonly IAuthService _auth;

    public AuthController(IAuthService auth) => _auth = auth;

    /// <summary>Signs in and returns an access token plus a rotating refresh token.</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<LoginResult>> Login(LoginRequest request, CancellationToken ct) =>
        Ok(await _auth.LoginAsync(request, ClientIp, ClientUserAgent, ct));

    /// <summary>Completes two-factor verification for students and issues tokens.</summary>
    [HttpPost("verify-2fa")]
    [AllowAnonymous]
    public async Task<ActionResult<LoginResult>> VerifyTwoFactor(VerifyTwoFactorRequest request, CancellationToken ct) =>
        Ok(await _auth.VerifyTwoFactorAsync(request, ClientIp, ClientUserAgent, ct));

    /// <summary>Resends a two-factor verification code to the student's email.</summary>
    [HttpPost("resend-2fa")]
    [AllowAnonymous]
    public async Task<ActionResult<ResendTwoFactorResult>> ResendTwoFactor(ResendTwoFactorRequest request, CancellationToken ct) =>
        Ok(await _auth.ResendTwoFactorAsync(request, ct));

    /// <summary>Rotates the refresh token. Reuse of an old token revokes the whole session family.</summary>
    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<ActionResult<LoginResult>> Refresh(RefreshRequest request, CancellationToken ct) =>
        Ok(await _auth.RefreshAsync(request.RefreshToken, ClientIp, ClientUserAgent, ct));

    /// <summary>Revokes the supplied refresh token. Idempotent.</summary>
    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> Logout(LogoutRequest request, CancellationToken ct)
    {
        await _auth.LogoutAsync(request.RefreshToken, ct);
        return NoContent();
    }

    /// <summary>Current user, role, department and student profile.</summary>
    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<MeResponse>> Me(CancellationToken ct) =>
        Ok(await _auth.GetMeAsync(CurrentUserId, ct));

    /// <summary>Changes the password. Clears the forced-change flag and ends other sessions.</summary>
    [HttpPost("change-password")]
    [Authorize]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request, CancellationToken ct)
    {
        await _auth.ChangePasswordAsync(CurrentUserId, request, ct);
        return NoContent();
    }
}
