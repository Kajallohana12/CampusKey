# Face Models

The face pipeline uses three ONNX models. They are **not committed** to git;
download them with the script and verify checksums.

| File | Model | Input | Purpose |
| --- | --- | --- | --- |
| `ultraface.onnx` | UltraFace RFB-320 | `[1,3,240,320]` RGB, `(p - 127.0)/128.0` | Face detection |
| `antispoof.onnx` | MiniFASNetV2 | `[1,3,80,80]` BGR | Passive anti-spoofing |
| `facenet.onnx` | ArcFace / FaceNet | `[1,3,112,112]` RGB, `(p - 127.5)/127.5` | 512-D embedding |

Optional: `2d106det.onnx` landmarks for alignment if bounding-box-only
accuracy is insufficient.

## Download

```powershell
pwsh scripts/fetch-face-models.ps1
```

The script writes files here and prints SHA-256 checksums. Update
`checksums.sha256` when a model is intentionally replaced.

## Runtime configuration

```json
{
  "Face": {
    "DetectionModelPath": "face-models/ultraface.onnx",
    "LivenessModelPath": "face-models/antispoof.onnx",
    "EmbeddingModelPath": "face-models/facenet.onnx",
    "MatchThreshold": 0.58,
    "LivenessThreshold": 0.90,
    "DetectionConfidence": 0.70
  }
}
```

Do not commit model binaries. Use Git LFS only if the team explicitly
decides to version them.
