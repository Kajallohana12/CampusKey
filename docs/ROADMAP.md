# CampusKey — Rebuild Roadmap

Phases follow the proposal’s milestone structure (M1–M10). Each phase ends with
a working, demo-able increment.

## FYP-I

### Phase 0 — Foundation

- [x] Wipe previous prototype, preserve proposal reference
- [x] Install Git and .NET 8 SDK (8.0.426) + dotnet-ef 8.0.11
- [x] Scaffold .NET solution and `/health` endpoints
- [x] Scaffold React web and React Native app shells
- [x] SQL Server 2025 Developer installed, `CampusKeyDb` created from the EF Core migration
- [ ] Install SSMS 22 (optional; `winget install Microsoft.SQLServerManagementStudio.22 -e`)
- [x] Install JDK 17, Android Studio, SDK 37 + NDK/CMake, emulator; Pixel 8 AVD boots; debug APK builds and launches (see `docs/SETUP.md`)
- [x] ONNX spike: UltraFace + MiniFASNet + ArcFace/FaceNet (models in `face-models/`)
- [x] RN camera capture spike (`react-native-image-picker`; Vision Camera + ML Kit
      deferred because the ONNX pipeline runs server-side)

### Phase 1 — Identity and onboarding (M1–M2)

- [x] SQL Server schema + EF Core migrations (30 tables initially, 37 after card/borrow; filtered indexes)
- [x] Auth: login, JWT, rotating refresh with reuse detection, logout, change password
- [x] Hydrate database + smoke test auth against local SQL Server
- [x] First-run `/setup` flow creates the first Super Admin; no seeded users or
      passwords
- [x] Super Admin staff management: create every non-student role, email
      one-time credentials, list and enable/disable accounts
- [x] Live role-scoped dashboard backed by SQL Server, polled every 30 seconds by
      web and mobile
- [x] RBAC policies for all eight roles; admissions scoped by department
- [ ] Resource scoping for the remaining modules
- [x] Public admission form → Department Admin approval → account + temp
      credentials
- [x] Credential email delivery via configurable SMTP/Gmail app password, with
      a manual-share fallback when delivery is unavailable
- [x] Admin-created student accounts (department-scoped create/list, one-time
      temporary password, forced first-login change, optional credential email)
- [x] Live Gmail delivery check with a real app password, verified 26 Oct 2026
      (approval returned `emailSent=True`; app password stored in .NET
      user-secrets outside the repo)
- [x] Web shell, role-aware routing, admin dashboard, admissions and students panels
- [x] Mobile shell, login, forced password change, session restore
- [x] Mobile dashboard, public admission form, admissions review, and student
      account creation (parity with every screen currently in the web app)
- [x] Web and mobile clients tested against the live API (headless render + Jest)
- [x] Feature parity checklist maintained in `docs/FEATURE_MATRIX.md`

### Phase 2 — Face registration and verification v1 (M3)

Shipped in FYP-I. Card issuance and handover are still authorised by role, card
status and QR signature; face gating returns in FYP-II.

- [x] ONNX face engine in `CampusKey.Face`
- [x] Face registration with liveness checks and quality gates
- [x] Face verification with attempts, lockout and audit
- [x] Mobile onboarding: consent, capture, challenges, success/failure
- [ ] Face status on admin panels (FYP-II; students see their own status)

### Phase 3 — Digital card, QR and ribbon (M4)

- [x] Card request workflow and Department Admin approval
- [x] Card issuance, card number and protected QR secret
- [x] Rotating signed QR + scan API + scan logs
- [ ] Card session issued only after face verification (FYP-II)
- [x] Mobile digital card with blue sliding ribbon
- [ ] Card auto-lock/privacy blur tied to the face-verified session (FYP-II)
- [x] Department Admin card request panel

### Phase 4 — Borrow basic + FYP-I hardening (M4–M5)

- [x] Borrow posts, offers, QR handover identification
- [x] Mobile borrow screens
- [x] Integration and RBAC/security tests; reference data only, no user seeds
      (live API suite: 28/28)
- [x] Android APK, documentation, FYP-I demo script (see `docs/DEMO.md`)

## FYP-II

### Phase 5 — Borrow completion (M6)

- [ ] Return time, return flow
- [ ] 30-minute overdue warning + automatic HTML report
- [ ] 3–4 condition photos at handover, return photos
- [ ] Borrow history and admin reports

### Phase 6 — Exam admit cards (M7)

- [ ] Exam terms, requests, Exam Admin approval
- [ ] Changeable digital signature
- [ ] HTML admit card renderer + print/share
- [ ] Face-verified access with session token

### Phase 7 — Library and lab (M8)

- [ ] Books, copies, barcodes, catalogue
- [ ] Issue/return by card scan, due dates, fines
- [ ] Labs, lab admin assignments, static passwords
- [ ] Lab-wise request routing and delivery

### Phase 8 — Parking, guard, SSC (M9)

- [ ] Parking lots, vehicles, check-in/out
- [ ] Security Guard web console with live car count
- [ ] SSC equipment issue/return

### Phase 9 — Notifications, reports, audit, Super Admin, face improvement (M9)

- [ ] Notifications across all workflows
- [ ] Reports and CSV/HTML export
- [ ] Append-only audit log views
- [ ] Super Admin panel: department, lab and settings CRUD (staff account
      management is complete)
- [ ] Model fine-tuning and anti-spoof evaluation (FAR/FRR, APCER/BPCER)

### Phase 10 — Integration, testing, deployment, final docs (M10)

- [ ] End-to-end, security and performance testing
- [ ] Deployment runbook and user manual
- [ ] Final report, FYP-II demo

## Feature parity

`docs/FEATURE_MATRIX.md` lists every proposal module against the API, web and
mobile clients. FYP-I is complete on both clients: first-run setup, live
dashboards, auth/onboarding, digital card application and approval, rotating
signed QR, guard scanning, face registration/verification v1 and basic
borrowing. Card auto-lock and face-gated card sessions wait for FYP-II, which
also adds admin-facing face status. Phases 5–10 remain open on both clients and
must be added to the matrix as they are built.

## Critical rules

- Finish FYP-I before starting FYP-II.
- Face registration/verification v1 exists, but do not issue face-gated card
  sessions or face-gated admit-card access before the FYP-II session work lands.
- Every phase ends with a demo and a test pass.
- If the schedule slips, cut polish, not security or audit.
