using CampusKey.Application.Abstractions;
using QRCoder;

namespace CampusKey.Infrastructure.Qr;

/// <summary>Server-side QR rendering using the managed QRCoder PNG encoder.</summary>
public sealed class QrCodeGenerator : IQrCodeGenerator
{
    public string GeneratePngDataUrl(string content)
    {
        if (string.IsNullOrWhiteSpace(content))
        {
            throw new ArgumentException("QR content cannot be empty.", nameof(content));
        }

        using var generator = new QRCodeGenerator();
        using var data = generator.CreateQrCode(content, QRCodeGenerator.ECCLevel.Q);
        // 16 px per module keeps the QR crisp when the mobile card shows it
        // full-screen for a webcam scan.
        var png = new PngByteQRCode(data).GetGraphic(16);
        return $"data:image/png;base64,{Convert.ToBase64String(png)}";
    }
}
