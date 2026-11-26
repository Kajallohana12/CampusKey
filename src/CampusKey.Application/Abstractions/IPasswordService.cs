using CampusKey.Domain.Entities;

namespace CampusKey.Application.Abstractions;

/// <summary>Password hashing abstraction (ASP.NET Core Identity implementation).</summary>
public interface IPasswordService
{
    string Hash(string password);

    bool Verify(string passwordHash, string password);
}
