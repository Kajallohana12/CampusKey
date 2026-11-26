# Sends a test email through the SMTP settings used by the API.
#
# Values are read from (highest priority first):
#   1. .NET user-secrets (scripts/configure-smtp.ps1 writes these)
#   2. .env at the repository root (DB_CONNECTION / SMTP_* / SECTION__KEY style)
# This matches the API's configuration precedence, so a successful send here
# means the API will also deliver credential emails.
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[^@\s]+@[^@\s]+\.[^@\s]+$')]
    [string] $To
)

$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$projectFile = Join-Path $PSScriptRoot '..\src\CampusKey.Api\CampusKey.Api.csproj'
if (-not (Test-Path $projectFile)) {
    throw "Could not find the API project at $projectFile."
}

$aliases = @{
    'SMTP_HOST'            = 'Smtp:Host'
    'SMTP_PORT'            = 'Smtp:Port'
    'SMTP_ENABLE_SSL'      = 'Smtp:EnableSsl'
    'SMTP_USERNAME'        = 'Smtp:Username'
    'SMTP_PASSWORD'        = 'Smtp:Password'
    'SMTP_FROM_ADDRESS'    = 'Smtp:FromAddress'
    'SMTP_FROM_NAME'       = 'Smtp:FromName'
    'SMTP_TIMEOUT_SECONDS' = 'Smtp:TimeoutSeconds'
}

$environmentFile = @{}
$envPath = Join-Path $projectRoot '.env'
if (Test-Path $envPath) {
    foreach ($rawLine in Get-Content $envPath) {
        $line = $rawLine.Trim()
        if ($line.Length -eq 0 -or $line.StartsWith('#')) { continue }
        if ($line.StartsWith('export ')) { $line = $line.Substring(7).TrimStart() }

        $separator = $line.IndexOf('=')
        if ($separator -lt 1) { continue }

        $key = $line.Substring(0, $separator).Trim()
        $value = $line.Substring($separator + 1).Trim()
        if ($value.Length -ge 2) {
            $first = $value.Substring(0, 1)
            $last = $value.Substring($value.Length - 1, 1)
            if (($first -eq '"' -and $last -eq '"') -or ($first -eq "'" -and $last -eq "'")) {
                $value = $value.Substring(1, $value.Length - 2)
            }
        }

        if ($aliases.ContainsKey($key)) { $key = $aliases[$key] }
        else { $key = $key.Replace('__', ':') }
        $environmentFile[$key] = $value
    }
}

$secrets = @{}
$secretsId = (Select-String -Path $projectFile -Pattern '<UserSecretsId>([^<]+)</UserSecretsId>' |
    Select-Object -First 1).Matches[0].Groups[1].Value
if (-not [string]::IsNullOrWhiteSpace($secretsId)) {
    $secretsPath = Join-Path $env:APPDATA "Microsoft\UserSecrets\$secretsId\secrets.json"
    if (Test-Path $secretsPath) {
        $json = Get-Content $secretsPath -Raw | ConvertFrom-Json
        foreach ($property in $json.PSObject.Properties) {
            $secrets[$property.Name] = [string]$property.Value
        }
    }
}

function Get-Setting {
    param([string] $Name, [switch] $Required)

    if ($secrets.ContainsKey($Name) -and -not [string]::IsNullOrWhiteSpace($secrets[$Name])) {
        return [pscustomobject]@{ Value = $secrets[$Name]; Source = 'user-secrets' }
    }
    if ($environmentFile.ContainsKey($Name) -and -not [string]::IsNullOrWhiteSpace($environmentFile[$Name])) {
        return [pscustomobject]@{ Value = $environmentFile[$Name]; Source = '.env' }
    }
    if ($Required) {
        throw "Missing SMTP setting '$Name'. Set it in .env (see .env.example) or run .\scripts\configure-smtp.ps1."
    }
    return $null
}

$hostSetting = Get-Setting 'Smtp:Host' -Required
$fromSetting = Get-Setting 'Smtp:FromAddress' -Required
$username = Get-Setting 'Smtp:Username' -Required
$password = Get-Setting 'Smtp:Password' -Required

$smtpPort = 587
$portSetting = Get-Setting 'Smtp:Port'
if ($portSetting) {
    if (-not [int]::TryParse($portSetting.Value, [ref]$smtpPort)) {
        throw "Smtp:Port '$($portSetting.Value)' is not a valid number (in $($portSetting.Source))."
    }
}

$enableSsl = $true
$sslSetting = Get-Setting 'Smtp:EnableSsl'
if ($sslSetting) {
    if (-not [bool]::TryParse($sslSetting.Value, [ref]$enableSsl)) {
        throw "Smtp:EnableSsl must be true or false (in $($sslSetting.Source))."
    }
}

$fromName = 'CampusKey'
$fromNameSetting = Get-Setting 'Smtp:FromName'
if ($fromNameSetting) { $fromName = $fromNameSetting.Value }

$timeoutSeconds = 15
$timeoutSetting = Get-Setting 'Smtp:TimeoutSeconds'
if ($timeoutSetting -and -not [int]::TryParse($timeoutSetting.Value, [ref]$timeoutSeconds)) {
    throw "Smtp:TimeoutSeconds must be a number (in $($timeoutSetting.Source))."
}

if ($hostSetting.Value -eq 'smtp.gmail.com' -and ($password.Value -replace '\s', '').Length -ne 16) {
    Write-Warning 'Gmail expects a 16-character app password (2-Step Verification required). The configured password is not 16 characters.'
}

Write-Host "SMTP host     : $($hostSetting.Value):$smtpPort (TLS $enableSsl) [$($hostSetting.Source)]"
Write-Host "SMTP username : $($username.Value) [$($username.Source)]"
Write-Host "SMTP from     : $($fromSetting.Value) [$($fromSetting.Source)]"
Write-Host "Recipient     : $To"
Write-Host ''

$mail = New-Object System.Net.Mail.MailMessage
$client = New-Object System.Net.Mail.SmtpClient($hostSetting.Value, $smtpPort)
try {
    $mail.From = New-Object System.Net.Mail.MailAddress($fromSetting.Value, $fromName)
    $mail.To.Add($To)
    $mail.Subject = 'CampusKey SMTP test'
    $mail.Body = @"
This is a test message from CampusKey.

If you received it, credential emails will be delivered from $($fromSetting.Value).

CampusKey - Digital University ID
"@
    $mail.BodyEncoding = [System.Text.Encoding]::UTF8
    $mail.SubjectEncoding = [System.Text.Encoding]::UTF8

    $client.EnableSsl = $enableSsl
    $client.UseDefaultCredentials = $false
    $client.Credentials = New-Object System.Net.NetworkCredential($username.Value, ($password.Value -replace '\s', ''))
    $client.Timeout = [Math]::Max(5, $timeoutSeconds) * 1000

    $client.Send($mail)
    Write-Host "Test email sent to $To from $($fromSetting.Value)." -ForegroundColor Green
} catch {
    $inner = $_.Exception
    while ($inner.InnerException) { $inner = $inner.InnerException }
    throw "SMTP test failed: $($inner.Message)"
} finally {
    $mail.Dispose()
    $client.Dispose()
}
