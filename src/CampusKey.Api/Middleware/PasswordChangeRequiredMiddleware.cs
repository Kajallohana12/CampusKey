using System.Security.Claims;

namespace CampusKey.Api.Middleware;

/// <summary>
/// Blocks an account that still holds its one-time temporary password from
/// using anything except the endpoints needed to replace that password. The web
/// app redirects on <c>mustChangePassword</c>, but the API must enforce it for
/// any other client too.
/// </summary>
public sealed class PasswordChangeRequiredMiddleware
{
    private static readonly string[] AllowedPrefixes =
    [
        "/api/v1/auth/me",
        "/api/v1/auth/login",
        "/api/v1/auth/refresh",
        "/api/v1/auth/logout",
        "/api/v1/auth/change-password",
        "/api/v1/setup/",
        "/health",
    ];

    private readonly RequestDelegate _next;

    public PasswordChangeRequiredMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context)
    {
        if (context.User.Identity?.IsAuthenticated == true &&
            string.Equals(
                context.User.FindFirstValue("mustChangePassword"),
                "true",
                StringComparison.OrdinalIgnoreCase) &&
            !IsAllowed(context.Request.Path))
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            context.Response.ContentType = "application/json";

            await context.Response.WriteAsJsonAsync(new
            {
                error = new
                {
                    code = "PASSWORD_CHANGE_REQUIRED",
                    message = "Change your temporary password before using CampusKey.",
                    details = (object?)null,
                    traceId = context.TraceIdentifier,
                },
            });

            return;
        }

        await _next(context);
    }

    private static bool IsAllowed(PathString path) =>
        AllowedPrefixes.Any(prefix =>
            path.StartsWithSegments(prefix, StringComparison.OrdinalIgnoreCase));
}
