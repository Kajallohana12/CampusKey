# Create the first CampusKey Super Admin through the one-time setup API.
#
# Usage:
#   .\scripts\setup-admin.ps1 -FullName "Campus Admin" -Username campus.admin `
#       -Email admin@university.edu
#
# The password is prompted securely when -Password is omitted. The script refuses
# to run once any user account exists, so it cannot be used as a back door after
# setup is complete.

param(
    [Parameter(Mandatory = $true)][string]$FullName,
    [Parameter(Mandatory = $true)][string]$Username,
    [Parameter(Mandatory = $true)][string]$Email,
    [string]$Password,
    [string]$Phone,
    [string]$BaseUrl = 'http://localhost:5253'
)

$ErrorActionPreference = 'Stop'

if (-not $Password) {
    $secure = Read-Host 'Super Admin password' -AsSecureString
    $Password = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
}

function Api([string]$method, [string]$path, $body) {
    $params = @{
        Method          = $method
        Uri             = "$BaseUrl$path"
        Headers         = @{ Accept = 'application/json' }
        UseBasicParsing = $true
        TimeoutSec      = 30
    }
    if ($null -ne $body) {
        $params.ContentType = 'application/json'
        $params.Body = ($body | ConvertTo-Json -Depth 8)
    }

    try {
        $response = Invoke-WebRequest @params
        return [pscustomobject]@{ Ok = $true; Data = ($response.Content | ConvertFrom-Json); Raw = $response.Content }
    }
    catch {
        $status = 0
        $content = $_.Exception.Message
        if ($_.Exception.Response) {
            $status = [int]$_.Exception.Response.StatusCode
            try {
                $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
                $content = $reader.ReadToEnd()
            }
            catch { }
        }
        return [pscustomobject]@{ Ok = $false; Status = $status; Raw = $content }
    }
}

$status = Api 'GET' '/api/v1/setup/status' $null
if (-not $status.Ok) {
    throw "Could not reach the CampusKey API at $BaseUrl. Start the API first. $($status.Raw)"
}

if (-not $status.Data.requiresSetup) {
    throw 'Setup is already complete. Sign in with an existing Super Admin account.'
}

$result = Api 'POST' '/api/v1/setup' @{
    fullName = $FullName
    username = $Username
    email    = $Email
    phone    = if ($Phone) { $Phone } else { $null }
    password = $Password
}

if (-not $result.Ok) {
    throw "Setup failed ($($result.Status)): $($result.Raw)"
}

Write-Host ''
Write-Host 'Super Admin created.' -ForegroundColor Green
Write-Host "  Username: $($result.Data.username)"
Write-Host "  Email:    $($result.Data.email)"
Write-Host "  Name:     $($result.Data.fullName)"
Write-Host ''
Write-Host 'Sign in at http://localhost:5173/login or in the mobile app.' -ForegroundColor Green
