# FYP-I Demo Script

End-to-end demonstration of the FYP-I scope: first-run setup, staff creation,
onboarding, face registration and verification, digital card issuance, the
rotating signed QR, guard identification and basic borrowing. Face-gated card
sessions are intentionally not part of this demo; they are FYP-II.

The same flows exist in the web app and the React Native app. Use whichever
client is more convenient; the API contract is identical.

## 1. Prepare the environment

Start SQL Server. For a completely clean demo, back up and reset all users and
business data, keeping only the reference departments:

```powershell
.\scripts\reset-demo-data.ps1 -Force
```

The script writes a full database backup before deleting anything. If you want to
keep existing accounts, skip the reset and sign in with an existing Super Admin.

For a populated demo in one command, reset, create the administrator, then run
the demo seeder (it creates the staff, students, pending admission, cards and
borrow rows used below through the real API and prints every credential):

```powershell
.\scripts\reset-demo-data.ps1 -Force
.\scripts\setup-admin.ps1 -FullName "CampusKey Administrator" `
  -Username campus.admin -Email admin@campuskey.edu -Password "CampusKey@2026"
.\scripts\seed-demo.ps1 -AdminUsername campus.admin -AdminPassword "CampusKey@2026"
```

Start the API from the API project directory so `appsettings.Development.json`
is loaded:

```powershell
cd src\CampusKey.Api
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ASPNETCORE_URLS = 'http://localhost:5253'
& "$env:USERPROFILE\.dotnet\dotnet.exe" "bin\Debug\net8.0\CampusKey.Api.dll"
```

In a second terminal, start the web app:

```powershell
cd web
npm run dev
```

Open <http://localhost:5173>. Swagger is at
<http://localhost:5253/swagger>.

For the mobile demo, start the Android emulator and run:

```powershell
cd mobile
npm run android
```

The emulator reaches the API through `http://10.0.2.2:5253`, already configured
in `mobile/src/config.js`.

### First-run administrator setup

No user accounts are seeded. On a fresh database, open
<http://localhost:5173/setup> and create the first Super Admin, or run:

```powershell
.\scripts\setup-admin.ps1 -FullName "CampusKey Administrator" `
  -Username campus.admin -Email admin@example.edu
```

The setup endpoint only works while the Users table is empty. Once setup is
complete it returns `409 SETUP_ALREADY_COMPLETED`.

### Create the demo staff

Sign in as the Super Admin and open **Staff**.

1. Create a **Department Admin** for Computer Science. Use a unique username
   such as `dept.cs` and a unique email address.
2. Create a **Security Guard** such as `guard1`.
3. Copy each one-time temporary password from the creation dialog. The same
   credentials are emailed when SMTP is configured.

The demo uses these accounts, all created through the real workflow:

| Account | Created by | Use in the demo |
| --- | --- | --- |
| Super Admin (for example `campus.admin`) | `/setup` | Every department, staff management, review queues |
| Department Admin (for example `dept.cs`) | Super Admin → Staff | Admissions, student creation, card approval |
| Guard (for example `guard1`) | Super Admin → Staff | QR identity check |
| Student | Admission approval or Students page | Card application, QR, borrowing |

Staff and students must change their temporary password at first sign-in.

## 2. Web demo flow

### Step 1 — Public admission application

1. Open <http://localhost:5173/apply> in a private window.
2. Submit an application with a unique registration number, a valid email
   address and **Computer Science** as the department.
3. Show the reference number returned by the public form.

This proves the applicant never needs an account to apply.

### Step 2 — Department Admin approval and credential email

1. Sign in as the Department Admin with the temporary password.
2. Complete the forced password change.
3. Open **Admissions → Pending** and find the new application.
4. Approve it. The dialog shows the generated username and the one-time
   temporary password, and reports whether the email was sent.
5. Point out that the password is shown once and is stored only as a hash.

The Super Admin can perform the same approval from the same page.

### Step 3 — Student first sign-in

1. Sign out, then sign in with the approved registration number and the
   temporary password.
2. The app forces a password change. Set a new password and continue.
3. The dashboard shows live counts and the student account, department and
   digital ID status. It refreshes every 30 seconds.

### Step 4 — Apply for the digital card

1. Open **My card**.
2. Click **Apply for my digital card**.
3. The page shows **Pending** and the request date. The apply button disappears
   because a request is already waiting.

If you call `POST /api/v1/cards/requests` again (Swagger/Postman), the API
returns `409 CARD_REQUEST_PENDING`; an active card returns
`409 CARD_ALREADY_ACTIVE`.

### Step 5 — Department Admin approves and issues the card

1. Sign in as the Department Admin.
2. Open **Card requests**; the pending request is listed with the student's
   name, registration number and department.
3. Click **Approve**. The card is issued immediately with a number like
   `CK-2026-Y2KX3QML` and a four-year validity.
4. Optional: show the **Reject** path on a second request, including the
   reviewer feedback the student sees.

### Step 6 — Digital card and rotating QR

1. Sign back in as the student and open **My card**.
2. Show the navy digital card, the animated blue ribbon and the live-card pill.
3. Point out the rotating signed QR and its countdown. It refreshes every 50
   seconds and each token is valid for 60 seconds.
4. Click **Refresh QR now** to force a new token. The QR image changes.
5. On mobile, tap **Show full-screen QR** before presenting the phone to the
   laptop webcam. Keep the phone brightness high and hold the enlarged code
   steady inside the scanner frame.

The QR PNG is rendered by the API; the clients only display the returned data
URL.

### Step 7 — Guard identification

1. Sign in as the Guard with the temporary password, change it, and open
   **Scan ID**.
2. Choose a purpose (for example **Library issue**), start the camera and scan
   the QR shown on the student's card. On a laptop, use the student's
   **full-screen QR** and hold the phone steady in front of the webcam, or use
   two windows on one screen.
3. The result panel shows the student's name, registration number, department,
   program, batch and the scan log id.

Camera fallback: the section **Camera unavailable? Paste a QR token** accepts a
current token. To obtain one, use Swagger:

1. `POST /api/v1/auth/login` with the student's credentials.
2. Click **Authorize** and paste the access token.
3. `GET /api/v1/cards/me/qr`, copy `token`, paste it into the scan page within
   60 seconds.

The web camera needs `localhost` or HTTPS. A plain HTTP LAN address will not
receive camera permission from the browser.

### Step 8 — Expired and tampered QR rejection

1. On the scan page, wait for the 60-second token to expire, then paste it. The
   API returns `422 QR_EXPIRED` and the UI explains how to refresh.
2. Change one character in the token before scanning. The API returns
   `422 INVALID_QR`, and no identity is returned.

Both attempts demonstrate that the server, not the client, is the source of
truth.

### Step 9 — Basic borrowing

Use two students: the borrower and a lender.

1. Create a lender account:
   - Sign in as the Department Admin, open **Students**, and create a student in
     Computer Science with a unique registration number.
   - Copy the one-time temporary password from the dialog.
2. Sign in as the new lender in a second private window and change the password.
3. As the borrower, open **Borrow & lend → My requests** and post:
   - Item: `Scientific calculator for one week`
   - Category: `Electronics`
   - Details: `Need one for the physics mid-term.`
4. As the lender, open **Borrow & lend → Open**, find the request, click
   **Offer to lend**, and send a short message.
5. As the borrower, open **My requests**, review the offer, and click
   **Accept**. Other pending offers are declined and the post becomes
   **Claimed**.
6. As the lender, open **Borrow & lend → My offers**. The accepted offer shows
   **Scan borrower card & record handover**.
7. The borrower opens **My card** and keeps the rotating QR visible.
8. The lender clicks the handover action, chooses a return date (for example
   7 days), starts the camera and scans the borrower's QR. If the camera is
   unavailable, paste a current token in the same way as the guard flow.
9. The handover is recorded after the API confirms that the scanned student is
   the borrower. The post becomes **Completed**, and both students see the loan
   under **Handovers** with the due date.

Wrong-student, duplicate-handover and past-due attempts are rejected server-side
(`422 WRONG_BORROWER`, `409 HANDOVER_ALREADY_RECORDED`, `422 INVALID_DUE_AT`).

### Step 10 — Face registration and verification

Face v1 is part of FYP-I. It needs a live camera and a real person.

1. Sign in as the student (`CS-2026-001` / `Student@2026`) and open
   **Face identity**.
2. Read the consent text, tick the consent box, then **Start camera** and
   **Capture**. Good, even light and a face that fills the oval give the best
   scores.
3. The result panel shows the model (`InsightFace-w600k_mbf`), the detection,
   liveness and quality scores, and the enrolment date. The status card now says
   **Registered**.
4. Press **Verify my face** and capture again. The result shows success,
   similarity and cosine distance, and the attempt is listed below.
5. Show a rejection: cover the camera or hold up a printed photo. Registration
   returns `FACE_LIVENESS_FAILED` (photo) or `FACE_NOT_DETECTED` (no face), and
   the UI explains how to fix it. The attempt appears in the audit trail.

Face v1 does not gate the card yet: the signed rotating QR and card status remain
the authorisation source. Say this explicitly; face-gated card sessions are
FYP-II scope.

## 3. Mobile parity demo

The mobile app mirrors every web flow. Sign in with the same real accounts.

1. **Super Admin / Department Admin:** the home dashboard shows live counts and
   recent activity, refreshes every 30 seconds, and supports pull-to-refresh.
2. **Department Admin:** **Admissions** approves or rejects applications and
   **Students** creates a lender account.
3. **Student:** **My digital card** shows the animated ribbon and the same
   rotating QR. Confirm the countdown and **Refresh QR now**.
4. **Student:** **Borrow & lend** posts a request, accepts an offer and shows
   the active handover.
5. **Lender:** **My offers** opens **Record handover**, requests camera
   permission on first use, scans the borrower's QR and records the loan.
6. **Guard:** **Scan student ID** verifies a QR with a purpose and shows the
   student identity plus the session scan history.
7. **Department Admin:** **Card requests** approves, rejects and revokes cards.
8. **Student:** **Face identity** enrols and verifies with the phone camera and
   shows the same status, scores and attempt list as the web page.

Android asks for camera permission the first time the scanner opens. If it was
denied, use **Open app settings** in the scanner or enable **Camera** in the
Android app settings. iOS declares `NSCameraUsageDescription` in `Info.plist`.

## 4. Optional API-only verification

The live smoke suite covers **28 checks**: card request, duplicate rejection,
department scoping, approval/issuance, QR generation, guard scan, tampered QR,
invalid purpose, borrow post/offer/accept, lender offer visibility and handover.

Run it while the API is up, from the repository root:

```powershell
.\scripts\smoke-cards.ps1 -AdminUsername campus.admin
```

The script prompts for the Super Admin password and creates its own
`SMOKE<time>` student, lender and guard accounts through the real API. It does
not depend on seeded demo accounts. The smoke accounts remain in the database;
run `.\scripts\reset-demo-data.ps1 -Force` afterwards on a disposable
environment, then recreate the Super Admin through `/setup`. Pass
`-AdminPassword` or set `CAMPUSKEY_ADMIN_PASSWORD` for non-interactive runs.

The React UI is exercised headlessly by `scripts/web-smoke.mjs` (**16 checks**):
API sign-in for an admin and a student, the public login/apply/setup pages, the
admin dashboard/admissions/students/staff/card-requests/scan pages, the student
dashboard/card/borrow/face pages, and the signed-out redirect. It fails on a
missing heading or an uncaught page exception:

```powershell
node scripts/web-smoke.mjs --admin-pass "CampusKey@2026" --student-pass "Student@2026"
```

The demo seeder and both smoke scripts use only real API endpoints; no script
inserts rows directly into SQL Server.

## 5. Troubleshooting

| Symptom | Fix |
| --- | --- |
| `/setup` returns `409 SETUP_ALREADY_COMPLETED` | A user already exists. Sign in as the Super Admin or reset the database with `reset-demo-data.ps1 -Force`. |
| Web login works but card pages are empty | Confirm the API is running on port 5253 and the web dev server proxies `/api`. |
| Camera preview does not start in the browser | Use `http://localhost:5173`, allow camera permission, and close other apps using the webcam. |
| Camera preview does not start in the emulator | Use the emulator's virtual scene or map the back camera to the host webcam in AVD settings. |
| Mobile cannot reach the API | Keep `10.0.2.2` for the emulator; use the PC's LAN IP for a physical phone and allow port 5253 through the firewall. |
| `422 QR_EXPIRED` | Refresh the card and scan within 60 seconds. |
| First login redirects to change password | Expected for newly approved students and newly created staff. |
| Card request returns `409 CARD_ALREADY_ACTIVE` | The student already has an active card; revoke it first or use a different student. |
| `422 FACE_LIVENESS_FAILED` | The frame looked like a photo or screen. Use a live face, even light and no screen glare. |
| `422 FACE_NOT_DETECTED` / `FACE_QUALITY_LOW` | Fill the oval, move closer, steady the phone and retry. |
| Face status shows `engineReady: false` | A model is missing in `face-models/`; run `pwsh scripts/fetch-face-models.ps1` and restart the API. |
| Approval returns `403` | The Department Admin is not in the student's department; use the Super Admin or the correct Department Admin. |
| Email not received | Check `emailSent`; if false, share the one-time password from the dialog. SMTP setup is in `docs/SETUP.md`. |

## 6. What is intentionally not shown

- Face-gated card sessions, card auto-lock and admit-card access (FYP-II).
- Admin-facing face status and anti-spoof model tuning (FYP-II).
- Borrow returns, condition photos, overdue reports and history (FYP-II).
- Library, labs, parking, SSC, reports and the notifications centre (FYP-II).

Mention these explicitly so the evaluator sees a deliberate, staged scope rather
than missing pieces.
