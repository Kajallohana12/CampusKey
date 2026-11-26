# Scripts

Developer utilities.

| Script | Purpose |
| --- | --- |
| `setup-admin.ps1` | Create the first Super Admin through the one-time setup API |
| `seed-demo.ps1` | Create the FYP-I demo staff, students, admission, cards and borrow rows through the real API |
| `reset-demo-data.ps1` | Back up and wipe users/business data while keeping departments |
| `configure-smtp.ps1` | Store Gmail/SMTP settings in .NET user-secrets |
| `test-smtp.ps1` | Send a test email to verify the SMTP configuration |
| `smoke-cards.ps1` | Live API smoke suite for cards, QR, guard scanning and borrowing |
| `web-smoke.mjs` | Headless Chrome smoke of every web route, using real API tokens |
| `fetch-face-models.ps1` | Download and checksum the three ONNX face models |

`reset-demo-data.ps1` requires `-Force` and makes a full database backup before
deleting anything. `setup-admin.ps1` refuses to run once any user exists.
`seed-demo.ps1` expects that administrator and a reset database; it creates every
other account through the same endpoints the clients use and prints the demo
credentials. It is for local demos only — the passwords are documented, so never
point it at a shared or production database.

Typical demo sequence:

```powershell
.\scripts\reset-demo-data.ps1 -Force
.\scripts\setup-admin.ps1 -FullName "CampusKey Administrator" `
  -Username campus.admin -Email admin@campuskey.edu -Password "CampusKey@2026"
.\scripts\seed-demo.ps1 -AdminUsername campus.admin -AdminPassword "CampusKey@2026"
node scripts\web-smoke.mjs --admin-pass "CampusKey@2026" --student-pass "Student@2026"
```

`web-smoke.mjs` needs Node 20+, the Vite dev server on `:5173`, the API on
`:5253`, Chrome, and the demo data above. Pass `--chrome` if Chrome is elsewhere.

Scripts are written for PowerShell on Windows (development machine).
