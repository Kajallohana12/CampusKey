using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace CampusKey.Infrastructure.Persistence;

/// <summary>
/// Used only by `dotnet ef` at design time so migrations can be added without
/// starting the API. The runtime uses the DI-configured DbContext instead.
/// </summary>
public class CampusKeyDbContextFactory : IDesignTimeDbContextFactory<CampusKeyDbContext>
{
    private const string FallbackConnectionString =
        "Server=localhost;Database=CampusKeyDb;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=True";

    public CampusKeyDbContext CreateDbContext(string[] args)
    {
        var connectionString =
            Environment.GetEnvironmentVariable("CAMPUSKEY_CONNECTION") ?? FallbackConnectionString;

        var options = new DbContextOptionsBuilder<CampusKeyDbContext>()
            .UseSqlServer(connectionString)
            .Options;

        return new CampusKeyDbContext(options);
    }
}
