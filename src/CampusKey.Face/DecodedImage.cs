using CampusKey.Application.Face;
using SkiaSharp;

namespace CampusKey.Face;

/// <summary>
/// Decodes an uploaded image with SkiaSharp, applies EXIF orientation and
/// exposes bilinear sampling. Invalid or oversized images fail with stable
/// face-analysis codes that the API maps to 422 responses.
/// </summary>
internal sealed class DecodedImage : IDisposable
{
    private readonly SKBitmap _bitmap;

    private DecodedImage(SKBitmap bitmap)
    {
        _bitmap = bitmap;
    }

    public int Width => _bitmap.Width;

    public int Height => _bitmap.Height;

    public static DecodedImage Decode(byte[] bytes, int maxDimension)
    {
        using var data = SKData.CreateCopy(bytes);
        using var codec = SKCodec.Create(data);
        if (codec is null)
        {
            throw new FaceAnalysisException(
                "FACE_IMAGE_INVALID",
                "The uploaded file is not a supported JPEG, PNG or WebP image.");
        }

        var sourceInfo = codec.Info;
        if (sourceInfo.Width <= 0 || sourceInfo.Height <= 0)
        {
            throw new FaceAnalysisException("FACE_IMAGE_INVALID", "The face image has no pixels.");
        }

        var limit = Math.Max(maxDimension, 512);
        if (sourceInfo.Width > limit || sourceInfo.Height > limit)
        {
            throw new FaceAnalysisException(
                "FACE_IMAGE_TOO_LARGE",
                $"The face image must be at most {limit} pixels on each side.");
        }

        var decodeInfo = new SKImageInfo(
            sourceInfo.Width,
            sourceInfo.Height,
            SKColorType.Rgba8888,
            SKAlphaType.Unpremul);
        using var decoded = new SKBitmap(decodeInfo);
        var result = codec.GetPixels(decodeInfo, decoded.GetPixels());
        if (result is not (SKCodecResult.Success or SKCodecResult.IncompleteInput))
        {
            throw new FaceAnalysisException(
                "FACE_IMAGE_INVALID",
                "The uploaded image could not be decoded.");
        }

        var bitmap = ApplyOrientation(decoded, codec.EncodedOrigin);
        return new DecodedImage(bitmap);
    }

    public (byte R, byte G, byte B) Pixel(int x, int y)
    {
        var color = _bitmap.GetPixel(x, y);
        return (color.Red, color.Green, color.Blue);
    }

    public (byte R, byte G, byte B) Sample(double x, double y)
    {
        if (x < 0 || y < 0 || x > Width - 1 || y > Height - 1)
        {
            return (0, 0, 0);
        }

        var x0 = (int)Math.Floor(x);
        var y0 = (int)Math.Floor(y);
        var x1 = Math.Min(x0 + 1, Width - 1);
        var y1 = Math.Min(y0 + 1, Height - 1);
        var fx = x - x0;
        var fy = y - y0;

        var p00 = _bitmap.GetPixel(x0, y0);
        var p10 = _bitmap.GetPixel(x1, y0);
        var p01 = _bitmap.GetPixel(x0, y1);
        var p11 = _bitmap.GetPixel(x1, y1);

        var r = p00.Red * (1 - fx) * (1 - fy)
            + p10.Red * fx * (1 - fy)
            + p01.Red * (1 - fx) * fy
            + p11.Red * fx * fy;
        var g = p00.Green * (1 - fx) * (1 - fy)
            + p10.Green * fx * (1 - fy)
            + p01.Green * (1 - fx) * fy
            + p11.Green * fx * fy;
        var b = p00.Blue * (1 - fx) * (1 - fy)
            + p10.Blue * fx * (1 - fy)
            + p01.Blue * (1 - fx) * fy
            + p11.Blue * fx * fy;

        return (
            (byte)Math.Clamp(r, 0, 255),
            (byte)Math.Clamp(g, 0, 255),
            (byte)Math.Clamp(b, 0, 255));
    }

    private static SKBitmap ApplyOrientation(SKBitmap source, SKEncodedOrigin origin)
    {
        if (origin is SKEncodedOrigin.TopLeft or SKEncodedOrigin.Default)
        {
            return source.Copy();
        }

        var swap = origin is SKEncodedOrigin.LeftTop
            or SKEncodedOrigin.RightTop
            or SKEncodedOrigin.RightBottom
            or SKEncodedOrigin.LeftBottom;
        var width = swap ? source.Height : source.Width;
        var height = swap ? source.Width : source.Height;

        var oriented = new SKBitmap(
            new SKImageInfo(width, height, SKColorType.Rgba8888, SKAlphaType.Unpremul));
        using var canvas = new SKCanvas(oriented);
        canvas.Clear(SKColors.Black);

        switch (origin)
        {
            case SKEncodedOrigin.TopRight:
                canvas.Scale(-1, 1);
                canvas.Translate(-source.Width, 0);
                break;
            case SKEncodedOrigin.BottomRight:
                canvas.Translate(source.Width, source.Height);
                canvas.RotateDegrees(180);
                break;
            case SKEncodedOrigin.BottomLeft:
                canvas.Translate(0, source.Height);
                canvas.Scale(1, -1);
                break;
            case SKEncodedOrigin.LeftTop:
                canvas.RotateDegrees(90);
                canvas.Scale(1, -1);
                break;
            case SKEncodedOrigin.RightTop:
                canvas.Translate(source.Height, 0);
                canvas.RotateDegrees(90);
                break;
            case SKEncodedOrigin.RightBottom:
                canvas.Translate(source.Height, source.Width);
                canvas.RotateDegrees(-90);
                canvas.Scale(1, -1);
                break;
            case SKEncodedOrigin.LeftBottom:
                canvas.Translate(0, source.Width);
                canvas.RotateDegrees(-90);
                break;
        }

        canvas.DrawBitmap(source, 0, 0);
        return oriented;
    }

    public void Dispose() => _bitmap.Dispose();
}
