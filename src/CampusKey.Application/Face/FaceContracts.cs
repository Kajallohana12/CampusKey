namespace CampusKey.Application.Face;

/// <summary>
/// Result of running one image through detection, passive liveness and the
/// 512-D embedding model. Raw images never leave this pipeline.
/// </summary>
public sealed record FaceAnalysisResult(
    double DetectionScore,
    double LivenessScore,
    double QualityScore,
    int FaceWidth,
    int FaceHeight,
    float[] Embedding);

/// <summary>
/// Failure raised by the face engine. The service converts these into stable
/// API error codes while still recording a verification attempt.
/// </summary>
public sealed class FaceAnalysisException : Exception
{
    public FaceAnalysisException(
        string code,
        string message,
        double? detectionScore = null,
        double? livenessScore = null,
        double? qualityScore = null)
        : base(message)
    {
        Code = code;
        DetectionScore = detectionScore;
        LivenessScore = livenessScore;
        QualityScore = qualityScore;
    }

    public string Code { get; }

    public double? DetectionScore { get; }

    public double? LivenessScore { get; }

    public double? QualityScore { get; }
}

public interface IFaceEngine
{
    bool IsReady { get; }

    string DetectorModelName { get; }

    string LivenessModelName { get; }

    string EmbeddingModelName { get; }

    string ModelVersion { get; }

    /// <summary>
    /// Detects the largest face in the image, checks passive liveness and
    /// returns an L2-normalised 512-D embedding for the best face.
    /// </summary>
    FaceAnalysisResult Analyze(ReadOnlySpan<byte> imageBytes);
}

/// <summary>
/// Encrypts embeddings at rest. Implemented with ASP.NET Core Data Protection
/// in the infrastructure layer; the application layer only sees opaque text.
/// </summary>
public interface IFaceEmbeddingProtector
{
    string Protect(IReadOnlyList<float> embedding);

    IReadOnlyList<float> Unprotect(string protectedEmbedding);
}
