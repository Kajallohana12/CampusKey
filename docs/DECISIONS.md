# Engineering Decisions & Rationale

Short, dated notes on non-obvious choices. Append new entries at the top.

## D-014 — Face registration and verification v1 ships in FYP-I (M3)

D-011 deferred face work to FYP-II. The M3 milestone covers face registration and
verification, and the model set was small enough to run in-process, so the v1
pipeline now ships in FYP-I and D-011 is superseded for enrolment and 1:1
verification. `CampusKey.Face` loads UltraFace RFB-320 (detection), MiniFASNetV2
(passive liveness) and InsightFace `w600k_mbf` (512-D embedding) through ONNX
Runtime; SkiaSharp (MIT) decodes JPEG/PNG/WebP and applies EXIF orientation.
Registration requires explicit consent and a fresh single-use challenge nonce,
then enforces detection confidence, liveness and quality thresholds before
storing one Data-Protection-encrypted embedding. Every verification is written to
`FaceVerificationAttempts` and the audit log; five failures in ten minutes lock
verification for ten minutes. Card and admit-card access are still authorised by
role, status and signed QR: the five-minute face-verified session, card
auto-lock and admin-facing face status remain FYP-II, so the UI must not imply
that a face check gates the card today. Model binaries stay out of git and are
fetched with `scripts/fetch-face-models.ps1`.

## D-013 — Dashboards read live, role-scoped data

The dashboard is not a static demo surface. `GET /api/v1/dashboard` queries SQL
Server for counts that matter to the signed-in role (students, staff, pending
admissions, card requests, active cards, departments and role-specific queues)
and returns recent audit activity scoped the same way. The web and mobile clients
poll every 30 seconds and also support an explicit refresh, so the numbers move
when the underlying rows change. Counts are returned as display strings with a
label, hint and optional link so both clients render the same contract. This
replaces the earlier hardcoded placeholders and prevents the dashboard from
disagreeing with the admissions, students and card pages.

## D-012 — No seeded users; one-time setup and Super Admin staff management

Shared demo accounts with a known password were removed. They made the system
look populated when it was not, created a standing credential risk, and forced
role-specific code to assume particular usernames. The seeder now creates only
the two reference departments. On a fresh database the API reports
`requiresSetup: true`, and `POST /api/v1/setup` creates the first Super Admin
only while the Users table is empty. Every other account is created through a
real workflow: the Super Admin creates staff at `/api/v1/staff`, admissions are
approved by a Department Admin or Super Admin, and students can also be created
from the Students page. Staff creation issues a one-time temporary password,
emails it when an address is supplied, and forces a password change at first
sign-in. `scripts/reset-demo-data.ps1` backs up and wipes business data while
keeping departments, then the setup flow recreates the administrator. This keeps
the first-run experience honest and makes every account traceable to an
administrator action.

## D-011 — FYP-I excludes face registration and verification (superseded by D-014)

The FYP-I evaluation cannot include a trained, evaluated face pipeline, so face
registration, liveness and verification are explicitly deferred to FYP-II.
Card issuance is therefore authorised by the Department Admin/Super Admin role,
card status and the signed QR rather than a face-verified card session. This is
a deliberate scope cut, not an accidental omission: `docs/FEATURE_MATRIX.md`
marks face work as FYP-II, and `docs/DEMO.md` lists it under "not shown". The
ONNX face project and domain entities remain in the solution so the FYP-II work
can attach without a schema rewrite. The visible blue ribbon is a card design
element in FYP-I; it must not be presented as proof of liveness.

## D-010 — Credentials are emailed through configurable SMTP

The proposal says an approved applicant receives a temporary password but does
not mandate a delivery channel. Showing the password only to the reviewing
administrator forces manual hand-over, so approval, direct student creation and
staff creation now send the one-time credentials to the account's email address. Gmail requires an app password
(SMTP AUTH on port 587 with STARTTLS); credentials live in .NET user-secrets or
environment variables, never in the repository. Public applications therefore
require an email address. Delivery is fail-soft: account creation commits before
the SMTP call, failures are logged without the message body, and the API returns
`emailSent: false` while still showing the one-time password to the administrator
so the flow never dead-ends. SMTP is synchronous for now; a durable outbox with
retries should replace this before production-scale use.

## D-009 — AsyncStorage v3 removed the v2 multi-key helpers

`@react-native-async-storage/async-storage` 3.x exports a legacy adapter by
default, but that adapter no longer provides v2's `multiSet`/`multiRemove`
helpers. The mobile session layer now writes and removes the access and refresh
tokens with individual `setItem`/`removeItem` calls, which work on both the v3
adapter and the Jest mock. The Jest mock was also rewritten to mirror the v3
surface only, so a regression fails in `npm test` instead of waiting for an
emulator login. This was caught by the on-device login smoke test after Jest had
passed with the old mock.

## D-008 — Mobile mirrors the web feature set

The user requires the mobile app to contain every feature that exists in the
website as well as the proposal's mobile scope. FYP-I is fully mirrored on both
clients: login, forced password change, dashboard, public admission form,
department admissions review, direct student account creation, digital card
application/approval, the card with rotating QR, guard scanning and basic
borrowing. The rule from here is: backend contract first, then web and mobile
screens; student card/scan flows are mobile-first, and admin panels remain
usable on the web with mobile equivalents added as each panel is completed.
`docs/FEATURE_MATRIX.md` tracks the status so nothing is forgotten or silently
marked complete.

## D-007 — Client token storage for Phase 1

The API issues short-lived access JWTs (15 min) and rotating refresh tokens
(7 days, hashed at rest). For Phase 1 the React web app stores both in
`localStorage`, and React Native stores them in AsyncStorage, so sessions
survive reloads and app restarts. This is acceptable for the FYP development
build over local HTTP, but it is not the production posture: browser storage is
reachable by XSS, and device storage is not hardware-backed. Before deployment,
move web refresh tokens to `Secure; HttpOnly; SameSite` cookies and mobile
tokens to Keychain/Keystore-backed storage. Server-side rotation, hashing and
reuse detection already limit refresh-token replay.

## D-006 — SQL Server 2025 Developer instead of 2022

The proposal specifies "Microsoft SQL Server (Entity Framework Core)" without a
version. We originally targeted SQL Server 2022, but Microsoft has revoked the
2022 bootstrapper that winget distributes (installer `16.2211.5693.3` is below
the new minimum `16.2607.0.1`, producing "This version of the installer is no
longer supported"), and the SQL Server download page now serves 2025 media.
**SQL Server 2025 Developer** is free for development, is the current release,
and satisfies the proposal. The domain model, EF Core configuration and
migration are version-agnostic; SQL Server 2022 Express/Developer remains fully
supported if that is what the evaluation machine has.

## D-005 — ImageSharp removed from the FYP-I face project

The proposal lists `SixLabors.ImageSharp` 3.1.7. The FYP-I `CampusKey.Face`
project contained no image-processing source when this decision was written, so
the package was unused. NuGet audit flags advisories in the 3.1.x line, while
3.2.0+ requires a commercial license. Rather than upgrade to a
license-encumbered version or carry an unused vulnerable dependency, the package
reference was removed. The face pipeline now decodes with **SkiaSharp 2.88**
(MIT) instead, and the ImageSharp dependency stays out of the solution.

## D-004 — FYP-I card and rotating QR

A digital card is trivially faked with a screenshot, so the card is never a
static artifact. FYP-I issues the card only after Department Admin/Super Admin
approval, and the QR is an HMAC-SHA256 over `cardId + studentId + issued +
expires + nonce` with a per-card secret. Tokens live for 60 seconds, the server
allows 15 seconds of clock skew, and every scan is logged with its purpose. The
token is bound to both the card and the student, so editing any field or the
signature fails server-side. The blue sliding ribbon is the visible card cue;
the security comes from the short-lived signed QR and server-side verification.
Face verification now ships in FYP-I (see D-014), but the 5-minute
face-gated card session originally planned for this decision remains FYP-II.

## D-003 — Face engine hosted in .NET, Python only for training

The proposal’s backend libraries are .NET (ONNX Runtime and System.Text.Json;
image preprocessing uses SkiaSharp), so detection,
liveness and embedding run inside
`CampusKey.Face` behind an `IFaceEngine` abstraction. Python is used only to
train, fine-tune, convert and evaluate models. This avoids deploying a second
service and matches the proposal exactly.

## D-002 — Embeddings only, encrypted, and liveness gated

The 512-D embedding is serialized with `System.Text.Json` and protected with
ASP.NET Core Data Protection before storage. Raw face images are never
persisted. Registration and every card open require a live face check;
repeated failures are rate-limited and locked out, and every attempt is
audited.

## D-001 — Proposal-aligned rebuild on ASP.NET Core 8 + SQL Server

The previous prototype (Node/Express + PostgreSQL/Prisma + web PWA) was
removed. The proposal specifies React Native (JavaScript) mobile, React
(JavaScript) web panels, ASP.NET Core 8 Web API (C#) and Microsoft SQL Server
with EF Core, plus an ONNX face pipeline. The rebuild uses those stacks
exactly; existing flows and tests from the prototype were used only as a
behavioral specification.
