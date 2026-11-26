namespace CampusKey.Application.Common;

/// <summary>
/// Domain/app-level failure with a stable machine-readable code and an HTTP
/// status. The API middleware converts it to the standard error envelope.
/// </summary>
public class AppException : Exception
{
    public AppException(string code, string message, int statusCode = 400, object? details = null)
        : base(message)
    {
        Code = code;
        StatusCode = statusCode;
        Details = details;
    }

    public string Code { get; }

    public int StatusCode { get; }

    public object? Details { get; }

    public static AppException NotFound(string what) =>
        new("NOT_FOUND", $"{what} was not found.", 404);

    public static AppException Forbidden(string message = "You are not allowed to perform this action.") =>
        new("FORBIDDEN", message, 403);

    public static AppException Conflict(string code, string message) =>
        new(code, message, 409);

    public static AppException Validation(string code, string message, object? details = null) =>
        new(code, message, 422, details);
}
