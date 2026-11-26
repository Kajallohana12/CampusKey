# CampusKey card + borrow end-to-end smoke test (development database).
#
# Requirements:
#   - API running on http://localhost:5253 in Development
#   - A Super Admin account (created through /setup or staff management)
#
# Pass the administrator credentials either as parameters or environment
# variables:
#   .\scripts\smoke-cards.ps1 -AdminUsername campus.admin -AdminPassword '...'
#   $env:CAMPUSKEY_ADMIN_USERNAME / $env:CAMPUSKEY_ADMIN_PASSWORD
#
# The script creates fresh SMOKE<time> student and guard accounts through the
# real API, then exercises card requests, QR scanning and the complete borrow
# handover flow. No demo accounts are required and no seeded data is used.

param(
    [string]$AdminUsername = $env:CAMPUSKEY_ADMIN_USERNAME,
    [string]$AdminPassword = $env:CAMPUSKEY_ADMIN_PASSWORD
)

$ErrorActionPreference = 'Stop'
$base = 'http://localhost:5253'
$script:failures = 0
$script:passes = 0

if (-not $AdminUsername) {
    $AdminUsername = Read-Host 'Super Admin username'
}
if (-not $AdminPassword) {
    $secure = Read-Host 'Super Admin password' -AsSecureString
    $AdminPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
}

function Check([bool]$condition, [string]$message) {
    if ($condition) {
        $script:passes++
        Write-Host "PASS  $message" -ForegroundColor Green
    }
    else {
        $script:failures++
        Write-Host "FAIL  $message" -ForegroundColor Red
    }
}

function Api([string]$method, [string]$path, [string]$token, $body) {
    $headers = @{ Accept = 'application/json' }
    if ($token) { $headers.Authorization = "Bearer $token" }
    $params = @{
        Method          = $method
        Uri             = "$base$path"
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
        return [pscustomobject]@{ Ok = $true; Status = [int]$response.StatusCode; Data = $data; Raw = $response.Content }
    }
    catch {
        $status = 0
        $content = $_.Exception.Message
        if ($_.Exception.Response) {
            $status = [int]$_.Exception.Response.StatusCode
            try {
                $stream = $_.Exception.Response.GetResponseStream()
                $reader = New-Object System.IO.StreamReader($stream)
                $content = $reader.ReadToEnd()
            }
            catch { }
        }
        $parsed = $null
        try { $parsed = $content | ConvertFrom-Json } catch { }
        return [pscustomobject]@{ Ok = $false; Status = $status; Error = $parsed; Raw = $content }
    }
}

function Login([string]$username, [string]$password) {
    $result = Api 'POST' '/api/v1/auth/login' $null @{ username = $username; password = $password }
    if (-not $result.Ok) { throw "Login failed for $username ($($result.Status)): $($result.Raw)" }
    return $result.Data
}

# ---------------------------------------------------------------- wait for API
$up = $false
for ($i = 0; $i -lt 60; $i++) {
    try {
        $null = Invoke-WebRequest "$base/swagger/index.html" -UseBasicParsing -TimeoutSec 2
        $up = $true
        break
    }
    catch { Start-Sleep -Milliseconds 500 }
}
if (-not $up) { throw 'API did not start on http://localhost:5253.' }
Write-Host 'API is up.' -ForegroundColor DarkGray

# --------------------------------------------------------------------- logins
$admin = Login $AdminUsername $AdminPassword
if ($admin.user.role -ne 'SuperAdmin') {
    throw "The supplied account is $($admin.user.role); this smoke test needs a SuperAdmin."
}

$departments = Api 'GET' '/api/v1/departments' $null $null
if (-not $departments.Ok -or @($departments.Data).Count -eq 0) {
    throw 'No departments are configured. Start the API once so reference data is seeded.'
}
$departmentId = @($departments.Data)[0].id

# --------------------------------------------------------- create fresh actors
$suffix = (Get-Date).ToString('HHmmss')
$studentReg = "SMOKE$suffix"
$lenderReg = "SMOKEL$suffix"
$guardName = "SMOKEGUARD$suffix"

$studentCreated = Api 'POST' '/api/v1/students' $admin.accessToken @{
    fullName     = 'Smoke Test Student'
    regNo        = $studentReg
    departmentId = $departmentId
    program      = 'BS Computer Science'
    batch        = '2026'
    semester     = 1
}
Check ($studentCreated.Status -eq 201) "Super Admin creates student account ($studentReg)"

$lenderCreated = Api 'POST' '/api/v1/students' $admin.accessToken @{
    fullName     = 'Smoke Test Lender'
    regNo        = $lenderReg
    departmentId = $departmentId
    program      = 'BS Computer Science'
    batch        = '2026'
    semester     = 1
}
Check ($lenderCreated.Status -eq 201) "Super Admin creates lender account ($lenderReg)"

$guardCreated = Api 'POST' '/api/v1/staff' $admin.accessToken @{
    fullName = 'Smoke Test Guard'
    username = $guardName
    role     = 'SecurityGuard'
}
Check ($guardCreated.Status -eq 201 -and $guardCreated.Data.staff.role -eq 'SecurityGuard') 'Super Admin creates a Security Guard staff account'

$student = Login $studentReg $studentCreated.Data.temporaryPassword
$lender = Login $lenderReg $lenderCreated.Data.temporaryPassword
$guard = Login $guardName $guardCreated.Data.temporaryPassword

# ------------------------------------------------------------- card application
$mine = Api 'GET' '/api/v1/cards/requests/me' $student.accessToken $null
Check ($mine.Ok -and $mine.Data.status -eq 'NotRequested' -and $mine.Data.canRequest) 'Student starts with no card and can request one'

$request = Api 'POST' '/api/v1/cards/requests' $student.accessToken $null
Check ($request.Status -eq 201 -and $request.Data.status -eq 'Pending') 'Student submits a digital card request'

$duplicate = Api 'POST' '/api/v1/cards/requests' $student.accessToken $null
Check ($duplicate.Status -eq 409 -and $duplicate.Error.error.code -eq 'CARD_REQUEST_PENDING') 'Duplicate pending request is rejected with 409'

$studentList = Api 'GET' '/api/v1/cards/requests' $student.accessToken $null
Check ($studentList.Status -eq 403) 'Students cannot access the admin card request queue'

$queue = Api 'GET' '/api/v1/cards/requests?status=Pending' $admin.accessToken $null
$queued = @(@($queue.Data) | Where-Object { $_.id -eq $request.Data.id })
Check ($queue.Ok -and $queued.Count -eq 1) 'Super Admin sees the pending request in the queue'

$approve = Api 'POST' "/api/v1/cards/requests/$($request.Data.id)/approve" $admin.accessToken $null
Check ($approve.Ok -and $approve.Data.status -eq 'Approved' -and $approve.Data.card.status -eq 'Active') 'Super Admin approves and the card is issued active'
$cardNumber = $approve.Data.card.cardNumber
Check ($cardNumber -match '^CK-\d{4}-[A-Z2-9]{8}$') "Issued card number has the expected format ($cardNumber)"

$myCard = Api 'GET' '/api/v1/cards/me' $student.accessToken $null
Check ($myCard.Ok -and $myCard.Data.status -eq 'Active' -and $myCard.Data.card.cardNumber -eq $cardNumber) 'Student sees the active card'

$qr = Api 'GET' '/api/v1/cards/me/qr' $student.accessToken $null
Check ($qr.Ok -and $qr.Data.token -match '^CK1\.' -and $qr.Data.imageDataUrl.StartsWith('data:image/png;base64,')) 'Card QR returns a signed rotating token and PNG data URL'
$qrToken = $qr.Data.token

$scan = Api 'POST' '/api/v1/cards/scan' $guard.accessToken @{ qrToken = $qrToken; purpose = 'Other' }
Check ($scan.Ok -and $scan.Data.regNo -eq $studentReg -and $scan.Data.cardNumber -eq $cardNumber) 'Security Guard scans the QR and resolves the student identity'

$mid = [int]($qrToken.Length / 2)
$alt = if ($qrToken[$mid] -eq 'A') { 'B' } else { 'A' }
$tampered = $qrToken.Substring(0, $mid) + $alt + $qrToken.Substring($mid + 1)
$badScan = Api 'POST' '/api/v1/cards/scan' $guard.accessToken @{ qrToken = $tampered; purpose = 'Other' }
Check ($badScan.Status -eq 422 -and $badScan.Error.error.code -eq 'INVALID_QR') 'Tampered QR signature is rejected'

$wrongPurpose = Api 'POST' '/api/v1/cards/scan' $guard.accessToken @{ qrToken = $qrToken; purpose = 'NotAPurpose' }
Check ($wrongPurpose.Status -eq 422 -and $wrongPurpose.Error.error.code -eq 'INVALID_SCAN_PURPOSE') 'Unknown scan purpose is rejected'

# ----------------------------------------------------------------- borrowing
$post = Api 'POST' '/api/v1/borrow/posts' $student.accessToken @{
    title       = 'Need a scientific calculator for FYP demo'
    description = 'Casio fx-991 for two days; will return in the same condition.'
    category    = 'Electronics'
}
Check ($post.Status -eq 201 -and $post.Data.status -eq 'Open' -and $post.Data.ownerUserId -eq $student.user.id) 'Student creates a borrow request'

$open = Api 'GET' '/api/v1/borrow/posts' $lender.accessToken $null
$openPost = @(@($open.Data) | Where-Object { $_.id -eq $post.Data.id })
Check ($open.Ok -and $openPost.Count -eq 1) 'Another student sees the open borrow request'

$ownOffer = Api 'POST' "/api/v1/borrow/posts/$($post.Data.id)/offers" $student.accessToken @{ message = 'offering myself' }
Check ($ownOffer.Status -eq 422 -and $ownOffer.Error.error.code -eq 'OWN_POST') 'Posting student cannot offer on their own request'

$offer = Api 'POST' "/api/v1/borrow/posts/$($post.Data.id)/offers" $lender.accessToken @{
    message = 'I have a Casio fx-991EX you can borrow.'
}
Check ($offer.Status -eq 201 -and $offer.Data.status -eq 'Pending') 'Second student offers to lend the item'

$minePosts = Api 'GET' '/api/v1/borrow/posts/me' $student.accessToken $null
$minePost = @(@($minePosts.Data) | Where-Object { $_.id -eq $post.Data.id })
Check ($minePosts.Ok -and $minePost.Count -eq 1 -and @($minePost[0].offers).Count -eq 1) 'Post owner sees the offers on their request'

$accept = Api 'POST' "/api/v1/borrow/offers/$($offer.Data.id)/accept" $student.accessToken $null
Check ($accept.Ok -and $accept.Data.offer.status -eq 'Accepted' -and $accept.Data.post.status -eq 'Claimed') 'Owner accepts one offer and the post becomes claimed'

$lenderOffersBefore = Api 'GET' '/api/v1/borrow/offers/me' $lender.accessToken $null
$lenderOfferBefore = @(@($lenderOffersBefore.Data) | Where-Object { $_.id -eq $offer.Data.id })
Check ($lenderOffersBefore.Ok -and $lenderOfferBefore.Count -eq 1 -and $lenderOfferBefore[0].offerStatus -eq 'Accepted' -and -not $lenderOfferBefore[0].hasHandover) 'Lender sees the accepted offer awaiting handover'

$lenderListBefore = Api 'GET' '/api/v1/borrow/handovers/me' $lender.accessToken $null
Check ($lenderListBefore.Ok -and @($lenderListBefore.Data).Count -eq 0) 'Lender has no handovers before scanning'

$freshQr = Api 'GET' '/api/v1/cards/me/qr' $student.accessToken $null
$dueAt = (Get-Date).ToUniversalTime().AddDays(3).ToString('o')
$handover = Api 'POST' '/api/v1/borrow/handovers' $lender.accessToken @{
    offerId  = $offer.Data.id
    qrToken  = $freshQr.Data.token
    dueAtUtc = $dueAt
    notes    = 'Calculator, cover and manual handed over.'
}
Check ($handover.Status -eq 201 -and $handover.Data.status -eq 'Active' -and $handover.Data.borrowerUserId -eq $student.user.id) 'Lender records handover after scanning the borrower card QR'

$lenderList = Api 'GET' '/api/v1/borrow/handovers/me' $lender.accessToken $null
$borrowerList = Api 'GET' '/api/v1/borrow/handovers/me' $student.accessToken $null
Check ($lenderList.Ok -and @($lenderList.Data).Count -eq 1 -and @($borrowerList.Data).Count -eq 1) 'Both parties can see the recorded handover'

$lenderOffersAfter = Api 'GET' '/api/v1/borrow/offers/me' $lender.accessToken $null
$lenderOfferAfter = @(@($lenderOffersAfter.Data) | Where-Object { $_.id -eq $offer.Data.id })
Check ($lenderOffersAfter.Ok -and $lenderOfferAfter.Count -eq 1 -and $lenderOfferAfter[0].hasHandover -and $lenderOfferAfter[0].handoverStatus -eq 'Active') 'Lender offer reflects the recorded handover'

$afterHandover = Api 'GET' "/api/v1/borrow/posts/$($post.Data.id)" $student.accessToken $null
Check ($afterHandover.Ok -and $afterHandover.Data.status -eq 'Completed') 'Borrow request is completed after handover'

$repeat = Api 'POST' '/api/v1/borrow/handovers' $lender.accessToken @{
    offerId  = $offer.Data.id
    qrToken  = $freshQr.Data.token
    dueAtUtc = $dueAt
}
Check ($repeat.Status -eq 409 -and $repeat.Error.error.code -eq 'HANDOVER_ALREADY_RECORDED') 'Repeating a handover is rejected with 409'

# -------------------------------------------------------------------- summary
Write-Host ''
Write-Host "Created smoke accounts: $studentReg, $lenderReg, $guardName" -ForegroundColor DarkGray
Write-Host 'Remove them with the database reset script if this was a disposable environment.' -ForegroundColor DarkGray
Write-Host "RESULT: $script:passes passed, $script:failures failed" -ForegroundColor $(if ($script:failures -eq 0) { 'Green' } else { 'Red' })
if ($script:failures -gt 0) { exit 1 }
exit 0
