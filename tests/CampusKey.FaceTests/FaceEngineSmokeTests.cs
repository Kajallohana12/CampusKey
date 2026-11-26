using CampusKey.Application.Face;
using CampusKey.Face;
using SkiaSharp;
using Xunit.Abstractions;

namespace CampusKey.FaceTests;

/// <summary>
/// Optional integration test. It is a no-op when the models or the sample
/// images are not present so that a clean clone can still run the suite.
/// </summary>
public class FaceEngineSmokeTests
{
    private readonly ITestOutputHelper _output;

    public FaceEngineSmokeTests(ITestOutputHelper output) => _output = output;

    [Fact]
    public void DetectsEmbedsAndSeparatesLiveFacesFromSpoofs()
    {
        var root = FindRepositoryRoot();
        var modelDir = Path.Combine(root, "face-models");
        var sampleDir = Path.GetTempPath();

        var models = new[]
        {
            Path.Combine(modelDir, "ultraface.onnx"),
            Path.Combine(modelDir, "antispoof.onnx"),
            Path.Combine(modelDir, "facenet.onnx"),
        };

        var samples = new[]
        {
            (Name: "face_sample.jpg", Live: true),
            (Name: "face_true1.jpg", Live: true),
            (Name: "face_fake1.jpg", Live: false),
            (Name: "face_fake2.jpg", Live: false),
        };

        if (models.Any(path => !File.Exists(path))
            || samples.Any(sample => !File.Exists(Path.Combine(sampleDir, sample.Name))))
        {
            return;
        }

        var options = new FaceOptions
        {
            DetectionModelPath = models[0],
            LivenessModelPath = models[1],
            EmbeddingModelPath = models[2],
            DetectionConfidence = 0.55,
            LivenessThreshold = 0.9,
            MinQualityScore = 0.1,
        };

        using var engine = new FaceEngine(options);
        Assert.True(engine.IsReady);

        foreach (var (name, live) in samples)
        {
            var result = engine.Analyze(File.ReadAllBytes(Path.Combine(sampleDir, name)));
            _output.WriteLine(
                $"{name}: det={result.DetectionScore:F4} live={result.LivenessScore:F4} "
                + $"quality={result.QualityScore:F4} face={result.FaceWidth}x{result.FaceHeight} "
                + $"dim={result.Embedding.Length}");

            Assert.True(result.DetectionScore >= 0.55);
            Assert.InRange(result.LivenessScore, 0, 1);
            Assert.InRange(result.QualityScore, 0, 1);
            Assert.Equal(512, result.Embedding.Length);
            Assert.InRange(result.Embedding.Sum(v => v * v), 0.99f, 1.01f);

            if (live)
            {
                Assert.True(
                    result.LivenessScore >= 0.8,
                    $"{name} should be classified as a live face but scored {result.LivenessScore:F4}.");
            }
            else
            {
                Assert.True(
                    result.LivenessScore <= 0.2,
                    $"{name} should be classified as a spoof but scored {result.LivenessScore:F4}.");
            }
        }
    }

    /// <summary>
    /// Proves the bundled ONNX models load and run end to end without needing a
    /// sample face: a flat image must be rejected by the detector with the
    /// stable FACE_NOT_DETECTED code, not crash the runtime.
    /// </summary>
    [Fact]
    public void LoadsModelsAndRejectsAnImageWithoutAFace()
    {
        var root = FindRepositoryRoot();
        var modelDir = Path.Combine(root, "face-models");
        var models = new[]
        {
            Path.Combine(modelDir, "ultraface.onnx"),
            Path.Combine(modelDir, "antispoof.onnx"),
            Path.Combine(modelDir, "facenet.onnx"),
        };

        if (models.Any(path => !File.Exists(path)))
        {
            return;
        }

        using var engine = new FaceEngine(new FaceOptions
        {
            DetectionModelPath = models[0],
            LivenessModelPath = models[1],
            EmbeddingModelPath = models[2],
        });

        Assert.True(engine.IsReady);

        using var bitmap = new SKBitmap(320, 240);
        using (var canvas = new SKCanvas(bitmap))
        {
            canvas.Clear(new SKColor(120, 120, 120));
        }

        using var image = SKImage.FromBitmap(bitmap);
        using var data = image.Encode(SKEncodedImageFormat.Jpeg, 90);
        var jpeg = data.ToArray();

        var error = Assert.Throws<FaceAnalysisException>(() => engine.Analyze(jpeg));
        Assert.Equal("FACE_NOT_DETECTED", error.Code);
    }

    private static string FindRepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null)
        {
            if (File.Exists(Path.Combine(directory.FullName, "CampusKey.sln")))
            {
                return directory.FullName;
            }

            directory = directory.Parent;
        }

        return Directory.GetCurrentDirectory();
    }
}
