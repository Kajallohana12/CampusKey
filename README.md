# CampusKey — Digital University ID (DUID)

Smart-campus platform that replaces the physical student ID card and the
paper/queue-heavy processes around it with a secure digital identity and mobile
application. Face registration and verification ship in FYP-I as v1; face-gated
card sessions remain FYP-II work.

This repository is the **proposal-aligned rebuild**. It was started from an
empty directory on 23 Oct 2026; the previous Node/Express + PostgreSQL
prototype was archived externally and removed.

## Proposal stack (exactly)

| Layer | Technology |
| --- | --- |
| Student mobile app | React Native (JavaScript) |
| Admin web panels | React (JavaScript) |
| Backend | ASP.NET Core 8 Web API (C#) |
| Database | Microsoft SQL Server 2025 (Developer) + EF Core 8 |
| Face verification | ONNX Runtime: UltraFace RFB-320, MiniFASNetV2, ArcFace/FaceNet (512-D) |
| Auth | JWT access token + rotating refresh token |
| Scanning | QR / barcode via device camera |
| Admit cards | HTML generated from database data |
| Version control | Git and GitHub |

## Repository layout

```
CampusKey.sln
src/
  CampusKey.Domain/          entities, enums, domain rules
  CampusKey.Application/     DTOs, services, validators, interfaces
  CampusKey.Infrastructure/  EF Core, repositories, auth, files, email, QR
  CampusKey.Face/            ONNX engine (detection, liveness, embeddings)
  CampusKey.Api/             controllers, middleware, DI, Program.cs
tests/
  CampusKey.UnitTests/
  CampusKey.IntegrationTests/
  CampusKey.FaceTests/
mobile/                      React Native (JavaScript) student app
web/                         React (JavaScript) admin panels
face-models/                 ONNX/TFLite models + download scripts
database/                    ERD, reference-data notes, migration guide
docs/                        architecture, database, API, decisions, roadmap
scripts/                     developer scripts (models, db, demo)
```

## Documentation

- `docs/proposal/` — the original proposal PDF and extracted text.
- `docs/ARCHITECTURE.md` — system topology, layers and conventions.
- `docs/DATABASE.md` — SQL Server design and EF Core conventions.
- `docs/API.md` — REST API conventions and module surface.
- `docs/ROADMAP.md` — FYP-I and FYP-II phases.
- `docs/FEATURE_MATRIX.md` — API/web/mobile parity checklist for every module.
- `docs/DEMO.md` — FYP-I end-to-end demo script using first-run setup and real accounts.
- `docs/DECISIONS.md` — dated engineering decisions.

## Prerequisites

- Git
- .NET 8 SDK
- SQL Server 2025 Developer (or 2022+ Express); SSMS optional but handy
- Node.js 20+ (Node 24 is fine)
- JDK 17 and Android Studio (for the React Native app)
- Python 3.11 (model conversion/evaluation only)
- Visual Studio 2022 or VS Code + C# Dev Kit

## Quick start

```bash
# 1. Restore .NET packages and build
dotnet build

# 2. Apply EF Core migrations to local SQL Server
dotnet ef database update -p src/CampusKey.Infrastructure -s src/CampusKey.Api

# 3. Run the API
dotnet run --project src/CampusKey.Api

# 4. Web admin panels
cd web && npm install && npm run dev

# 5. Open http://localhost:5173/setup and create the first Super Admin

# 6. Optional: create the FYP-I demo accounts and data through the real API
.\scripts\seed-demo.ps1 -AdminUsername campus.admin

# 7. Mobile app
cd mobile && npm install && npm run android
```

No user accounts are seeded. The first visit to `/setup` creates the Super
Admin; every other account (Department Admin, Guard, student, and so on) is
created through the real workflow afterwards. `scripts/seed-demo.ps1` is an
optional convenience for local demos: it drives the same staff, admission,
student, card and borrow endpoints to produce a populated database and prints
the demo credentials.

## Status

**Phase 0 — Foundation:** complete for development on the Android emulator.

- .NET 8 solution compiling: Domain, Application, Infrastructure, Face, Api
  plus three test projects
- Domain model for all 37 tables; EF Core migrations applied to SQL Server 2025
  Developer (`CampusKeyDb`)
- Auth slice verified against the real database: login, rotating refresh token
  with reuse detection, logout, forced password change, one-time first-run setup
- No seeded users or passwords; the first Super Admin is created at `/setup`
- Role-aware dashboards read live counts and recent activity from SQL Server
- Super Admin staff management creates and enables/disables every staff role
- React web app and React Native 0.88 mobile app running against the API

**Phase 1 — Identity and onboarding:** core complete.

- [x] RBAC policies for all eight roles; department-scoped admissions
- [x] Public admission form, Department Admin approve/reject, one-time
  temporary password, forced first-login change
- [x] Credential email delivery via configurable SMTP/Gmail app password, with a
  manual-share fallback when delivery is unavailable
- [x] Web admin shell: login, forced change, dashboard, admissions and students panels
- [x] Mobile shell: login, session restore, forced change, dashboard
- [x] Mobile public admission form, admissions review, and student account creation
- [x] Admin-created student accounts with department scoping and one-time credentials
- [x] JDK 17 + Android Studio, API 37 AVD, debug APK built and installed
- [ ] Resource scoping for the remaining FYP-II modules

**FYP-I digital identity, face verification and borrowing:** complete on API, web
and mobile.

- [x] Student digital card application and Department Admin approve/reject/revoke
- [x] Four-year card issuance with a protected per-card QR secret
- [x] Rotating HMAC-signed QR (60-second lifetime) with server-rendered PNG
- [x] Guard/staff scan identifies the student and writes a purpose-tagged scan log
- [x] Animated blue card ribbon on the web and mobile digital card
- [x] Basic borrowing: posts, offers, accept/decline, lender offer list and
  QR-verified handover with a due date
- [x] Mobile parity for card, scanner and borrow screens
- [x] Face registration and verification v1 (M3): UltraFace RFB-320 detection,
  MiniFASNetV2 liveness, InsightFace 512-D embedding, explicit consent, one-time
  challenge nonce, quality gates, encrypted embeddings, attempt audit and
  five-failure lockout
- [x] Web and mobile face screens with live camera capture, enrolment status,
  verification result and recent attempts
- [x] API smoke suite 28/28, headless web smoke 16/16 (`scripts/web-smoke.mjs`),
  .NET tests 9/9, web production build, mobile lint/Jest 3/3, Android APK built
  and installed on the Pixel 8 API 37 emulator
- [ ] Face-gated card sessions, card auto-lock and face-gated admit cards (FYP-II)
- [ ] Physical-phone camera check (emulator uses the laptop webcam)

See `docs/ROADMAP.md` for the full phase plan,
`docs/FEATURE_MATRIX.md` for the client-by-client parity checklist, and
`docs/DEMO.md` for the FYP-I demo script.

## Running services (development)

```bash
# API (Swagger at http://localhost:5253/swagger)
dotnet run --project src/CampusKey.Api

# Web panels (http://localhost:5173)
cd web && npm run dev
```

The API auto-applies migrations in Development but **never seeds users or
passwords**. On a fresh database, open <http://localhost:5173/setup> (or
`POST /api/v1/setup`) to create the first Super Admin. The setup endpoint only
works while the Users table is empty. After that, sign in as the Super Admin and
use **Staff** to create Department Admins, Guards and the other staff roles; each
new staff member receives a one-time temporary password and is forced to change
it at first sign-in. Students are created by admission approval or from the
**Students** page.

Dashboard counts, pending queues and recent activity are queried live from SQL
Server and refresh every 30 seconds on both clients.

### Camera, QR scanning and face capture

The web scanner (`@zxing/browser`) uses the browser camera and therefore needs
`http://localhost` or HTTPS; a plain-HTTP LAN address will not receive camera
permission. The mobile scanner uses `react-native-camera-kit`; Android declares
`android.permission.CAMERA` and requests it at runtime, and iOS declares
`NSCameraUsageDescription`. Both scan pages also accept a current QR token
pasted manually when no camera is available. The face screens use the same
camera stack (`getUserMedia` on the web, `react-native-image-picker` on mobile);
registration needs a live, well-lit face and is rejected when the liveness model
scores the frame as a photo or replay. See `docs/DEMO.md` for the full demo flow.

### Sending student credentials by email

Approved applicants and admin-created students receive their one-time username
and temporary password by email. Configure a Gmail app password (or any SMTP
provider) with `.\scripts\configure-smtp.ps1 -GmailAddress "you@gmail.com"`; the
full manual commands are in `docs/SETUP.md` section 2. The settings live in
.NET user-secrets, not in the repository. If SMTP is not configured, the account
is still created and the reviewing administrator can share the credentials from
the web or mobile dialog.
