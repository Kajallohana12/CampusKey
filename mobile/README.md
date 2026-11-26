# CampusKey — Mobile App

React Native student app, written in **plain JavaScript** (no TypeScript), for
the FYP proposal's student surface: digital ID, face enrolment/verification,
admissions, borrowing, QR scanning and campus services. The current app ships
the full FYP-I web/mobile feature set.

## Prerequisites

- Node.js 20+ (24 is fine)
- JDK 17
- Android Studio with an SDK/emulator or a physical Android device
- The API running (see the repository `README.md`)

## API address

`src/config.js` sets the API origin:

| Target | Value |
| --- | --- |
| Android emulator | `http://10.0.2.2:5253` (host loopback) |
| iOS simulator | `http://localhost:5253` |
| Physical device | `http://<PC-LAN-IP>:5253`, same Wi-Fi as the phone |

For a USB-connected physical device you can instead run
`adb reverse tcp:5253 tcp:5253` and set the URL to `http://localhost:5253`.

Debug builds allow cleartext HTTP; release builds do not.

## Run

```bash
npm install
npm start          # Metro, in one terminal
npm run android    # in another terminal
```

Start the API first (`dotnet run --project src/CampusKey.Api` from the repository
root) so the app can reach it.

## Implemented

- Login against `POST /api/v1/auth/login`
- Persistent session with access + rotating refresh tokens (AsyncStorage)
- Forced password change on first sign-in
- Role-aware home screen with live dashboard counts and recent activity,
  refreshed every 30 seconds and by pull-to-refresh
- Public admission form, admissions review and student account creation
- Digital card application, rotating QR and card status
- QR scanner for guard identification and borrow handover
- Face registration and verification with consent, camera capture, status,
  scores and recent attempts
- Borrow posts, offers, accept/decline and handover
- Sign out (revokes the refresh token)

No demo accounts exist. Create the first Super Admin through the web `/setup`
page, then sign in on mobile with an account created by that administrator or by
admission approval. New accounts must change their temporary password at first
sign-in.

## Tests and lint

```bash
npm test
npm run lint
```

Jest uses `jestSetup.js`, which provides in-memory AsyncStorage,
safe-area-context, camera-kit and image-picker mocks. The image-picker package
ships untranspiled TypeScript, so it is mocked rather than required by the
preset.

## Not yet wired

Face-gated card sessions, admin-facing face status, admit cards, library, labs,
parking, SSC, notifications centre and reports. These are tracked in
`docs/ROADMAP.md` and `docs/FEATURE_MATRIX.md`.
