# CampusKey — REST API

Base path: `/api/v1`. All requests and responses are JSON over HTTPS.

## Conventions

- Success: the resource DTO, or a paginated envelope
  `{ items, page, pageSize, total, totalPages }`.
- Error:
  `{ "error": { "code": "STRING_CODE", "message": "...", "details": {...}, "traceId": "..." } }`.
- Status codes: 200, 201, 204, 400, 401, 403, 404, 409, 422, 423, 429, 500.
  Validation failures use `422`; state conflicts use `409`.
- Auth: `Authorization: Bearer <accessToken>`.
- Pagination: `page`, `pageSize` (max 100), `search`, `status`, `sort`.
- Idempotent approvals: repeated approval of an already-reviewed record
  returns `409 CONFLICT`.

> **FYP-I scope:** card and admit-card viewing do not yet require
> `X-Card-Session` / `X-Admit-Session`. Those face-verified sessions are FYP-II
> work. Card scans are currently protected by the signed QR and the
> authenticated role that performs the scan. Face registration/verification v1
> exists, but it does not mint those sessions yet.

## Modules

| Module | Key endpoints | Access | Status |
| --- | --- | --- | --- |
| Auth | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password` | Public / authenticated | Implemented |
| Setup | `GET /setup/status`, `POST /setup` | Public while no user exists | Implemented |
| Dashboard | `GET /dashboard` | Authenticated, role-scoped | Implemented |
| Staff | `GET /staff`, `POST /staff`, `POST /staff/{id}/status` | Super Admin | Implemented |
| Admissions | `POST /admissions`, `GET /admissions?status=`, `POST /admissions/{id}/approve`, `POST /admissions/{id}/reject` | Public / Department Admin / Super Admin | Implemented |
| Departments | `GET /departments` | Public (active list) | Implemented |
| Users | `GET/POST /users`, `GET/PATCH /users/{id}`, `POST /users/{id}/reset-password`, `POST /users/{id}/deactivate`, `POST /users/{id}/unlock` | Super Admin; Department Admin for students | Planned FYP-II (staff creation uses `/staff`; students use `/students`) |
| Students | `GET /students`, `POST /students` | Department Admin / Super Admin | Implemented |
| Student profile | `GET/PUT /students/me/profile`, `GET /students/{id}` | Student / admin | Planned FYP-II |
| Cards | `POST /cards/requests`, `GET /cards/requests/me`, `GET /cards/requests`, `POST /cards/requests/{id}/approve`, `POST /cards/requests/{id}/reject`, `GET /cards/me`, `GET /cards/me/qr`, `POST /cards/scan`, `POST /cards/{id}/revoke` | Student / Department Admin / Super Admin / authenticated scanner | Implemented |
| Borrow | `POST /borrow/posts`, `GET /borrow/posts`, `GET /borrow/posts/me`, `GET /borrow/posts/{id}`, `POST /borrow/posts/{id}/offers`, `GET /borrow/posts/{id}/offers`, `GET /borrow/offers/me`, `POST /borrow/offers/{id}/accept`, `POST /borrow/offers/{id}/decline`, `POST /borrow/handovers`, `GET /borrow/handovers/me` | Students | Implemented (basic) |
| Health | `GET /health/live`, `GET /health/ready`, `GET /health/face` | Public / ops | Implemented |
| Face | `GET /face/status`, `GET /face/attempts`, `POST /face/challenge`, `POST /face/register`, `POST /face/verify` | Student | Implemented (v1; card-session gating is FYP-II) |
| Exams | `GET/POST/PATCH /exams/terms`, `POST /exams/admit-requests`, `GET /exams/admit-requests/me`, `GET /exams/admit-requests`, `POST /exams/admit-requests/{id}/approve`, `POST /exams/admit-requests/{id}/reject`, `POST /exams/admit-cards/{id}/verify`, `GET /exams/admit-cards/{id}/html`, `GET /exams/admit-cards/me`, `GET/POST/PATCH /exams/signatures` | Exam Admin / Super Admin / Student | Planned FYP-II |
| Library | `GET/POST /library/books`, `GET/PATCH /library/books/{id}`, `POST /library/books/{id}/copies`, `POST /library/loans/issue`, `POST /library/loans/{id}/return`, `GET /library/loans`, `GET /library/loans/me`, `GET /library/overdue`, `POST /library/fines/{loanId}/pay` | Librarian / Super Admin / Student read | Planned FYP-II |
| Labs | `GET/POST /labs`, `GET/PATCH /labs/{id}`, `POST /labs/{id}/admins`, `GET/POST /labs/{id}/passwords`, `POST /labs/password-requests`, `GET /labs/password-requests/me`, `GET /labs/password-requests`, `POST /labs/password-requests/{id}/complete`, `POST /labs/password-requests/{id}/reject`, `GET /labs/password-requests/{id}/delivery` | Lab Admin / Super Admin / Student | Planned FYP-II |
| Parking | `GET/POST /parking/lots`, `GET/POST /parking/vehicles/me`, `POST /parking/check-in`, `POST /parking/check-out`, `GET /parking/sessions`, `GET /parking/history` | Security Guard / Super Admin / Student own | Planned FYP-II |
| SSC | `GET/POST /ssc/equipment`, `PATCH /ssc/equipment/{id}`, `POST /ssc/loans/issue`, `POST /ssc/loans/{id}/return`, `GET /ssc/loans`, `GET /ssc/loans/me` | SSC / Super Admin / Student read | Planned FYP-II |
| Notifications | `GET /notifications/me`, `POST /notifications/{id}/read`, `POST /notifications/read-all` | Authenticated | Planned FYP-II (rows are written now) |
| Reports / audit | `GET /reports/dashboard`, `GET /reports/borrow-overdue`, `GET /reports/library-overdue`, `GET /reports/activity`, `GET /audit`, `GET /audit/export` | Role-scoped; audit Super Admin | Planned FYP-II (rows are written now) |
| Files | `GET /files/{id}` | Resource-scoped | Planned FYP-II |

Only the modules marked **Implemented** have controllers in this repository
today. The remaining rows are the agreed FYP-II surface and will be added with
their clients.

## First-run setup

No users or passwords are seeded. `GET /api/v1/setup/status` returns
`{ "requiresSetup": true, "departments": 2 }` on a fresh database.
`POST /api/v1/setup` creates the first Super Admin and only succeeds while the
Users table is empty; later calls return `409 SETUP_ALREADY_COMPLETED`.

```http
POST /api/v1/setup
Content-Type: application/json

{
  "fullName": "CampusKey Administrator",
  "username": "campus.admin",
  "email": "admin@example.edu",
  "phone": "03001234567",
  "password": "choose-a-strong-password"
}
```

## Staff management

Super Admins create every non-student role through `/staff`. Department Admins
require a `departmentId`; other roles may optionally be assigned one.

```http
POST /api/v1/staff
Authorization: Bearer <Super Admin token>
Content-Type: application/json

{
  "fullName": "Dr. Sara Khan",
  "username": "dept.cs",
  "email": "sara.khan@example.edu",
  "phone": "03001234567",
  "role": "DepartmentAdmin",
  "departmentId": "<guid>"
}
```

The response contains the staff account, username, one-time temporary password
and `emailSent`. When an email is supplied, the same credential email used for
students is sent. `POST /staff/{id}/status` with `{ "isActive": false }` disables
an account and revokes its refresh tokens; the last active Super Admin and the
current account cannot be disabled. `GET /staff` returns every staff account.

## Live dashboard

`GET /api/v1/dashboard` returns role-scoped statistics and recent activity read
from SQL Server. The shape is:

```json
{
  "role": "SuperAdmin",
  "generatedAtUtc": "2026-10-29T12:19:43Z",
  "stats": [
    { "key": "students", "label": "Students", "value": "42", "hint": "Across all departments", "link": "/students" }
  ],
  "recentActivity": [
    { "action": "auth.login", "label": "Signed in", "actor": "CampusKey Administrator", "createdAtUtc": "2026-10-29T12:19:43Z" }
  ]
}
```

The web and mobile clients poll this endpoint every 30 seconds. It is separate
from the planned `/reports/dashboard` export surface.

## Admission flow

```http
POST /api/v1/admissions
Content-Type: application/json

{
  "fullName": "Ayesha Malik",
  "regNo": "2380111",
  "departmentId": "<guid>",
  "email": "ayesha@example.edu",
  "phone": "03001234567",
  "program": "BS Computer Science",
  "batch": "2026"
}
```

`email` is required for public applications because the approved account's
one-time credentials are emailed there. Department Admins list their own
department's applications; Super Admins see all. Approval returns the generated
username (the normalised registration number) and a **one-time temporary
password** that is never stored or returned again:

```json
{
  "application": { "status": "Approved", "...": "..." },
  "username": "2380111",
  "temporaryPassword": "CkXk7mQ2pR4a1",
  "emailSent": true
}
```

`emailSent` is `false` when SMTP is not configured or delivery fails; the
credentials are still returned so the administrator can share them manually.
The new student must change the password at first sign-in. Rejection requires a
reason between 5 and 512 characters. Cross-department approval returns `403`;
a second approval of the same application returns `409 APPLICATION_NOT_PENDING`.
SMTP configuration is covered in `docs/SETUP.md`.

## Direct student account creation

```http
POST /api/v1/students
Authorization: Bearer <Department Admin or Super Admin token>
Content-Type: application/json

{
  "fullName": "Ayesha Malik",
  "regNo": "2380111",
  "departmentId": "<guid, Super Admin only>",
  "email": "ayesha@example.com",
  "program": "BS Computer Science",
  "batch": "2026",
  "semester": 1
}
```

The response contains the student, username, one-time temporary password and
`emailSent`. When an email address is supplied, the same credentials email is
sent; when it is omitted or delivery fails, the administrator shares the
returned credentials manually. Department Admins are always scoped to their own
department.

## Digital card flow

| Step | Endpoint | Role |
| --- | --- | --- |
| Apply once | `POST /cards/requests` | Student |
| See own state | `GET /cards/requests/me` or `GET /cards/me` | Student |
| Review queue | `GET /cards/requests?status=Pending` | Department Admin / Super Admin |
| Approve and issue | `POST /cards/requests/{id}/approve` | Department Admin / Super Admin |
| Reject with reason | `POST /cards/requests/{id}/reject` | Department Admin / Super Admin |
| Rotating QR + PNG | `GET /cards/me/qr` | Student |
| Resolve identity | `POST /cards/scan` | Any authenticated account (guard, librarian, lender) |
| Revoke | `POST /cards/{id}/revoke` | Department Admin / Super Admin |

`GET /cards/me` returns:

```json
{
  "status": "Pending | Rejected | Approved | Active | Expired | Revoked | NotRequested",
  "latestRequest": {
    "id": "<guid>",
    "studentName": "Ayesha Malik",
    "regNo": "2380111",
    "departmentName": "Computer Science",
    "status": "Pending",
    "requestedAtUtc": "2026-10-26T09:00:00Z",
    "reviewedAtUtc": null,
    "rejectionReason": null,
    "card": null
  },
  "card": null,
  "canRequest": false,
  "studentName": "Ayesha Malik",
  "regNo": "2380111",
  "departmentName": "Computer Science"
}
```

Rules:

- A student with an active card or a pending request cannot apply again
  (`409 CARD_ALREADY_ACTIVE` / `409 CARD_REQUEST_PENDING`).
- A student needs a department before applying (`422 DEPARTMENT_REQUIRED`).
- Approval issues a card number in the form `CK-<year>-<8 chars>`, valid for
  four years, and rotates a fresh per-card QR secret.
- Reviewers are department-scoped; cross-department review returns `403`.
- Rejection and revocation reasons must be 5–512 characters.
- An expired or revoked card cannot produce a QR (`409 CARD_NOT_ACTIVE`); the
  student can apply for a replacement.

### Rotating QR

`GET /cards/me/qr` returns:

```json
{
  "token": "CK1.<cardIdN>.<studentIdN>.<issuedUnix>.<expiresUnix>.<nonce>.<signature>",
  "expiresAtUtc": "2026-10-26T09:01:00Z",
  "imageDataUrl": "data:image/png;base64,...",
  "cardNumber": "CK-2026-Y2KX3QML"
}
```

- Lifetime is **60 seconds**; the server allows **15 seconds** of clock skew and
  rejects any token whose claimed window exceeds five minutes.
- The signature is base64url-encoded HMAC-SHA256 over the first six
  dot-separated fields, keyed with the card's protected secret.
- The token is bound to both the card id and the student id; changing either,
  changing a timestamp, or editing the signature returns `422 INVALID_QR`.
- Expired tokens return `422 QR_EXPIRED`.
- The PNG is rendered server-side (QRCoder) and returned as a data URL, so web
  and mobile display the same image without a separate QR library.

### Scan

```http
POST /api/v1/cards/scan
Authorization: Bearer <scanner token>
Content-Type: application/json

{
  "qrToken": "CK1....",
  "purpose": "LibraryIssue",
  "contextId": null
}
```

`purpose` accepts `BorrowHandover`, `LibraryIssue`, `LibraryReturn`,
`ParkingCheckIn`, `ParkingCheckOut`, `LabVerification`, `ExamVerification` or
`Other` (default). Unknown values return `422 INVALID_SCAN_PURPOSE`. A
successful scan writes a `CardScanLog` and returns:

```json
{
  "scanLogId": "<guid>",
  "cardId": "<guid>",
  "cardNumber": "CK-2026-Y2KX3QML",
  "studentUserId": "<guid>",
  "studentName": "Ayesha Malik",
  "regNo": "2380111",
  "program": "BS Computer Science",
  "batch": "2026",
  "departmentName": "Computer Science",
  "purpose": "LibraryIssue",
  "scannedAtUtc": "2026-10-26T09:00:12Z"
}
```

## Borrow flow (FYP-I basic)

| Step | Endpoint | Who |
| --- | --- | --- |
| Post an item request | `POST /borrow/posts` | Borrower |
| Browse open requests | `GET /borrow/posts` | Any student |
| See own posts + offers | `GET /borrow/posts/me` | Borrower |
| Offer to lend | `POST /borrow/posts/{id}/offers` | Another student |
| See offers on a post | `GET /borrow/posts/{id}/offers` | Post owner |
| See offers made elsewhere | `GET /borrow/offers/me` | Lender |
| Accept one offer | `POST /borrow/offers/{id}/accept` | Post owner |
| Decline an offer | `POST /borrow/offers/{id}/decline` | Post owner |
| Record QR handover | `POST /borrow/handovers` | Accepted lender |
| List own handovers | `GET /borrow/handovers/me` | Borrower or lender |

Create a post:

```json
{
  "title": "Scientific calculator for one week",
  "category": "Electronics",
  "description": "Need one for the physics mid-term."
}
```

Rules:

- Title 3–160 characters; description ≤ 2000; category ≤ 64; offer message
  ≤ 1000. Violations return `422`.
- A student cannot offer on their own post (`422 OWN_POST`).
- One offer per lender per post. Re-offering while pending updates the message;
  after a decision it returns `409 OFFER_ALREADY_RESPONDED`.
- Accepting an offer sets it to `Accepted`, declines every other pending offer
  and moves the post to `Claimed`. Further offers return `409 POST_NOT_OPEN`.
- `GET /borrow/offers/me` is the lender's view. Each row includes `postTitle`,
  `offerStatus`, `hasHandover`, `handoverStatus` and `dueAtUtc`, so the mobile
  and web clients can show the "scan borrower card" action and the active loan.

Handover:

```json
{
  "offerId": "<accepted offer guid>",
  "qrToken": "CK1....",
  "dueAtUtc": "2026-11-02T17:00:00Z",
  "notes": "Calculator with cover and USB cable."
}
```

The handover endpoint verifies the QR through the card service with purpose
`BorrowHandover`, checks that the scanned student is the post owner
(`422 WRONG_BORROWER`), and requires the due date to be in the future and no
more than 30 days away. A repeated handover returns
`409 HANDOVER_ALREADY_RECORDED` before date validation. Successful handover
moves the post to `Completed`, stores the scan log id as proof of verification,
and is visible to both parties through `GET /borrow/handovers/me`.

Returns, return photos, overdue reports and condition tracking are **not yet
implemented**; they are FYP-II scope.

## Face registration and verification (v1)

Students enrol one face and can then run a 1:1 verification. The pipeline runs
server-side through ONNX Runtime and the three models in `face-models/`:
UltraFace RFB-320 for detection, MiniFASNetV2 for passive liveness and
InsightFace `w600k_mbf` for a 512-D embedding. Raw images are never persisted;
only the encrypted embedding, its model metadata, and the liveness/quality
scores are stored.

All five endpoints require a student access token.

| Endpoint | Purpose |
| --- | --- |
| `GET /face/status` | Enrolment state, engine readiness, model name/version, scores, failed attempts in the last 24 h, lockout flag and the last attempt. |
| `GET /face/attempts` | Last ten verification attempts (purpose, success, distance, liveness, failure reason, timestamp). |
| `POST /face/challenge` | Issues a single-use, 3-minute nonce (`PassiveLiveness`). A register/verify call must consume a fresh nonce. |
| `POST /face/register` | Enrols or replaces the face after consent, liveness and quality checks. |
| `POST /face/verify` | 1:1 match against the active embedding. |

```http
POST /api/v1/face/challenge
Authorization: Bearer <student token>
```

```json
{
  "nonce": "6234a3778d6ed21420da6e29bd70e14981e45f06ad096f76",
  "challengeType": "PassiveLiveness",
  "issuedAtUtc": "2026-10-30T05:31:22Z",
  "expiresAtUtc": "2026-10-30T05:34:22Z"
}
```

```http
POST /api/v1/face/register
Authorization: Bearer <student token>
Content-Type: application/json

{
  "imageBase64": "<JPEG or PNG bytes, base64; data URLs accepted>",
  "consent": true,
  "challengeNonce": "<nonce from /face/challenge>"
}
```

```json
{
  "embeddingId": "<guid>",
  "modelName": "InsightFace-w600k_mbf",
  "modelVersion": "1.0",
  "detectionScore": 0.98,
  "livenessScore": 0.94,
  "qualityScore": 0.81,
  "registeredAtUtc": "2026-10-30T05:32:10Z"
}
```

```http
POST /api/v1/face/verify
Authorization: Bearer <student token>
Content-Type: application/json

{
  "imageBase64": "<JPEG or PNG bytes, base64>",
  "purpose": "CardOpen",
  "challengeNonce": "<optional current nonce>"
}
```

```json
{
  "success": true,
  "similarity": 0.873,
  "cosineDistance": 0.127,
  "detectionScore": 0.97,
  "livenessScore": 0.93,
  "qualityScore": 0.79,
  "failureReason": null,
  "purpose": "CardOpen",
  "verifiedAtUtc": "2026-10-30T05:33:02Z"
}
```

Rules:

- Registration requires `consent: true` (`422 FACE_CONSENT_REQUIRED`) and a
  live face above the configured liveness threshold; a printed photo or screen
  replay returns `422 FACE_LIVENESS_FAILED` with the score and threshold.
- Detection below the confidence threshold returns `422 FACE_NOT_DETECTED`;
  small or blurry faces return `422 FACE_QUALITY_LOW`; oversized payloads return
  `422 FACE_IMAGE_TOO_LARGE`; an empty or undecodable payload returns
  `422 FACE_IMAGE_INVALID`.
- Missing, reused or expired nonces return `422 FACE_CHALLENGE_REQUIRED`,
  `409 FACE_CHALLENGE_USED` or `409 FACE_CHALLENGE_EXPIRED`.
- Every verification is written to `FaceVerificationAttempts` and the audit
  trail. Five failures within ten minutes lock verification for ten minutes
  (`423 FACE_VERIFICATION_LOCKED`) and the status endpoint reports the flag.
- Replacing a face deactivates the previous embedding in the same transaction;
  the filtered unique index allows exactly one active embedding per student.
- A successful verification returns the match result only. It does **not** mint
  a card session yet: face-gated card access, auto-lock and admit-card sessions
  are FYP-II.
- The engine reports `engineReady: false` when a model file is missing; run
  `pwsh scripts/fetch-face-models.ps1` to download all three.
