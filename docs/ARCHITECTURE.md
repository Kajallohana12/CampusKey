# CampusKey — Architecture

> Proposal-aligned architecture. Read this before writing code.

**FYP-I status:** implemented modules are auth/onboarding, admissions, students,
digital cards with rotating signed QR and scan logs, face registration and
verification v1, basic borrowing, and the health checks. The remaining campus
modules (admit cards, library, labs, parking, SSC, reports) are FYP-II work, as
are face-gated card sessions. The diagram below includes the full proposal
target, not only the current slice.

## 1. System topology

```
┌──────────────────────────┐   ┌──────────────────────────┐   ┌──────────────────────┐
│ React Native (JS)        │   │ React (JS) web           │   │ Public admission     │
│ student mobile app       │   │ admin / guard / SSC      │   │ form                 │
└────────────┬─────────────┘   └────────────┬─────────────┘   └──────────┬───────────┘
             │ HTTPS / JSON / JWT            │                            │
             └───────────────┬───────────────┴────────────────────────────┘
                             ▼
              ┌─────────────────────────────────────┐
              │ ASP.NET Core 8 Web API (C#)         │
              │ auth + RBAC + workflows             │
              │ face inference module (ONNX)        │
              │ QR signing / card sessions          │
              │ HTML admit-card renderer            │
              │ background overdue/report jobs      │
              └───────┬──────────────────┬──────────┘
                      │ EF Core          │ ONNX Runtime
                      ▼                  ▼
              ┌────────────────┐   ┌──────────────────────────────┐
              │ SQL Server     │   │ UltraFace RFB-320            │
              │ CampusKeyDb    │   │ MiniFASNetV2                 │
              └───────┬────────┘   │ ArcFace / FaceNet 512-D      │
                      │            └──────────────────────────────┘
              ┌───────▼────────┐
              │ App_Data files │  condition photos, signatures, reports
              └────────────────┘
```

- **mobile** — React Native (JavaScript). Student surface: onboarding, face
  registration, digital card, borrow, admit cards, library, lab, parking,
  notifications.
- **web** — React (JavaScript). Public admission form plus admin panels for
  Department Admin, Exam Admin, Librarian, Lab Admin, Super Admin, Security
  Guard and SSC.
- **CampusKey.Api** — the only service clients talk to. Owns business logic,
  authorization, persistence, face inference and background jobs.
- **SQL Server** — single source of truth via EF Core 8. The mobile app never
  connects to the database directly.

## 2. Backend solution layout

Strict, one-directional dependency flow:

```
Api → Infrastructure → Application → Domain
                 ↘ Face
```

| Project | Responsibility | Must NOT |
| --- | --- | --- |
| `CampusKey.Domain` | Entities, enums, domain exceptions, state rules | depend on EF Core, ASP.NET or any infrastructure |
| `CampusKey.Application` | DTOs, service interfaces, business services, validators | know about HTTP, EF Core types, controllers |
| `CampusKey.Infrastructure` | EF Core DbContext, repositories, JWT, password hashing, email, files, QR, Data Protection | contain business rules |
| `CampusKey.Face` | ONNX model loading, JPEG/PNG decode and resize, detection, liveness, embedding, matching | know about the database or HTTP |
| `CampusKey.Api` | Controllers, policies, middleware, Swagger, health checks, background services | contain business rules |

Rules:
- Controllers parse/validate and delegate; no business logic.
- Services are constructor-injected and unit-testable with fake repositories.
- Repositories are the only place that touches EF Core.
- All error responses share
  `{ "error": { "code", "message", "details", "traceId" } }`.

## 3. Frontend architecture

### Mobile (`mobile/`)

```
App.js                session state and screen routing
src/screens/          login, change password, dashboard, admissions, students,
                      apply, my card, face, borrow, scan, card requests
src/components/       field, button, badge, modal, QR scanner, screen header
src/api/              fetch client with single-flight refresh, AsyncStorage tokens
src/session/          session restore and token lifecycle
```

- React Native 0.88 in JavaScript (no TypeScript app code, no navigation or
  query library); `App.js` owns the route switch and the session hook.
- Server calls go through `src/api/client.js`: bearer token, one refresh retry
  on `401`, normalized `{ code, message, details }` errors.
- Access and refresh tokens live in AsyncStorage (see D-007), restored on start.
- Camera: `react-native-camera-kit` for QR, `react-native-image-picker` for face
  capture. Both request Android camera permission at runtime.

### Web (`web/`)

```
src/
  pages/          login, setup, change password, dashboard, admissions,
                  students, staff, apply, my card, face, borrow, scan,
                  card requests
  components/     layout, modal, QR scanner
  api/            fetch client with single-flight refresh, localStorage tokens
  auth/           AuthContext, session restore, role guards
```

- React 19 + Vite + React Router; plain CSS in `index.css` (no UI kit).
- `App.jsx` declares every route and role guard; the layout renders the
  role-aware sidebar.
- Tokens live in `localStorage` (see D-007); refresh is single-flight so
  concurrent 401s trigger one rotation.

## 4. Face pipeline

1. **Detect** — UltraFace RFB-320: input `320×240` RGB,
   `(pixel - 127.0) / 128.0`; highest-confidence box above `0.70`.
2. **Liveness** — MiniFASNetV2: input `80×80` BGR; passive anti-spoof score
   above `0.60`. V1 is passive only: the server issues a single-use nonce per
   capture, so a response cannot be replayed, but there are no blink/turn
   challenges yet.
3. **Embed** — InsightFace `w600k_mbf`: input `112×112` RGB,
   `(pixel - 127.5) / 127.5`, CHW tensor; 512-D normalized embedding.
4. **Match** — cosine distance `≤ 0.42` by default (`Face:MatchThreshold`).

- JPEG/PNG/WebP decoding, EXIF orientation and bilinear resizing run inside
  `CampusKey.Face` with SkiaSharp (MIT); ImageSharp is not used.
- Only embeddings are stored, serialized with `System.Text.Json`, protected
  with ASP.NET Core Data Protection, and never raw face images.
- Every attempt is logged; five failures in ten minutes lock verification for
  ten minutes.
- Model files live in `face-models/` and are downloaded with checksums, not
  committed to git. Python is used only to train, convert and evaluate models.

## 5. Security baseline

- Passwords hashed with ASP.NET Core `PasswordHasher` (or BCrypt cost ≥ 12).
- Access JWT (15 min, memory) + rotating refresh token (7 d, hashed at rest,
  reuse detection revokes the family).
- Username immutable; forced password change at first login.
- RBAC plus resource scoping (department, lab, own records).
- HTTPS, security headers, CORS allow-list, rate limits, login lockout.
- QR tokens signed with a per-card secret, short-lived (60 s) and verified
  server-side; scans are logged with purpose and scanner.
- FYP-I card data is protected by the authenticated student role and card
  status. Face registration and 1:1 verification v1 exist, but a short-lived
  face-verified card session remains the FYP-II gate.
- Full append-only audit log of every privileged action.

## 6. Documentation standard

- Every module folder has a header comment describing its purpose.
- Public functions get TSDoc/XML docs.
- Non-obvious decisions get a `docs/DECISIONS.md` entry.
- This file is updated when conventions change.
