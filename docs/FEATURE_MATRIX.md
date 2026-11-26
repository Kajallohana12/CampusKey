# CampusKey Feature Matrix

This is the single checklist for feature parity across the API, React web app
and React Native app. Update it whenever a screen or endpoint is added. A feature
is only **complete** when its backend contract and every intended client are
finished and tested.

**Legend:** ✅ complete · 🟡 partial · ⬜ not started

Last updated: 30 Oct 2026

## FYP-I

| Feature | Backend | Web | Mobile | Notes |
| --- | :---: | :---: | :---: | --- |
| Login, refresh-token rotation, logout | ✅ | ✅ | ✅ | Reuse detection and forced password change included. |
| First-run setup, no seeded accounts | ✅ | ✅ | — | `GET/POST /setup` creates the first Super Admin only while no user exists. Departments are the only seeded reference data. |
| Super Admin staff management | ✅ | ✅ | — | Create every non-student role, email one-time credentials, list and enable/disable accounts. The last active Super Admin cannot be disabled. |
| Role-aware live dashboard | ✅ | ✅ | ✅ | Counts, review queues and recent activity are queried from SQL Server per role; both clients poll every 30 seconds. |
| Public admission application | ✅ | ✅ | ✅ | Same department picker, validation and reference response on both clients; email is required for credential delivery. |
| Department admissions review | ✅ | ✅ | ✅ | Pending/Approved/Rejected/All tabs, approve, reject with reason, one-time credentials. |
| One-time temporary password + first-login change | ✅ | ✅ | ✅ | Tested against the live API. |
| Credential email delivery | ✅ | ✅ | ✅ | SMTP/Gmail app password; live Gmail delivery verified 26 Oct 2026; approval and direct creation return `emailSent`; manual fallback when unconfigured or delivery fails. |
| Admin-created student accounts | ✅ | ✅ | ✅ | Department-scoped create + list; one-time temporary password; tested against the live API and emulator. |
| Department/resource scoping for later modules | 🟡 | — | — | Admissions and card review are scoped. Borrow is student-only; the remaining FYP-II modules need scoping when built. |
| Face registration and verification v1 | ✅ | ✅ | ✅ | ONNX UltraFace RFB-320 detection, MiniFASNetV2 liveness, InsightFace 512-D embedding. Explicit consent, one-time challenge nonce, quality gate, encrypted embeddings, attempt audit, five-failure/ten-minute lockout. Student screens on web and mobile; live camera required. Face-gated card sessions remain FYP-II. |
| Digital card request + Department Admin approval | ✅ | ✅ | ✅ | Student applies once; duplicate pending/active requests return `409`. Department Admins review their own department, Super Admins review all. Approval issues or reissues a four-year card. Rejection and revocation require a 5–512 character reason. |
| Digital card, rotating signed QR, scan API/logs | ✅ | ✅ | ✅ | Animated blue card ribbon; rotating HMAC-SHA256 QR with a 60-second lifetime; server-rendered PNG data URL; guard scan resolves the student identity and writes a purpose-tagged scan log. Tampered and expired tokens are rejected. |
| Borrow item module (basic) | ✅ | ✅ | ✅ | Open posts, offers, accept/decline, lender offer list, and QR-verified handover with a due date. Returns, condition photos and overdue reports stay in FYP-II. |
| FYP-I hardening, APK, demo script | ✅ | ✅ | ✅ | API smoke suite passes 28/28; headless web smoke passes 16/16 (`scripts/web-smoke.mjs`); web production build passes; mobile lint + Jest pass; Android debug APK builds with Camera Kit linked; end-to-end flow documented in `docs/DEMO.md`; `scripts/seed-demo.ps1` builds the demo dataset through the real API. |

## FYP-II

| Feature | Backend | Web | Mobile | Notes |
| --- | :---: | :---: | :---: | --- |
| Face-gated card sessions and admin face status | ⬜ | ⬜ | ⬜ | V1 registration/verification exists; short-lived face-verified card sessions, card auto-lock and admin-facing face status remain. |
| Borrow completion | ⬜ | ⬜ | ⬜ | Returns, overdue warning, reports, condition photos, history. |
| Exam admit cards | ⬜ | ⬜ | ⬜ | Requests, Exam Admin signature, HTML card, face-verified access. |
| Library | ⬜ | ⬜ | ⬜ | Catalogue, copies, issue/return, due dates, fines. |
| Lab password requests | ⬜ | ⬜ | ⬜ | Lab-wise routing, lab admin panel, static passwords. |
| Car parking + guard console | ⬜ | ⬜ | ⬜ | Entry/exit scan and live car count. |
| SSC equipment issue/return | ⬜ | ⬜ | ⬜ | Student requests and SSC panel. |
| Notifications | 🟡 | ⬜ | ⬜ | Card, borrow and admission actions write notifications; no notification centre yet. |
| Reports and CSV/HTML export | ⬜ | ⬜ | ⬜ | — |
| Audit/activity log views | 🟡 | ⬜ | ⬜ | Admission, card and borrow actions are written to the audit log; no viewer yet. |
| Super Admin panel | 🟡 | 🟡 | ⬜ | Staff account creation and enable/disable are complete; department, lab and settings CRUD remain. |
| Integration, security and performance testing | 🟡 | 🟡 | 🟡 | Auth, admissions, card/QR and borrow smoke tests exist; broader security and performance testing remains. |
| Deployment and final documentation | ⬜ | ⬜ | ⬜ | — |

## Parity rule

Every feature that exists in the web app must be present in the mobile app
unless it is impossible on a phone or explicitly marked staff-web-only here.

For FYP-I, the web and mobile clients both implement:

- login, forced password change and session restore
- the role-aware live dashboard
- the public admission form and Department Admin review
- department-scoped student account creation
- digital card application, Department Admin approval/rejection/revocation
- the digital card with its animated ribbon and rotating signed QR
- rotating-QR identification for guards (web and mobile)
- basic borrowing: posts, offers, accept/decline, lender offer list and
  QR-verified handover
- face registration and verification, with consent, liveness/quality feedback,
  status and recent attempts

First-run setup and Super Admin staff management are web-only bootstrap/admin
operations. They are marked `—` for mobile rather than missing features.

Face v1 registration and verification are complete, but they are not yet wired
into card access: the QR signature and card status are still verified
server-side, while face-gated card sessions and auto-lock remain FYP-II work.
The remaining proposal modules (admit cards, library, labs, parking, SSC,
reports) are not implemented in either client yet and must be mirrored when
their backend contracts exist.
