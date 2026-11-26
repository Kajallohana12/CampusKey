using Microsoft.Extensions.Configuration.Json;
using Microsoft.Extensions.Configuration.Memory;

namespace CampusKey.Api.Configuration;

/// <summary>
/// Loads a gitignored <c>.env</c> file so local secrets (JWT signing key, SMTP
/// app password, connection string) live in one place instead of being spread
/// across appsettings files.
/// </summary>
/// <remarks>
/// The file is looked up from the API content root and then its parents, which
/// means the single <c>.env</c> at the repository root is found when the API runs
/// from <c>src/CampusKey.Api</c>. Vite reads the same file for the web app.
///
/// Precedence, highest first:
/// real environment variables / command line > user-secrets > .env >
/// appsettings.Development.json > appsettings.json.
///
/// Keys may use the .NET convention (<c>Smtp__Password</c>) or one of the
/// friendly aliases below (<c>SMTP_PASSWORD</c>). The file is read once at
/// startup; restart the API after editing it. There is no inline-comment syntax:
/// put <c>#</c> comments on their own line so passwords may contain '#'. Values
/// may be wrapped in single or double quotes, which are stripped.
/// </remarks>
internal static class DotEnvConfiguration
{
    private const int MaxParentLookups = 8;

    private static readonly Dictionary<string, string> Aliases =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["DB_CONNECTION"] = "ConnectionStrings:Default",
            ["JWT_KEY"] = "Jwt:Key",
            ["JWT_ISSUER"] = "Jwt:Issuer",
            ["JWT_AUDIENCE"] = "Jwt:Audience",
            ["JWT_ACCESS_TOKEN_MINUTES"] = "Jwt:AccessTokenMinutes",
            ["JWT_REFRESH_TOKEN_DAYS"] = "Jwt:RefreshTokenDays",
            ["SMTP_HOST"] = "Smtp:Host",
            ["SMTP_PORT"] = "Smtp:Port",
            ["SMTP_ENABLE_SSL"] = "Smtp:EnableSsl",
            ["SMTP_USERNAME"] = "Smtp:Username",
            ["SMTP_PASSWORD"] = "Smtp:Password",
            ["SMTP_FROM_ADDRESS"] = "Smtp:FromAddress",
            ["SMTP_FROM_NAME"] = "Smtp:FromName",
            ["SMTP_TIMEOUT_SECONDS"] = "Smtp:TimeoutSeconds",
        };

    /// <summary>
    /// Adds the values from the nearest <c>.env</c> file, if one exists, just
    /// above the appsettings files and below user-secrets / environment
    /// variables. No file (and no values) is a no-op.
    /// </summary>
    public static void AddDotEnv(
        IConfigurationBuilder builder,
        string contentRootPath,
        ILogger? logger = null)
    {
        var path = FindEnvFile(contentRootPath);
        if (path is null)
        {
            return;
        }

        Dictionary<string, string?> values;
        try
        {
            values = Parse(path);
        }
        catch (Exception ex)
        {
            // A malformed local secrets file must not stop the API from using
            // appsettings / user-secrets; surface the problem instead.
            if (logger is not null)
            {
                logger.LogWarning(ex, "Could not read the .env file at {Path}.", path);
            }
            else
            {
                Console.Error.WriteLine($"Could not read the .env file at {path}: {ex.Message}");
            }

            return;
        }

        if (values.Count == 0)
        {
            return;
        }

        builder.Sources.Insert(SourceInsertIndex(builder), new MemoryConfigurationSource
        {
            InitialData = values,
        });
    }

    private static int SourceInsertIndex(IConfigurationBuilder builder)
    {
        // Keep .env above appsettings*.json but below user-secrets (which is
        // also a JSON source, so only appsettings* counts) and env variables.
        var index = 0;
        for (var i = 0; i < builder.Sources.Count; i++)
        {
            if (builder.Sources[i] is JsonConfigurationSource json &&
                json.Path is not null &&
                json.Path.StartsWith("appsettings", StringComparison.OrdinalIgnoreCase))
            {
                index = i + 1;
            }
        }

        return index;
    }

    private static string? FindEnvFile(string startDirectory)
    {
        var directory = new DirectoryInfo(startDirectory);
        for (var depth = 0; directory is not null && depth < MaxParentLookups; depth++)
        {
            var candidate = Path.Combine(directory.FullName, ".env");
            if (File.Exists(candidate))
            {
                return candidate;
            }

            directory = directory.Parent;
        }

        return null;
    }

    private static Dictionary<string, string?> Parse(string path)
    {
        var values = new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase);

        foreach (var rawLine in File.ReadAllLines(path))
        {
            var line = rawLine.Trim();
            if (line.Length == 0 || line[0] == '#')
            {
                continue;
            }

            if (line.StartsWith("export ", StringComparison.OrdinalIgnoreCase))
            {
                line = line["export ".Length..].TrimStart();
            }

            var separator = line.IndexOf('=');
            if (separator <= 0)
            {
                continue;
            }

            var key = line[..separator].Trim();
            if (key.Length == 0)
            {
                continue;
            }

            var value = line[(separator + 1)..].Trim();
            if (value.Length >= 2 &&
                ((value[0] == '"' && value[^1] == '"') ||
                 (value[0] == '\'' && value[^1] == '\'')))
            {
                value = value[1..^1];
            }

            values[MapKey(key)] = value;
        }

        return values;
    }

    private static string MapKey(string key)
    {
        if (Aliases.TryGetValue(key, out var mapped))
        {
            return mapped;
        }

        // Smtp__Password -> Smtp:Password (standard .NET env-var convention).
        return key.Replace("__", ":", StringComparison.Ordinal);
    }
}
