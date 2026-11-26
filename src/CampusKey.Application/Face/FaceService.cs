using System.Security.Cryptography;
using CampusKey.Application.Abstractions;
using CampusKey.Application.Common;
using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Face;

public interface IFaceService
{
    Task<FaceStatusResponse> GetStatusAsync(Guid userId, CancellationToken ct = default);

    Task<FaceChallengeResponse> IssueChallengeAsync(Guid userId, CancellationToken ct = default);

    Task<FaceRegisterResult> RegisterAsync(
        Guid userId,
        RegisterFaceRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default);

    Task<FaceVerifyResult> VerifyAsync(
        Guid userId,
        VerifyFaceRequest request,
        string? ipAddress,
        string? deviceInfo,
        CancellationToken ct = default);

    Task<IReadOnlyList<FaceAttemptDto>> GetRecentAttemptsAsync(
        Guid userId,
        CancellationToken ct = default);
}

/// <summary>
/// Face enrolment and 1:1 verification for students. Images are analysed in
/// memory; only a protected 512-D embedding is stored. Every verification is
/// audit-logged, and repeated failures temporarily lock verification.
/// </summary>
public sealed class FaceService : IFaceService
{
    private const string ConsentVersion = "1.0";
    private const string ChallengeType = "PassiveLiveness";

    private readonly IFaceRepository _face;
    private readonly IUserRepository _users;
    private readonly IAuditLogRepository _audit;
    private readonly INotificationRepository _notifications;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IFaceEngine _engine;
    private readonly IFaceEmbeddingProtector _protector;
    private readonly FaceOptions _options;
    private readonly TimeProvider _clock;

    public FaceService(
        IFaceRepository face,
        IUserRepository users,
        IAuditLogRepository audit,
        INotificationRepository notifications,
        IUnitOfWork unitOfWork,
        IFaceEngine engine,
        IFaceEmbeddingProtector protector,
        FaceOptions options,
        TimeProvider clock)
    {
        _face = face;
        _users = users;
        _audit = audit;
        _notifications = notifications;
        _unitOfWork = unitOfWork;
        _engine = engine;
        _protector = protector;
        _options = options;
        _clock = clock;
    }

    public async Task<FaceStatusResponse> GetStatusAsync(
        Guid userId,
        CancellationToken ct = default)
    {
        await LoadStudentAsync(userId, ct);
        var now = _clock.GetUtcNow().UtcDateTime;
        var embedding = await _face.GetActiveEmbeddingAsync(userId, ct);
        var lastAttempt = await _face.GetLastAttemptAsync(userId, ct);
        var failedLast24h = await _face.CountFailedAttemptsAsync(
            userId, now.AddHours(-24), ct);
        var failedInWindow = await _face.CountFailedAttemptsAsync(
            userId, now.AddMinutes(-_options.FailureWindowMinutes), ct);

        return new FaceStatusResponse(
            embedding is not null,
            _engine.IsReady,
            embedding?.ModelName,
            embedding?.ModelVersion,
            embedding?.RegisteredAtUtc,
            embedding?.LivenessScore,
            embedding?.QualityScore,
            failedLast24h,
            failedInWindow >= _options.MaxFailedAttempts,
            lastAttempt?.CreatedAtUtc,
            lastAttempt?.Success,
            lastAttempt?.FailureReason);
    }

    public async Task<FaceChallengeResponse> IssueChallengeAsync(
        Guid userId,
        CancellationToken ct = default)
    {
        await LoadStudentAsync(userId, ct);
        var now = _clock.GetUtcNow().UtcDateTime;
        var challenge = new FaceLivenessChallenge
        {
            UserId = userId,
            Nonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant(),
            ChallengeType = ChallengeType,
            IssuedAtUtc = now,
            ExpiresAtUtc = now.AddSeconds(_options.ChallengeLifetimeSeconds),
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _face.AddChallengeAsync(challenge, ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return new FaceChallengeResponse(
            challenge.Nonce,
            challenge.ChallengeType,
            challenge.IssuedAtUtc,
            challenge.ExpiresAtUtc);
    }

    public Task<FaceRegisterResult> RegisterAsync(
        Guid userId,
        RegisterFaceRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct = default) =>
        // Deactivating the old embedding and storing the replacement must be
        // atomic, otherwise a failure in between leaves the student unenrolled.
        _unitOfWork.ExecuteInTransactionAsync(
            token => RegisterCoreAsync(userId, request, ipAddress, userAgent, token),
            ct: ct);

    private async Task<FaceRegisterResult> RegisterCoreAsync(
        Guid userId,
        RegisterFaceRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken ct)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        var student = await LoadStudentAsync(userId, ct);

        if (!request.Consent)
        {
            throw AppException.Validation(
                "FACE_CONSENT_REQUIRED",
                "Explicit consent is required before a face embedding can be stored.");
        }

        await ConsumeChallengeAsync(userId, request.ChallengeNonce, now, ct);
        var bytes = DecodeImage(request.ImageBase64);
        FaceAnalysisResult result;

        try
        {
            result = _engine.Analyze(bytes);
        }
        catch (FaceAnalysisException ex)
        {
            throw ToAppException(ex);
        }

        EnsureLivenessAndQuality(result);

        // Deactivating the old embedding and storing the replacement must be
        // atomic, otherwise a failure in between leaves the student unenrolled.
        var previous = await _face.GetActiveEmbeddingAsync(userId, ct);
        if (previous is not null)
        {
            previous.IsActive = false;
            previous.UpdatedAtUtc = now;
            _face.UpdateEmbedding(previous);
            // Flush the filtered unique index before inserting the replacement.
            await _unitOfWork.SaveChangesAsync(ct);
        }

        var embedding = new FaceEmbedding
        {
            UserId = userId,
            EmbeddingProtected = _protector.Protect(result.Embedding),
            ModelName = _engine.EmbeddingModelName,
            ModelVersion = _engine.ModelVersion,
            LivenessScore = result.LivenessScore,
            QualityScore = result.QualityScore,
            ConsentAtUtc = now,
            ConsentVersion = ConsentVersion,
            IsActive = true,
            RegisteredAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await _face.AddEmbeddingAsync(embedding, ct);
        await _notifications.AddAsync(new Notification
        {
            UserId = userId,
            Title = "Face enrolled",
            Body = "Your CampusKey face profile is active. You can now verify your identity "
                + "for the digital card and campus services.",
            Type = NotificationType.Approval,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);
        await _audit.AddAsync(Audit(
            student.Id,
            "face.registered",
            embedding.Id,
            ipAddress,
            userAgent,
            now), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return new FaceRegisterResult(
            embedding.Id,
            embedding.ModelName,
            embedding.ModelVersion,
            result.DetectionScore,
            result.LivenessScore,
            result.QualityScore,
            embedding.RegisteredAtUtc);
    }

    public async Task<FaceVerifyResult> VerifyAsync(
        Guid userId,
        VerifyFaceRequest request,
        string? ipAddress,
        string? deviceInfo,
        CancellationToken ct = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        await LoadStudentAsync(userId, ct);

        var embedding = await _face.GetActiveEmbeddingAsync(userId, ct)
            ?? throw AppException.Conflict(
                "FACE_NOT_REGISTERED",
                "Register your face before using face verification.");

        var failedInWindow = await _face.CountFailedAttemptsAsync(
            userId, now.AddMinutes(-_options.FailureWindowMinutes), ct);
        if (failedInWindow >= _options.MaxFailedAttempts)
        {
            throw new AppException(
                "FACE_VERIFICATION_LOCKED",
                $"Too many failed face checks. Try again in {_options.FailureWindowMinutes} minutes.",
                429);
        }

        var purpose = ParsePurpose(request.Purpose);
        await ConsumeChallengeAsync(userId, request.ChallengeNonce, now, ct);
        var bytes = DecodeImage(request.ImageBase64);

        FaceAnalysisResult result;
        try
        {
            result = _engine.Analyze(bytes);
        }
        catch (FaceAnalysisException ex)
        {
            await RecordAttemptAsync(
                userId,
                purpose,
                false,
                null,
                ex.LivenessScore,
                ex.Code,
                ipAddress,
                deviceInfo,
                now,
                ct);
            throw ToAppException(ex);
        }

        var reference = _protector.Unprotect(embedding.EmbeddingProtected);
        if (reference.Count != result.Embedding.Length)
        {
            throw new AppException(
                "FACE_MODEL_MISMATCH",
                "The stored face embedding cannot be compared with this model. Re-register your face.",
                409);
        }

        var similarity = CosineSimilarity(reference, result.Embedding);
        var distance = 1 - similarity;
        string? failure = null;

        if (result.LivenessScore < _options.LivenessThreshold)
        {
            failure = "LIVENESS_FAILED";
        }
        else if (result.QualityScore < _options.MinQualityScore)
        {
            failure = "LOW_QUALITY";
        }
        else if (distance > _options.MatchThreshold)
        {
            failure = "FACE_MISMATCH";
        }

        var success = failure is null;
        await RecordAttemptAsync(
            userId,
            purpose,
            success,
            distance,
            result.LivenessScore,
            failure,
            ipAddress,
            deviceInfo,
            now,
            ct);

        return new FaceVerifyResult(
            success,
            Math.Round(similarity, 4),
            Math.Round(distance, 4),
            Math.Round(result.DetectionScore, 4),
            Math.Round(result.LivenessScore, 4),
            Math.Round(result.QualityScore, 4),
            failure,
            purpose.ToString(),
            now);
    }

    public async Task<IReadOnlyList<FaceAttemptDto>> GetRecentAttemptsAsync(
        Guid userId,
        CancellationToken ct = default)
    {
        await LoadStudentAsync(userId, ct);
        var attempts = await _face.GetRecentAttemptsAsync(userId, 10, ct);
        return attempts
            .Select(a => new FaceAttemptDto(
                a.Id,
                a.Purpose.ToString(),
                a.Success,
                a.CosineDistance,
                a.LivenessScore,
                a.FailureReason,
                a.CreatedAtUtc))
            .ToList();
    }

    private async Task RecordAttemptAsync(
        Guid userId,
        FaceVerificationPurpose purpose,
        bool success,
        double? distance,
        double? liveness,
        string? failureReason,
        string? ipAddress,
        string? deviceInfo,
        DateTime now,
        CancellationToken ct)
    {
        await _face.AddAttemptAsync(new FaceVerificationAttempt
        {
            UserId = userId,
            Purpose = purpose,
            Success = success,
            CosineDistance = distance,
            LivenessScore = liveness,
            FailureReason = failureReason,
            IpAddress = ipAddress,
            DeviceInfo = deviceInfo,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        }, ct);

        await _audit.AddAsync(Audit(
            userId,
            success ? "face.verification.succeeded" : "face.verification.failed",
            userId,
            ipAddress,
            Truncate(deviceInfo, 256),
            now), ct);

        await _unitOfWork.SaveChangesAsync(ct);
    }

    private async Task ConsumeChallengeAsync(
        Guid userId,
        string? nonce,
        DateTime now,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(nonce))
        {
            throw AppException.Validation(
                "FACE_CHALLENGE_REQUIRED",
                "Request a fresh face challenge before capturing the image.");
        }

        var challenge = await _face.GetChallengeByNonceAsync(nonce.Trim(), ct);
        if (challenge is null || challenge.UserId != userId)
        {
            throw AppException.Validation(
                "FACE_CHALLENGE_INVALID",
                "This face challenge is not valid for your account.");
        }

        if (challenge.IsUsed)
        {
            throw AppException.Conflict(
                "FACE_CHALLENGE_USED",
                "This face challenge has already been used. Request a new one.");
        }

        if (challenge.ExpiresAtUtc <= now)
        {
            throw AppException.Conflict(
                "FACE_CHALLENGE_EXPIRED",
                "This face challenge has expired. Request a new one.");
        }

        // Consume immediately so a failed attempt cannot replay the nonce.
        challenge.IsUsed = true;
        challenge.CompletedAtUtc = now;
        challenge.UpdatedAtUtc = now;
        _face.UpdateChallenge(challenge);
        await _unitOfWork.SaveChangesAsync(ct);
    }

    private void EnsureLivenessAndQuality(FaceAnalysisResult result)
    {
        if (result.LivenessScore < _options.LivenessThreshold)
        {
            throw new AppException(
                "FACE_LIVENESS_FAILED",
                "The liveness check did not pass. Use a live camera image in good light and try again.",
                422,
                new
                {
                    livenessScore = Math.Round(result.LivenessScore, 4),
                    threshold = _options.LivenessThreshold,
                });
        }

        if (result.QualityScore < _options.MinQualityScore)
        {
            throw new AppException(
                "FACE_QUALITY_LOW",
                "The face image is too small or blurry. Move closer to the camera and retry.",
                422,
                new
                {
                    qualityScore = Math.Round(result.QualityScore, 4),
                    threshold = _options.MinQualityScore,
                });
        }
    }

    private byte[] DecodeImage(string? base64)
    {
        if (string.IsNullOrWhiteSpace(base64))
        {
            throw AppException.Validation("FACE_IMAGE_REQUIRED", "Provide a captured face image.");
        }

        var payload = base64.Trim();
        var comma = payload.IndexOf(',');
        if (payload.StartsWith("data:", StringComparison.OrdinalIgnoreCase) && comma > 0)
        {
            payload = payload[(comma + 1)..];
        }

        byte[] bytes;
        try
        {
            bytes = Convert.FromBase64String(payload);
        }
        catch (FormatException)
        {
            throw AppException.Validation(
                "FACE_IMAGE_INVALID",
                "The face image is not valid base64 data.");
        }

        if (bytes.Length == 0)
        {
            throw AppException.Validation("FACE_IMAGE_INVALID", "The face image is empty.");
        }

        if (bytes.Length > _options.MaxImageBytes)
        {
            throw new AppException(
                "FACE_IMAGE_TOO_LARGE",
                $"The face image exceeds the {_options.MaxImageBytes / (1024 * 1024)} MB limit.",
                413);
        }

        return bytes;
    }

    private async Task<User> LoadStudentAsync(Guid userId, CancellationToken ct)
    {
        var user = await _users.GetByIdAsync(userId, ct)
            ?? throw AppException.NotFound("Student");

        if (user.Role != Role.Student)
        {
            throw AppException.Forbidden("Face enrolment is available to student accounts.");
        }

        if (!user.IsActive)
        {
            throw AppException.Forbidden("Your account is not active.");
        }

        return user;
    }

    private static FaceVerificationPurpose ParsePurpose(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return FaceVerificationPurpose.CardOpen;
        }

        if (!Enum.TryParse<FaceVerificationPurpose>(value, ignoreCase: true, out var purpose) ||
            !Enum.IsDefined(purpose))
        {
            throw AppException.Validation(
                "INVALID_FACE_PURPOSE",
                "Purpose must be CardOpen, AdmitCardOpen, FaceReregistration or AdminOverride.");
        }

        return purpose;
    }

    private static double CosineSimilarity(
        IReadOnlyList<float> left,
        IReadOnlyList<float> right)
    {
        double dot = 0;
        double leftNorm = 0;
        double rightNorm = 0;

        for (var i = 0; i < left.Count; i++)
        {
            dot += left[i] * right[i];
            leftNorm += left[i] * left[i];
            rightNorm += right[i] * right[i];
        }

        if (leftNorm <= double.Epsilon || rightNorm <= double.Epsilon)
        {
            return 0;
        }

        return Math.Clamp(dot / (Math.Sqrt(leftNorm) * Math.Sqrt(rightNorm)), -1, 1);
    }

    private static AppException ToAppException(FaceAnalysisException ex) =>
        new(
            ex.Code,
            ex.Message,
            422,
            new
            {
                detectionScore = ex.DetectionScore is null ? (double?)null : Math.Round(ex.DetectionScore.Value, 4),
                livenessScore = ex.LivenessScore is null ? (double?)null : Math.Round(ex.LivenessScore.Value, 4),
                qualityScore = ex.QualityScore is null ? (double?)null : Math.Round(ex.QualityScore.Value, 4),
            });

    private static string? Truncate(string? value, int maxLength) =>
        value is null || value.Length <= maxLength ? value : value[..maxLength];

    private static AuditLog Audit(
        Guid? userId,
        string action,
        Guid entityId,
        string? ipAddress,
        string? userAgent,
        DateTime now) => new()
    {
        UserId = userId,
        Action = action,
        Entity = nameof(FaceEmbedding),
        EntityId = entityId.ToString(),
        IpAddress = ipAddress,
        UserAgent = userAgent,
        CreatedAtUtc = now,
        UpdatedAtUtc = now,
    };
}
