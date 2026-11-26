namespace CampusKey.Application.Setup;

public sealed record SetupStatusDto(bool RequiresSetup, int Departments);

public sealed record SetupRequest(
    string FullName,
    string Username,
    string Email,
    string Password,
    string? Phone = null);

public sealed record SetupResult(
    Guid UserId,
    string Username,
    string FullName,
    string Email);
