using CampusKey.Application.Abstractions;
using CampusKey.Domain.Entities;
using Microsoft.AspNetCore.Identity;

namespace CampusKey.Infrastructure.Security;

/// <summary>ASP.NET Core Identity password hashing (PBKDF2, iteration-managed).</summary>
public class PasswordService : IPasswordService
{
    private readonly PasswordHasher<User> _hasher = new();

    public string Hash(string password) => _hasher.HashPassword(Placeholder, password);

    public bool Verify(string passwordHash, string password) =>
        _hasher.VerifyHashedPassword(Placeholder, passwordHash, password) != PasswordVerificationResult.Failed;

    // The default hasher ignores the user instance; it exists for custom implementations.
    private static readonly User Placeholder = new();
}
