namespace CampusKey.Application.Abstractions;

/// <summary>
/// Renders a short opaque payload as a PNG QR code. The returned value is a
/// data URL so both the web and mobile clients can display it without another
/// native dependency.
/// </summary>
public interface IQrCodeGenerator
{
    string GeneratePngDataUrl(string content);
}
