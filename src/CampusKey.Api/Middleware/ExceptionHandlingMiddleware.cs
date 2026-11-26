using CampusKey.Application.Common;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace CampusKey.Api.Middleware;

/// <summary>
/// Converts exceptions to the standard error envelope:
/// { "error": { "code", "message", "details", "traceId" } }.
/// </summary>
public class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;
    private readonly IHostEnvironment _environment;

    public ExceptionHandlingMiddleware(
        RequestDelegate next,
        ILogger<ExceptionHandlingMiddleware> logger,
        IHostEnvironment environment)
    {
        _next = next;
        _logger = logger;
        _environment = environment;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (AppException ex)
        {
            await WriteAsync(context, ex.StatusCode, ex.Code, ex.Message, ex.Details);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            // Client disconnected; nothing to report.
        }
        catch (DbUpdateConcurrencyException ex)
        {
            // Rowversion conflicts are a normal racing-client outcome (double
            // click, two tabs), not an internal failure.
            _logger.LogInformation(
                ex, "Concurrency conflict on {Method} {Path}", context.Request.Method, context.Request.Path);

            await WriteAsync(
                context,
                StatusCodes.Status409Conflict,
                "CONCURRENCY_CONFLICT",
                "Someone else changed this record at the same time. Reload and try again.",
                null);
        }
        catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 1205 })
        {
            // SQL Server chose this transaction as a deadlock victim.
            _logger.LogWarning(
                ex, "Deadlock on {Method} {Path}", context.Request.Method, context.Request.Path);

            await WriteAsync(
                context,
                StatusCodes.Status409Conflict,
                "CONCURRENCY_CONFLICT",
                "The request conflicted with another change. Reload and try again.",
                null);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled exception on {Method} {Path}", context.Request.Method, context.Request.Path);

            var message = _environment.IsDevelopment()
                ? ex.Message
                : "An unexpected error occurred. Try again or contact the administrator.";

            await WriteAsync(context, StatusCodes.Status500InternalServerError, "INTERNAL_ERROR", message, null);
        }
    }

    private static async Task WriteAsync(HttpContext context, int statusCode, string code, string message, object? details)
    {
        if (context.Response.HasStarted)
        {
            return;
        }

        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "application/json";

        await context.Response.WriteAsJsonAsync(new
        {
            error = new
            {
                code,
                message,
                details,
                traceId = context.TraceIdentifier,
            },
        });
    }
}
