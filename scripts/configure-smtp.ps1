# Configures Gmail SMTP for CampusKey without writing the app password to the
# repository. Settings are stored in .NET user-secrets for the API. If the .NET
# SDK is unavailable, the user-secrets JSON file is written directly so the
# existing API build can still send credential emails.
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[^@\s]+@[^@\s]+\.[^@\s]+$')]
    [string] $GmailAddress,

    [string] $FromName = 'CampusKey'
)

$ErrorActionPreference = 'Stop'

$securePassword = Read-Host 'Gmail app password (16 characters, spaces are removed)' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
    $appPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

$appPassword = ($appPassword -replace '\s', '')
if ($appPassword.Length -ne 16) {
    throw 'A Google app password is 16 characters. Create one at https://myaccount.google.com/apppasswords (2-Step Verification is required).'
}

$project = Join-Path $PSScriptRoot '..\src\CampusKey.Api'
$projectFile = Join-Path $project 'CampusKey.Api.csproj'

if (-not (Test-Path $projectFile)) {
    throw "Could not find the API project at $projectFile."
}

# Keep the secrets ID in sync with <UserSecretsId> in the API project.
$secretsId = (Select-String -Path $projectFile -Pattern '<UserSecretsId>([^<]+)</UserSecretsId>' |
    Select-Object -First 1).Matches[0].Groups[1].Value
if ([string]::IsNullOrWhiteSpace($secretsId)) {
    throw 'CampusKey.Api.csproj does not declare a UserSecretsId.'
}

$dotnetCommand = Get-Command dotnet -ErrorAction SilentlyContinue
$useDotnetSecrets = $false
if ($dotnetCommand) {
    # --list-sdks succeeds even when global.json pins a missing SDK family, and
    # then every `dotnet user-secrets` call fails. Probe a real call instead.
    & $dotnetCommand.Source user-secrets list --project $project *> $null
    $useDotnetSecrets = $LASTEXITCODE -eq 0
}

$settings = [ordered]@{
    'Smtp:Host'           = 'smtp.gmail.com'
    'Smtp:Port'           = '587'
    'Smtp:EnableSsl'      = 'true'
    'Smtp:Username'       = $GmailAddress
    'Smtp:Password'       = $appPassword
    'Smtp:FromAddress'    = $GmailAddress
    'Smtp:FromName'       = $FromName
    'Smtp:TimeoutSeconds' = '15'
}

if ($useDotnetSecrets) {
    $secretsWritten = $true
    foreach ($key in $settings.Keys) {
        & $dotnetCommand.Source user-secrets set $key $settings[$key] --project $project | Out-Null
        if ($LASTEXITCODE -ne 0) {
            $secretsWritten = $false
            break
        }
    }

    if ($secretsWritten) {
        Write-Host ''
        Write-Host "Gmail SMTP is configured for $GmailAddress in .NET user-secrets."
    } else {
        Write-Warning 'dotnet user-secrets failed (usually a global.json SDK mismatch); writing the secrets file directly instead.'
        $useDotnetSecrets = $false
    }
}

if (-not $useDotnetSecrets) {
    $secretsDirectory = Join-Path $env:APPDATA "Microsoft\UserSecrets\$secretsId"
    $secretsPath = Join-Path $secretsDirectory 'secrets.json'
    $allSecrets = [ordered]@{}

    if (Test-Path $secretsPath) {
        $existing = Get-Content $secretsPath -Raw | ConvertFrom-Json
        foreach ($property in $existing.PSObject.Properties) {
            $allSecrets[$property.Name] = $property.Value
        }
    } else {
        New-Item -ItemType Directory -Path $secretsDirectory -Force | Out-Null
    }

    foreach ($key in $settings.Keys) {
        $allSecrets[$key] = $settings[$key]
    }

    $json = $allSecrets | ConvertTo-Json -Depth 5
    [IO.File]::WriteAllText(
        $secretsPath,
        $json,
        (New-Object System.Text.UTF8Encoding($false)))

    Write-Host ''
    Write-Host "Gmail SMTP is configured for $GmailAddress in $secretsPath."
    Write-Host 'The user-secrets file was written directly because dotnet user-secrets is unavailable.'
    Write-Host 'The password is still outside the repository and is not committed.'
}

Write-Host 'These user-secrets override any SMTP_* values in .env.'
Write-Host 'Restart the API for the new settings to take effect:'
Write-Host '  dotnet run --project src/CampusKey.Api'
