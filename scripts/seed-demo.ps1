# Create the FYP-I demo dataset through the real API.
#
# LOCAL DEMO ONLY. The accounts below use documented passwords so the demo can
# be repeated; never run this against a shared or production database.
#
# Requirement: a fresh database with the first Super Admin already created
# (scripts/setup-admin.ps1 or the /setup page). Run reset-demo-data.ps1 first if
# the database already contains demo or smoke accounts.
#
# Usage:
#   .\scripts\seed-demo.ps1 -AdminUsername campus.admin
#   .\scripts\seed-demo.ps1 -AdminUsername campus.admin -AdminPassword '...'
#
# Everything below is created by the same endpoints the web and mobile clients
# use: staff management, the public admission form, direct student creation and
# the digital card workflow. No row is inserted directly into SQL Server.
#
# Demo accounts (all real workflow accounts):
#   campus.admin   SuperAdmin          CampusKey@2026   (created by setup-admin)
#   dept.cs        DepartmentAdmin CS  DeptAdmin@2026
#   guard1         SecurityGuard       Guard@2026
#   CS-2026-001    Student (Ali)       Student@2026
#   CS-2026-002    Student (Sara)      Student@2026
#   EE-2026-001    Student (Bilal)     Student@2026

param(
    [string]$AdminUsername = 'campus.admin',
    [string]$AdminPassword = $env:CAMPUSKEY_ADMIN_PASSWORD,
    [string]$BaseUrl = 'http://localhost:5253'
)

$ErrorActionPreference = 'Stop'

if (-not $AdminPassword) {
    $secure = Read-Host 'Super Admin password' -AsSecureString
    $AdminPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
}

$script:adminToken = $null

function Api([string]$method, [string]$path, $body, [string]$token) {
    $headers = @{ Accept = 'application/json' }
    $bearer = if ($token) { $token } else { $script:adminToken }
    if ($bearer) { $headers.Authorization = "Bearer $bearer" }

    $params = @{
        Method          = $method
        Uri             = "$BaseUrl$path"
        Headers         = $headers
        UseBasicParsing = $true
        TimeoutSec      = 30
    }
    if ($null -ne $body) {
        $params.ContentType = 'application/json'
        $params.Body = ($body | ConvertTo-Json -Depth 8)
    }

    try {
        $response = Invoke-WebRequest @params
        $data = $null
        if ($response.Content) { $data = $response.Content | ConvertFrom-Json }
        return [pscustomobject]@{ Ok = $true; Status = [int]$response.StatusCode; Data = $data }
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

function Invoke-Checked([string]$method, [string]$path, $body, [string]$token) {
    $result = Api $method $path $body $token
    if (-not $result.Ok) {
        throw "$method $path failed ($($result.Status)): $($result.Raw)"
    }
    return $result.Data
}

function New-Staff([string]$fullName, [string]$username, [string]$role, [string]$departmentId, [string]$newPassword) {
    $body = @{
        fullName     = $fullName
        username     = $username
        role         = $role
        departmentId = if ($departmentId) { $departmentId } else { $null }
    }
    $created = Invoke-Checked 'POST' '/api/v1/staff' $body
    $login = Invoke-Checked 'POST' '/api/v1/auth/login' @{
        username = $created.username
        password = $created.temporaryPassword
    } $null
    $changed = Api 'POST' '/api/v1/auth/change-password' @{
        currentPassword = $created.temporaryPassword
        newPassword     = $newPassword
    } $login.accessToken
    if (-not $changed.Ok) {
        throw "Could not set the first password for $username ($($changed.Status)): $($changed.Raw)"
    }
    return $created
}

function New-Student([string]$fullName, [string]$regNo, [string]$departmentId, [string]$program, [string]$batch, [string]$newPassword) {
    $body = @{
        fullName     = $fullName
        regNo        = $regNo
        departmentId = $departmentId
        program      = $program
        batch        = $batch
        semester     = 1
    }
    $created = Invoke-Checked 'POST' '/api/v1/students' $body
    $login = Invoke-Checked 'POST' '/api/v1/auth/login' @{
        username = $created.username
        password = $created.temporaryPassword
    } $null
    $changed = Api 'POST' '/api/v1/auth/change-password' @{
        currentPassword = $created.temporaryPassword
        newPassword     = $newPassword
    } $login.accessToken
    if (-not $changed.Ok) {
        throw "Could not set the first password for $($created.username) ($($changed.Status)): $($changed.Raw)"
    }
    return $created
}

function Get-StudentToken([string]$username, [string]$password) {
    return (Invoke-Checked 'POST' '/api/v1/auth/login' @{ username = $username; password = $password } $null).accessToken
}

Write-Host "Using API at $BaseUrl" -ForegroundColor DarkGray

$setup = Invoke-Checked 'GET' '/api/v1/setup/status' $null $null
if ($setup.requiresSetup) {
    throw 'No Super Admin exists yet. Run scripts/setup-admin.ps1 first.'
}

$adminLogin = Invoke-Checked 'POST' '/api/v1/auth/login' @{
    username = $AdminUsername
    password = $AdminPassword
} $null
$script:adminToken = $adminLogin.accessToken
Write-Host "Signed in as $($adminLogin.user.fullName)." -ForegroundColor Green

$departments = Invoke-Checked 'GET' '/api/v1/departments' $null $null
$computerScience = ($departments | Where-Object { $_.code -eq 'CS' }).id
$electrical = ($departments | Where-Object { $_.code -eq 'EE' }).id

if (-not $computerScience -or -not $electrical) {
    throw 'The CS and EE reference departments are missing. Restart the API so DataSeeder can run.'
}

Write-Host 'Creating staff accounts ...' -ForegroundColor Cyan
$deptAdmin = New-Staff 'Dr. Sara Khan' 'dept.cs' 'DepartmentAdmin' $computerScience 'DeptAdmin@2026'
$guard = New-Staff 'Imran Ali' 'guard1' 'SecurityGuard' $null 'Guard@2026'

Write-Host 'Creating student accounts ...' -ForegroundColor Cyan
$ali = New-Student 'Ali Khan' 'CS-2026-001' $computerScience 'BS Computer Science' '2026' 'Student@2026'
$sara = New-Student 'Sara Ahmed' 'CS-2026-002' $computerScience 'BS Computer Science' '2026' 'Student@2026'
$bilal = New-Student 'Bilal Hussain' 'EE-2026-001' $electrical 'BS Electrical Engineering' '2026' 'Student@2026'

Write-Host 'Submitting a pending admission application ...' -ForegroundColor Cyan
$application = Invoke-Checked 'POST' '/api/v1/admissions' @{
    fullName     = 'Ayesha Malik'
    regNo        = 'ADM-2026-001'
    departmentId = $computerScience
    email        = 'demo.admission@campuskey.edu'
    phone        = '03001234567'
    program      = 'BS Computer Science'
    batch        = '2026'
} $null

Write-Host 'Issuing the digital card for the first student ...' -ForegroundColor Cyan
$aliToken = Get-StudentToken 'CS-2026-001' 'Student@2026'
$aliRequest = Invoke-Checked 'POST' '/api/v1/cards/requests' $null $aliToken
$approved = Invoke-Checked 'POST' "/api/v1/cards/requests/$($aliRequest.id)/approve" $null $script:adminToken

Write-Host 'Leaving a second card request pending for review ...' -ForegroundColor Cyan
$saraToken = Get-StudentToken 'CS-2026-002' 'Student@2026'
$null = Invoke-Checked 'POST' '/api/v1/cards/requests' $null $saraToken

Write-Host 'Creating borrow activity ...' -ForegroundColor Cyan
$bilalToken = Get-StudentToken 'EE-2026-001' 'Student@2026'
$openPost = Invoke-Checked 'POST' '/api/v1/borrow/posts' @{
    title       = 'Scientific calculator for one week'
    category    = 'Electronics'
    description = 'Need one for the physics mid-term. Will return it after the paper.'
} $bilalToken

$claimedPost = Invoke-Checked 'POST' '/api/v1/borrow/posts' @{
    title       = 'Lab coat for the chemistry lab'
    category    = 'Lab equipment'
    description = 'Size medium, one semester.'
} $aliToken
$offer = Invoke-Checked 'POST' "/api/v1/borrow/posts/$($claimedPost.id)/offers" @{
    message = 'I have a spare medium lab coat in my hostel. Can hand it over tomorrow.'
} $bilalToken
$null = Invoke-Checked 'POST' "/api/v1/borrow/offers/$($offer.id)/accept" $null $aliToken

Write-Host ''
Write-Host 'Demo data is ready.' -ForegroundColor Green
Write-Host ''
Write-Host '  Role                Username     Password' -ForegroundColor White
Write-Host '  ------------------  -----------  -------------'
Write-Host '  Super Admin         campus.admin CampusKey@2026'
Write-Host '  Department Admin CS dept.cs      DeptAdmin@2026'
Write-Host '  Security Guard      guard1       Guard@2026'
Write-Host '  Student (card)      CS-2026-001  Student@2026'
Write-Host '  Student (lender)    CS-2026-002  Student@2026'
Write-Host '  Student (EE)        EE-2026-001  Student@2026'
Write-Host ''
Write-Host "  Card issued:        $($approved.card.cardNumber) (Ali Khan)"
Write-Host '  Pending admission:  ADM-2026-001 (Ayesha Malik)'
Write-Host '  Pending card:       CS-2026-002 (Sara Ahmed)'
Write-Host '  Borrow:             1 open request, 1 claimed request with an accepted offer'
Write-Host ''
Write-Host 'Open http://localhost:5173/login and sign in.' -ForegroundColor Green
