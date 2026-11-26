using System.Security.Cryptography;
using System.Text.Json;
using CampusKey.Application.Face;
using Microsoft.AspNetCore.DataProtection;

namespace CampusKey.Infrastructure.Security;

/// <summary>
/// Protects face embeddings with ASP.NET Core Data Protection. Only the
/// protected payload is persisted; raw embeddings and images never hit disk.
/// </summary>
public sealed class DataProtectionFaceEmbeddingProtector : IFaceEmbeddingProtector
{
    private readonly IDataProtector _protector;

    public DataProtectionFaceEmbeddingProtector(IDataProtectionProvider provider)
    {
        _protector = provider.CreateProtector("CampusKey.FaceEmbedding.v1");
    }

    public string Protect(IReadOnlyList<float> embedding)
    {
        var json = JsonSerializer.SerializeToUtf8Bytes(embedding.ToArray());
        return _protector.Protect(Convert.ToBase64String(json));
    }

    public IReadOnlyList<float> Unprotect(string protectedEmbedding)
    {
        try
        {
            var base64 = _protector.Unprotect(protectedEmbedding);
            var bytes = Convert.FromBase64String(base64);
            return JsonSerializer.Deserialize<float[]>(bytes)
                ?? throw new InvalidOperationException("The protected face embedding was empty.");
        }
        catch (Exception ex) when (ex is FormatException or JsonException or CryptographicException)
        {
            throw new InvalidOperationException(
                "The stored face embedding could not be decrypted. Re-register the face.",
                ex);
        }
    }
}
