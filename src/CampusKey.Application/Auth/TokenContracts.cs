using System.Text.RegularExpressions;
using CampusKey.Domain.Entities;

namespace CampusKey.Application.Auth;

/// <summary>
/// Password rules from the proposal: at least 8 characters with a mix of
/// letters and digits. Returns an empty list when the password is acceptable.
/// </summary>
public static partial class PasswordPolicy
{
    public const int MinimumLength = 8;

    public static IReadOnlyList<string> Validate(string? password)
    {
        var errors = new List<string>();

        if (string.IsNullOrWhiteSpace(password) || password.Length < MinimumLength)
        {
            errors.Add($"Password must be at least {MinimumLength} characters long.");
        }

        if (password is not null && !LetterRegex().IsMatch(password))
        {
            errors.Add("Password must contain at least one letter.");
        }

        if (password is not null && !DigitRegex().IsMatch(password))
        {
            errors.Add("Password must contain at least one digit.");
        }

        return errors;
    }

    [GeneratedRegex("[A-Za-z]")]
    private static partial Regex LetterRegex();

    [GeneratedRegex("[0-9]")]
    private static partial Regex DigitRegex();
}

/// <summary>Creates and hashes the tokens used by the auth flow.</summary>
public interface ITokenService
{
    TimeSpan RefreshTokenLifetime { get; }

    AccessToken CreateAccessToken(User user);

    string CreateRefreshToken();

    string HashToken(string token);
}

public sealed record AccessToken(string Token, DateTime ExpiresAtUtc);
