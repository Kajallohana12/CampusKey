using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;

namespace CampusKey.Api.Controllers;

/// <summary>Shared request metadata helpers for authenticated controllers.</summary>
[ApiController]
public abstract class ApiControllerBase : ControllerBase
{
    protected Guid CurrentUserId =>
        Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new InvalidOperationException("The access token does not contain a user id claim."));

    protected string CurrentRole => User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;

    protected string? ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString();

    protected string? ClientUserAgent =>
        Request.Headers.UserAgent.ToString() is { Length: > 0 } agent
            ? agent[..Math.Min(agent.Length, 256)]
            : null;
}
