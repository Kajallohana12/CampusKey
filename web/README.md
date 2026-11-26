# CampusKey — Web Panels

React (JavaScript) administration panels for CampusKey, built with Vite.

## Run

```bash
npm install
npm run dev
```

The app starts on <http://localhost:5173> and talks to the API at
<http://localhost:5253> by default. Override with `VITE_API_URL`:

```bash
VITE_API_URL=http://localhost:5000 npm run dev
```

Start the API first (`dotnet run --project src/CampusKey.Api`).

## Pages

| Route | Access | Purpose |
| --- | --- | --- |
| `/setup` | public, first run only | Create the first Super Admin while no users exist |
| `/login` | public | Staff and student sign-in |
| `/apply` | public | Admission application form |
| `/` | authenticated | Role-aware dashboard with live counts and recent activity |
| `/admissions` | Department Admin, Super Admin | Review applications, approve/reject |
| `/students` | Department Admin, Super Admin | Create and list students |
| `/staff` | Super Admin | Create staff accounts and enable/disable them |
| `/card-requests` | Department Admin, Super Admin | Approve, reject and revoke digital cards |
| `/my-card` | Student | Apply for and display the digital card with rotating QR |
| `/face` | Student | Register and verify a face, view status and attempts |
| `/scan` | Guard, Super Admin | Verify a student QR and record the purpose |
| `/borrow` | Student | Borrow posts, offers and QR-verified handover |
| `/change-password` | authenticated | Forced first-login password change |

## Scripts

- `npm run dev` — Vite dev server with HMR
- `npm run build` — production build to `dist/`
- `npm run lint` — oxlint
- `npm run preview` — preview the production build

## First run and accounts

No accounts are seeded. Start the API, open `/setup`, and create the first Super
Admin. Sign in and use **Staff** to create Department Admins, Guards and the
other staff roles. Students are created by approving an application from
`/apply` or from the **Students** page.

Admission applications submitted through `/apply` appear for the matching
Department Admin; Super Admins see every department. Approval shows the
generated username and a one-time temporary password, and emails the same
credentials when SMTP is configured.

The dashboard polls `/api/v1/dashboard` every 30 seconds, so counts and recent
activity reflect the database rather than static placeholders.

## Conventions

- Plain JavaScript and JSX; no TypeScript.
- All HTTP goes through `src/api/client.js` (bearer token + automatic refresh).
- Auth state lives in `src/auth/AuthContext.jsx`; tokens are kept in
  `localStorage` for this phase.
- Every protected route is guarded in `src/App.jsx`; the API enforces roles
  independently.
