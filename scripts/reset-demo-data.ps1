# Back up and reset CampusKey business data.
#
# This removes every user, student, admission, card, borrow, notification and
# audit row while keeping the Departments and SystemSettings reference data.
# The first Super Admin is then created through the one-time setup flow
# (web /setup page or scripts/setup-admin.ps1).
#
# Usage:
#   .\scripts\reset-demo-data.ps1 -Force
#   .\scripts\reset-demo-data.ps1 -Force -SkipBackup
#
# A full database backup is written to the SQL Server instance's default backup
# directory and copied to .\backups\ before anything is deleted.

param(
    [switch]$Force,
    [switch]$SkipBackup
)

$ErrorActionPreference = 'Stop'
$database = 'CampusKeyDb'
$server = 'localhost'

function Find-SqlCmd {
    $command = Get-Command sqlcmd -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }

    $candidates = @(
        'C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\180\Tools\Binn\SQLCMD.EXE',
        'C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\170\Tools\Binn\SQLCMD.EXE'
    )

    foreach ($candidate in $candidates) {
        if (Test-Path $candidate) { return $candidate }
    }

    throw 'sqlcmd was not found. Install the SQL Server command-line tools or add sqlcmd to PATH.'
}

$sqlcmd = Find-SqlCmd
$repoRoot = Split-Path -Parent $PSScriptRoot
$backupFolder = Join-Path $repoRoot 'backups'
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'

if (-not $Force) {
    Write-Host 'This script deletes all CampusKey users and business data.' -ForegroundColor Yellow
    Write-Host 'Departments and system settings are kept.' -ForegroundColor Yellow
    Write-Host 'Re-run with -Force to continue.' -ForegroundColor Yellow
    exit 1
}

Write-Host "Using sqlcmd: $sqlcmd" -ForegroundColor DarkGray

if (-not $SkipBackup) {
    # SQL Server runs as a service account and cannot always read the user
    # profile. C:\Users\Public is writable by both SQL Server and the developer.
    $serverBackupFolder = 'C:\Users\Public\CampusKeyBackups'
    New-Item -ItemType Directory -Force -Path $serverBackupFolder | Out-Null

    $serverBackup = Join-Path $serverBackupFolder "CampusKeyDb-before-reset-$timestamp.bak"
    $localBackup = Join-Path $backupFolder "CampusKeyDb-before-reset-$timestamp.bak"

    Write-Host "Backing up $database to $serverBackup ..." -ForegroundColor Cyan
    $backupQuery = "BACKUP DATABASE [$database] TO DISK = N'$serverBackup' WITH INIT, COMPRESSION, CHECKSUM;"
    & $sqlcmd -S $server -E -C -b -Q $backupQuery
    if ($LASTEXITCODE -ne 0) { throw 'Database backup failed. Nothing was deleted.' }

    New-Item -ItemType Directory -Force -Path $backupFolder | Out-Null
    Copy-Item -LiteralPath $serverBackup -Destination $localBackup -Force
    Write-Host "Backup copied to $localBackup" -ForegroundColor Green
}

$resetSql = @'
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;

BEGIN TRANSACTION;

DELETE FROM BorrowConditionPhotos;
DELETE FROM BorrowOverdueReports;
DELETE FROM BorrowHandovers;
DELETE FROM BorrowOffers;
DELETE FROM BorrowPosts;

DELETE FROM CardScanLogs;
DELETE FROM DigitalCards;
DELETE FROM CardRequests;

DELETE FROM FaceVerificationAttempts;
DELETE FROM FaceLivenessChallenges;
DELETE FROM FaceEmbeddings;

DELETE FROM BookLoans;
DELETE FROM BookCopies;
DELETE FROM Books;

DELETE FROM LabPasswordRequests;
DELETE FROM LabStaticPasswords;
DELETE FROM LabAdminAssignments;
DELETE FROM Labs;

DELETE FROM ParkingSessions;
DELETE FROM Vehicles;
DELETE FROM ParkingLots;

DELETE FROM SportsEquipmentLoans;
DELETE FROM SportsEquipment;

DELETE FROM AdmitCards;
DELETE FROM AdmitCardRequests;
DELETE FROM DigitalSignatures;
DELETE FROM ExamTerms;

DELETE FROM GeneratedReports;
DELETE FROM Notifications;
DELETE FROM RefreshTokens;
DELETE FROM AuditLogs;

DELETE FROM StudentProfiles;
DELETE FROM StudentApplications;
DELETE FROM Users;

COMMIT TRANSACTION;

SELECT 'Users' AS Entity, COUNT(*) AS Remaining FROM Users
UNION ALL SELECT 'Students', COUNT(*) FROM StudentProfiles
UNION ALL SELECT 'Applications', COUNT(*) FROM StudentApplications
UNION ALL SELECT 'DigitalCards', COUNT(*) FROM DigitalCards
UNION ALL SELECT 'BorrowPosts', COUNT(*) FROM BorrowPosts
UNION ALL SELECT 'Departments (kept)', COUNT(*) FROM Departments;
'@

$tempSql = Join-Path $env:TEMP "campuskey-reset-$timestamp.sql"
Set-Content -LiteralPath $tempSql -Value $resetSql -Encoding UTF8

try {
    Write-Host "Resetting business data in $database ..." -ForegroundColor Cyan
    & $sqlcmd -S $server -E -C -b -d $database -i $tempSql
    if ($LASTEXITCODE -ne 0) { throw 'Reset failed. The transaction was rolled back.' }
}
finally {
    Remove-Item -LiteralPath $tempSql -Force -ErrorAction SilentlyContinue
}

Write-Host ''
Write-Host 'Reset complete. Departments were kept.' -ForegroundColor Green
Write-Host 'Create the first Super Admin at http://localhost:5173/setup' -ForegroundColor Green
Write-Host 'or run .\scripts\setup-admin.ps1.' -ForegroundColor Green
