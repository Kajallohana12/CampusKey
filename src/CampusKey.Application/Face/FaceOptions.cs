namespace CampusKey.Application.Face;

/// <summary>
/// Runtime configuration for the ONNX face pipeline. Paths are resolved
/// relative to the API content root when they are not absolute.
/// </summary>
public sealed class FaceOptions
{
    public const string SectionName = "Face";

    public string DetectionModelPath { get; set; } = "face-models/ultraface.onnx";

    public string LivenessModelPath { get; set; } = "face-models/antispoof.onnx";

    public string EmbeddingModelPath { get; set; } = "face-models/facenet.onnx";

    /// <summary>Maximum accepted cosine distance (1 - similarity) for a match.</summary>
    public double MatchThreshold { get; set; } = 0.45;

    /// <summary>Minimum MiniFASNet live probability (0..1).</summary>
    public double LivenessThreshold { get; set; } = 0.35;

    /// <summary>Minimum UltraFace detection score (0..1).</summary>
    public double DetectionConfidence { get; set; } = 0.50;

    /// <summary>Minimum combined image quality score (0..1).</summary>
    public double MinQualityScore { get; set; } = 0.30;

    /// <summary>Maximum accepted upload size after base64 decoding.</summary>
    public int MaxImageBytes { get; set; } = 6 * 1024 * 1024;

    public int ChallengeLifetimeSeconds { get; set; } = 180;

    public int MaxFailedAttempts { get; set; } = 5;

    public int FailureWindowMinutes { get; set; } = 10;

    public int MaxImageDimension { get; set; } = 4096;
}
