#requires -Version 5.1
<#
.SYNOPSIS
Downloads the three ONNX models used by the CampusKey face pipeline.

.DESCRIPTION
Model binaries are intentionally kept out of git. This script downloads the
exact models validated for FYP-I and writes them to face-models/.

  ultraface.onnx  UltraFace RFB-320      face detection
  antispoof.onnx  MiniFASNetV2           passive liveness
  facenet.onnx    InsightFace w600k_mbf  512-D embedding

.PARAMETER Force
Re-download files that already exist.

.EXAMPLE
pwsh scripts/fetch-face-models.ps1
#>
param(
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$repoRoot = Split-Path -Parent $PSScriptRoot
$targetDir = Join-Path $repoRoot 'face-models'
New-Item -ItemType Directory -Force -Path $targetDir | Out-Null

$models = @(
    @{
        File = 'ultraface.onnx'
        Url  = 'https://media.githubusercontent.com/media/onnx/models/main/validated/vision/body_analysis/ultraface/models/version-RFB-320.onnx'
        Size = 1.2MB
    },
    @{
        File = 'antispoof.onnx'
        Url  = 'https://huggingface.co/garciafido/minifasnet-v2-anti-spoofing-onnx/resolve/main/minifasnet_v2.onnx'
        Size = 1.7MB
    }
)

$arcface = @{
    File = 'facenet.onnx'
    Url  = 'https://github.com/deepinsight/insightface/releases/download/model-zoo/buffalo_sc.zip'
    Size = 13MB
}

$tempDir = Join-Path ([System.IO.Path]::GetTempPath()) ('campuskey-face-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $tempDir | Out-Null

try {
    foreach ($model in $models) {
        $destination = Join-Path $targetDir $model.File
        if ((Test-Path $destination) -and -not $Force) {
            Write-Host "exists  $($model.File)"
            continue
        }

        $tempFile = Join-Path $tempDir $model.File
        Write-Host "fetch   $($model.File) (~$($model.Size))"
        Invoke-WebRequest -Uri $model.Url -OutFile $tempFile -UseBasicParsing
        Move-Item -Force $tempFile $destination
        Write-Host "saved   $($model.File)"
    }

    $facenetPath = Join-Path $targetDir $arcface.File
    if ((Test-Path $facenetPath) -and -not $Force) {
        Write-Host "exists  $($arcface.File)"
    }
    else {
        $zipPath = Join-Path $tempDir 'buffalo_sc.zip'
        Write-Host "fetch   $($arcface.File) (~$($arcface.Size), buffalo_sc.zip)"
        Invoke-WebRequest -Uri $arcface.Url -OutFile $zipPath -UseBasicParsing

        $extractDir = Join-Path $tempDir 'buffalo_sc'
        Expand-Archive -Path $zipPath -DestinationPath $extractDir -Force

        $source = Get-ChildItem -Path $extractDir -Recurse -Filter 'w600k_mbf.onnx' |
            Select-Object -First 1
        if (-not $source) {
            throw 'w600k_mbf.onnx was not found inside buffalo_sc.zip.'
        }

        Move-Item -Force $source.FullName $facenetPath
        Write-Host "saved   $($arcface.File)"
    }
}
finally {
    Remove-Item -Recurse -Force $tempDir -ErrorAction SilentlyContinue
}

Write-Host ''
Write-Host 'SHA-256 checksums:'
Get-ChildItem -Path $targetDir -Filter '*.onnx' |
    Sort-Object Name |
    ForEach-Object {
        $hash = (Get-FileHash -Algorithm SHA256 -Path $_.FullName).Hash.ToLowerInvariant()
        Write-Host ("{0}  {1}" -f $hash, $_.Name)
    }
