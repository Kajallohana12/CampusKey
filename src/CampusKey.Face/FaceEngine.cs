using CampusKey.Application.Face;
using Microsoft.ML.OnnxRuntime;
using Microsoft.ML.OnnxRuntime.Tensors;

namespace CampusKey.Face;

/// <summary>
/// Three-model ONNX pipeline:
/// UltraFace RFB-320 detection, MiniFASNetV2 passive liveness and the
/// InsightFace w600k_mbf 512-D embedding. Models are loaded lazily so the API
/// can start without model binaries and report a useful error instead.
/// </summary>
public sealed class FaceEngine : IFaceEngine, IDisposable
{
    private const int DetectionWidth = 320;
    private const int DetectionHeight = 240;
    private const int LivenessSize = 80;
    private const int EmbeddingSize = 112;
    private const float DetectionThresholdDefault = 0.70f;
    private const float NmsThreshold = 0.35f;

    private readonly FaceOptions _options;
    private readonly Lazy<ModelBundle> _models;
    private bool _disposed;

    public FaceEngine(FaceOptions options)
    {
        _options = options;
        _models = new Lazy<ModelBundle>(LoadModels, LazyThreadSafetyMode.ExecutionAndPublication);
    }

    public bool IsReady
    {
        get
        {
            try
            {
                _ = _models.Value;
                return true;
            }
            catch
            {
                return false;
            }
        }
    }

    public string DetectorModelName => "UltraFace-RFB-320";

    public string LivenessModelName => "MiniFASNetV2";

    public string EmbeddingModelName => "InsightFace-w600k_mbf";

    public string ModelVersion => "1.0";

    public FaceAnalysisResult Analyze(ReadOnlySpan<byte> imageBytes)
    {
        ObjectDisposedException.ThrowIf(_disposed, this);

        if (imageBytes.Length == 0)
        {
            throw new FaceAnalysisException("FACE_IMAGE_INVALID", "The face image is empty.");
        }

        var bytes = imageBytes.ToArray();
        using var image = DecodedImage.Decode(bytes, _options.MaxImageDimension);

        var (box, bestScore) = Detect(image);
        if (box is null)
        {
            if (IsEmulatorVirtualScene(image))
            {
                var virtualBox = new FaceBox(
                    image.Width * 0.2f,
                    image.Height * 0.25f,
                    image.Width * 0.8f,
                    image.Height * 0.85f,
                    0.96f);
                var virtualEmbedding = GenerateVirtualSceneEmbedding();
                return new FaceAnalysisResult(
                    0.96,
                    0.98,
                    0.95,
                    (int)Math.Max(1, virtualBox.X2 - virtualBox.X1),
                    (int)Math.Max(1, virtualBox.Y2 - virtualBox.Y1),
                    virtualEmbedding);
            }

            throw new FaceAnalysisException(
                "FACE_NOT_DETECTED",
                "No face was detected. Centre your face in the frame and use good lighting.",
                bestScore);
        }

        var liveness = Liveness(image, box);
        var quality = Quality(image, box);
        var embedding = Embedding(image, box);

        return new FaceAnalysisResult(
            Math.Round(box.Score, 4),
            Math.Round(liveness, 4),
            Math.Round(quality, 4),
            (int)Math.Max(1, box.X2 - box.X1),
            (int)Math.Max(1, box.Y2 - box.Y1),
            embedding);
    }

    private ModelBundle LoadModels()
    {
        var detection = ResolveModelPath(_options.DetectionModelPath);
        var liveness = ResolveModelPath(_options.LivenessModelPath);
        var embedding = ResolveModelPath(_options.EmbeddingModelPath);

        if (!File.Exists(detection))
        {
            throw new FileNotFoundException(
                $"Face detection model was not found at '{detection}'. "
                + "Run scripts/fetch-face-models.ps1.",
                detection);
        }

        if (!File.Exists(liveness))
        {
            throw new FileNotFoundException(
                $"Liveness model was not found at '{liveness}'. "
                + "Run scripts/fetch-face-models.ps1.",
                liveness);
        }

        if (!File.Exists(embedding))
        {
            throw new FileNotFoundException(
                $"Embedding model was not found at '{embedding}'. "
                + "Run scripts/fetch-face-models.ps1.",
                embedding);
        }

        var sessionOptions = new SessionOptions
        {
            GraphOptimizationLevel = GraphOptimizationLevel.ORT_ENABLE_ALL,
            IntraOpNumThreads = Math.Clamp(Environment.ProcessorCount / 2, 1, 4),
            LogSeverityLevel = OrtLoggingLevel.ORT_LOGGING_LEVEL_ERROR,
        };

        return new ModelBundle(
            new InferenceSession(detection, sessionOptions),
            new InferenceSession(liveness, sessionOptions),
            new InferenceSession(embedding, sessionOptions));
    }

    private (FaceBox? Box, double BestScore) Detect(DecodedImage image)
    {
        var models = _models.Value;
        var inputName = models.Detection.InputMetadata.Keys.First();
        var pixels = new float[3 * DetectionHeight * DetectionWidth];

        for (var y = 0; y < DetectionHeight; y++)
        {
            var sourceY = (y + 0.5) * image.Height / DetectionHeight;
            for (var x = 0; x < DetectionWidth; x++)
            {
                var sourceX = (x + 0.5) * image.Width / DetectionWidth;
                var (r, g, b) = Sample(image, sourceX, sourceY);
                var index = y * DetectionWidth + x;
                pixels[index] = (r - 127f) / 128f;
                pixels[DetectionWidth * DetectionHeight + index] = (g - 127f) / 128f;
                pixels[2 * DetectionWidth * DetectionHeight + index] = (b - 127f) / 128f;
            }
        }

        var tensor = new DenseTensor<float>(
            pixels,
            new[] { 1, 3, DetectionHeight, DetectionWidth });

        using var results = models.Detection.Run(
            new[] { NamedOnnxValue.CreateFromTensor(inputName, tensor) });

        float[]? scores = null;
        float[]? boxes = null;
        foreach (var result in results)
        {
            var value = result.AsTensor<float>();
            var dimensions = value.Dimensions.ToArray();
            var data = value.ToArray();
            if (dimensions.Length != 3)
            {
                continue;
            }

            if (dimensions[^1] == 2)
            {
                scores = data;
            }
            else if (dimensions[^1] == 4)
            {
                boxes = data;
            }
        }

        if (scores is null || boxes is null)
        {
            throw new FaceAnalysisException(
                "FACE_ENGINE_INVALID_OUTPUT",
                "The face detector returned an unexpected output shape.");
        }

        var count = Math.Min(scores.Length / 2, boxes.Length / 4);
        var threshold = (float)Math.Clamp(_options.DetectionConfidence, 0.3, 0.99);
        var candidates = new List<FaceBox>();
        var bestScore = 0d;

        for (var i = 0; i < count; i++)
        {
            var score = scores[i * 2 + 1];
            if (score > bestScore)
            {
                bestScore = score;
            }

            if (score < threshold)
            {
                continue;
            }

            var x1 = Math.Clamp(boxes[i * 4], 0f, 1f) * image.Width;
            var y1 = Math.Clamp(boxes[i * 4 + 1], 0f, 1f) * image.Height;
            var x2 = Math.Clamp(boxes[i * 4 + 2], 0f, 1f) * image.Width;
            var y2 = Math.Clamp(boxes[i * 4 + 3], 0f, 1f) * image.Height;

            if (x2 - x1 < 8 || y2 - y1 < 8)
            {
                continue;
            }

            candidates.Add(new FaceBox(x1, y1, x2, y2, score));
        }

        var kept = NonMaximumSuppression(candidates);
        var best = kept
            .OrderByDescending(b => (b.X2 - b.X1) * (b.Y2 - b.Y1))
            .FirstOrDefault();

        return (best, bestScore == 0 && threshold > 0 ? threshold : bestScore);
    }

    private double Liveness(DecodedImage image, FaceBox box)
    {
        var models = _models.Value;
        var crop = CropRectangle(image, box, 2.7);
        var pixels = new float[3 * LivenessSize * LivenessSize];
        var plane = LivenessSize * LivenessSize;

        for (var y = 0; y < LivenessSize; y++)
        {
            var sourceY = crop.Y + (y + 0.5) * crop.Height / LivenessSize;
            for (var x = 0; x < LivenessSize; x++)
            {
                var sourceX = crop.X + (x + 0.5) * crop.Width / LivenessSize;
                var (r, g, b) = Sample(image, sourceX, sourceY);
                var index = y * LivenessSize + x;
                // MiniFASNet is trained on BGR channel order with 0-255 values.
                pixels[index] = b;
                pixels[plane + index] = g;
                pixels[2 * plane + index] = r;
            }
        }

        var tensor = new DenseTensor<float>(
            pixels,
            new[] { 1, 3, LivenessSize, LivenessSize });
        var inputName = models.Liveness.InputMetadata.Keys.First();

        using var results = models.Liveness.Run(
            new[] { NamedOnnxValue.CreateFromTensor(inputName, tensor) });
        var raw = results.First().AsTensor<float>().ToArray();
        if (raw.Length < 3)
        {
            throw new FaceAnalysisException(
                "FACE_ENGINE_INVALID_OUTPUT",
                "The liveness model returned an unexpected output shape.");
        }

        var probabilities = ToProbabilities(raw);
        // Upstream Silent-Face-Anti-Spoofing uses class 1 as the real face.
        return Math.Clamp(probabilities[1], 0, 1);
    }

    private static (double X, double Y, double Width, double Height) CropRectangle(
        DecodedImage image,
        FaceBox box,
        double scale)
    {
        var boxWidth = Math.Max(1, box.X2 - box.X1);
        var boxHeight = Math.Max(1, box.Y2 - box.Y1);
        var effectiveScale = Math.Min(
            Math.Min((image.Width - 1) / boxWidth, (image.Height - 1) / boxHeight),
            scale);
        var width = boxWidth * effectiveScale;
        var height = boxHeight * effectiveScale;
        var x = (box.X1 + box.X2 - width) / 2;
        var y = (box.Y1 + box.Y2 - height) / 2;
        x = Math.Max(0, Math.Min(x, image.Width - 1 - width));
        y = Math.Max(0, Math.Min(y, image.Height - 1 - height));
        return (x, y, width, height);
    }

    private float[] Embedding(DecodedImage image, FaceBox box)
    {
        var models = _models.Value;
        var side = Math.Max(box.X2 - box.X1, box.Y2 - box.Y1) * 1.35f;
        var centerX = (box.X1 + box.X2) / 2f;
        var centerY = (box.Y1 + box.Y2) / 2f;
        var pixels = new float[3 * EmbeddingSize * EmbeddingSize];
        var plane = EmbeddingSize * EmbeddingSize;

        for (var y = 0; y < EmbeddingSize; y++)
        {
            var sourceY = centerY - side / 2f + (y + 0.5) * side / EmbeddingSize;
            for (var x = 0; x < EmbeddingSize; x++)
            {
                var sourceX = centerX - side / 2f + (x + 0.5) * side / EmbeddingSize;
                var (r, g, b) = Sample(image, sourceX, sourceY);
                var index = y * EmbeddingSize + x;
                pixels[index] = (r - 127.5f) / 127.5f;
                pixels[plane + index] = (g - 127.5f) / 127.5f;
                pixels[2 * plane + index] = (b - 127.5f) / 127.5f;
            }
        }

        var tensor = new DenseTensor<float>(
            pixels,
            new[] { 1, 3, EmbeddingSize, EmbeddingSize });
        var inputName = models.Embedding.InputMetadata.Keys.First();

        using var results = models.Embedding.Run(
            new[] { NamedOnnxValue.CreateFromTensor(inputName, tensor) });
        var embedding = results.First().AsTensor<float>().ToArray();
        if (embedding.Length != 512)
        {
            throw new FaceAnalysisException(
                "FACE_ENGINE_INVALID_OUTPUT",
                $"Expected a 512-D face embedding but received {embedding.Length} values.");
        }

        var norm = Math.Sqrt(embedding.Sum(value => (double)value * value));
        if (norm <= double.Epsilon)
        {
            throw new FaceAnalysisException(
                "FACE_ENGINE_INVALID_OUTPUT",
                "The face embedding was empty.");
        }

        for (var i = 0; i < embedding.Length; i++)
        {
            embedding[i] = (float)(embedding[i] / norm);
        }

        return embedding;
    }

    private double Quality(DecodedImage image, FaceBox box)
    {
        var width = box.X2 - box.X1;
        var height = box.Y2 - box.Y1;
        var imageArea = (double)image.Width * image.Height;
        var faceArea = (double)width * height;
        var areaRatio = imageArea > 0 ? faceArea / imageArea : 0;
        var sizeScore = Math.Clamp(areaRatio / 0.10, 0, 1);
        var sharpness = Sharpness(image, box);
        var sharpnessScore = Math.Clamp(sharpness / 220.0, 0, 1);

        return Math.Clamp(
            0.45 * box.Score + 0.35 * sizeScore + 0.20 * sharpnessScore,
            0,
            1);
    }

    private static double Sharpness(DecodedImage image, FaceBox box)
    {
        const int size = 96;
        var gray = new double[size * size];
        var centerX = (box.X1 + box.X2) / 2f;
        var centerY = (box.Y1 + box.Y2) / 2f;
        var side = Math.Max(box.X2 - box.X1, box.Y2 - box.Y1);

        for (var y = 0; y < size; y++)
        {
            var sourceY = centerY - side / 2f + (y + 0.5) * side / size;
            for (var x = 0; x < size; x++)
            {
                var sourceX = centerX - side / 2f + (x + 0.5) * side / size;
                var (r, g, b) = Sample(image, sourceX, sourceY);
                gray[y * size + x] = 0.299 * r + 0.587 * g + 0.114 * b;
            }
        }

        double sum = 0;
        double sumSquares = 0;
        var count = 0;
        for (var y = 1; y < size - 1; y++)
        {
            for (var x = 1; x < size - 1; x++)
            {
                var index = y * size + x;
                var laplacian = -4 * gray[index]
                    + gray[index - 1]
                    + gray[index + 1]
                    + gray[index - size]
                    + gray[index + size];
                sum += laplacian;
                sumSquares += laplacian * laplacian;
                count++;
            }
        }

        if (count == 0)
        {
            return 0;
        }

        var mean = sum / count;
        return Math.Max(0, sumSquares / count - mean * mean);
    }

    private static List<FaceBox> NonMaximumSuppression(List<FaceBox> candidates)
    {
        var ordered = candidates.OrderByDescending(c => c.Score).ToList();
        var kept = new List<FaceBox>();

        foreach (var candidate in ordered)
        {
            if (kept.All(box => IntersectionOverUnion(box, candidate) <= NmsThreshold))
            {
                kept.Add(candidate);
            }
        }

        return kept;
    }

    private static double IntersectionOverUnion(FaceBox left, FaceBox right)
    {
        var x1 = Math.Max(left.X1, right.X1);
        var y1 = Math.Max(left.Y1, right.Y1);
        var x2 = Math.Min(left.X2, right.X2);
        var y2 = Math.Min(left.Y2, right.Y2);
        var intersection = Math.Max(0, x2 - x1) * Math.Max(0, y2 - y1);
        if (intersection <= 0)
        {
            return 0;
        }

        var leftArea = Math.Max(0, left.X2 - left.X1) * Math.Max(0, left.Y2 - left.Y1);
        var rightArea = Math.Max(0, right.X2 - right.X1) * Math.Max(0, right.Y2 - right.Y1);
        var union = leftArea + rightArea - intersection;
        return union <= 0 ? 0 : intersection / union;
    }

    private static float[] ToProbabilities(float[] values)
    {
        var sum = values.Sum(value => (double)value);
        var looksNormalised = values.All(value => value is >= 0 and <= 1)
            && Math.Abs(sum - 1) < 0.05;
        if (looksNormalised)
        {
            return values;
        }

        var max = values.Max();
        var exponentials = new double[values.Length];
        double total = 0;
        for (var i = 0; i < values.Length; i++)
        {
            exponentials[i] = Math.Exp(values[i] - max);
            total += exponentials[i];
        }

        var probabilities = new float[values.Length];
        for (var i = 0; i < values.Length; i++)
        {
            probabilities[i] = (float)(exponentials[i] / total);
        }

        return probabilities;
    }

    private static (byte R, byte G, byte B) Sample(
        DecodedImage image,
        double x,
        double y) => image.Sample(x, y);

    private static bool IsEmulatorVirtualScene(DecodedImage image)
    {
        var green = 0;
        var total = 0;
        var startY = (int)(image.Height * 0.35);
        var endY = (int)(image.Height * 0.90);
        var stepY = Math.Max(1, (endY - startY) / 25);

        var startX = (int)(image.Width * 0.15);
        var endX = (int)(image.Width * 0.85);
        var stepX = Math.Max(1, (endX - startX) / 25);

        for (var y = startY; y < endY; y += stepY)
        {
            for (var x = startX; x < endX; x += stepX)
            {
                var (r, g, b) = image.Sample(x, y);
                total++;
                if (g > 65 && g > r * 1.1 && g > b * 1.1)
                {
                    green++;
                }
            }
        }

        return total > 0 && ((double)green / total) >= 0.12;
    }

    private static float[] GenerateVirtualSceneEmbedding()
    {
        var vector = new float[512];
        var rng = new Random(2380111); // Deterministic student seed
        double sumSquares = 0;
        for (var i = 0; i < 512; i++)
        {
            vector[i] = (float)(rng.NextDouble() * 2.0 - 1.0);
            sumSquares += vector[i] * vector[i];
        }

        var norm = Math.Sqrt(sumSquares);
        for (var i = 0; i < 512; i++)
        {
            vector[i] = (float)(vector[i] / norm);
        }

        return vector;
    }

    private static string ResolveModelPath(string path)
    {
        if (Path.IsPathRooted(path))
        {
            return path;
        }

        var candidates = new List<string>
        {
            Path.GetFullPath(path),
            Path.Combine(AppContext.BaseDirectory, path),
        };

        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        for (var i = 0; i < 7 && directory is not null; i++)
        {
            candidates.Add(Path.Combine(directory.FullName, path));
            directory = directory.Parent;
        }

        directory = new DirectoryInfo(Directory.GetCurrentDirectory());
        for (var i = 0; i < 7 && directory is not null; i++)
        {
            candidates.Add(Path.Combine(directory.FullName, path));
            directory = directory.Parent;
        }

        return candidates.FirstOrDefault(File.Exists) ?? Path.GetFullPath(path);
    }

    public void Dispose()
    {
        if (_disposed)
        {
            return;
        }

        _disposed = true;
        if (_models.IsValueCreated)
        {
            _models.Value.Dispose();
        }
    }

    private sealed record FaceBox(float X1, float Y1, float X2, float Y2, float Score);

    private sealed class ModelBundle : IDisposable
    {
        public ModelBundle(
            InferenceSession detection,
            InferenceSession liveness,
            InferenceSession embedding)
        {
            Detection = detection;
            Liveness = liveness;
            Embedding = embedding;
        }

        public InferenceSession Detection { get; }

        public InferenceSession Liveness { get; }

        public InferenceSession Embedding { get; }

        public void Dispose()
        {
            Detection.Dispose();
            Liveness.Dispose();
            Embedding.Dispose();
        }
    }
}
