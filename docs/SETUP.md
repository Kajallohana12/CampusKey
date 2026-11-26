# Development Setup

Status of the machine as of 26 Oct 2026 and what still needs installing.

## Already installed

| Tool | Version / location | Notes |
| --- | --- | --- |
| Git | 2.55.0 (`C:\Program Files\Git`) | configured for this repo |
| .NET SDK | 8.0.426 (`%USERPROFILE%\.dotnet`) | user-local install; `%USERPROFILE%\.dotnet` and `%USERPROFILE%\.dotnet\tools` added to the user PATH |
| dotnet-ef | 8.0.11 | global tool |
| JDK | Microsoft Build of OpenJDK 17.0.20.1 (`C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot`) | `JAVA_HOME` set; `bin` added to the user PATH |
| Android Studio | 2026.2.1.8 (build `AI-262.9437.185.2621.16467767`) | installed to `C:\Program Files\Android\Android Studio` |
| Android SDK | API 37.0, Build-Tools 37.0.0 + 36.0.0, NDK 27.1.12297006, CMake 3.22.1, Platform-Tools 37.0.1 (`%LOCALAPPDATA%\Android\Sdk`) | `ANDROID_HOME`/`ANDROID_SDK_ROOT` set; debug APK builds |
| Android emulator | 37.2.12 + API 37 Google APIs x86_64 image | AVD `CampusKey_Pixel_8_API_37`; WHPX acceleration; front camera maps to the host webcam |
| Node.js / npm | 24.19.0 / 11.17.0 | |
| VS Code | installed | optional; VS 2022 also fine for C# |
| Web deps | `web/node_modules` | React 19 + Vite + React Router |
| Mobile deps | `mobile/node_modules` | React Native 0.88 + AsyncStorage + Camera Kit |
| SQL Server | 2025 Developer 17.0.1000.7, default instance `MSSQLSERVER` | service running; Windows authentication; current user is `sysadmin` |
| CampusKey database | `CampusKeyDb` | created by `dotnet ef database update`; migrations auto-applied on API start; no seeded users |

## 1. SQL Server 2025 Developer + SSMS

### Status: installed and verified

SQL Server 2025 Developer is installed as the default instance and the EF Core
migration has been applied. Verify any time with:

```powershell
sqlcmd -S localhost -E -C -Q "SELECT @@VERSION"
sqlcmd -S localhost -E -C -d CampusKeyDb -Q "SELECT COUNT(*) FROM Users"
```

`sqlcmd` lives at
`C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\180\Tools\Binn\SQLCMD.EXE`
(the ODBC 18 tools folder). Add that folder to PATH or call it by full path.

The Basic install keeps **TCP/IP disabled**; local processes connect through
shared memory, which is all the API needs. Enable TCP on port 1433 in SQL Server
Configuration Manager only if you need remote database access.

### Why the 2022 install failed

winget distributes the original SQL Server 2022 bootstrapper
(`SQL2022-SSEI-Dev.exe` v16.2211.5693.3). Microsoft has since set the minimum
supported bootstrapper version to **16.2607.0.1**, so the installer aborts
before doing anything:

> "This version of the installer is no longer supported. Please download again
> from the download site."

winget surfaces this as exit code `3762504530` (`0xE0434352`). The log is at
`C:\Program Files\Microsoft SQL Server\160\SSEI\LogFiles\SSEI-Dev_*.txt`.
Nothing is wrong with Windows or the machine.

The proposal only specifies "Microsoft SQL Server (Entity Framework Core)" —
no version — so the project targets **SQL Server 2025 Developer** (free for
development, current release).

### Reinstall (if ever needed)

```powershell
winget install --id Microsoft.SQLServer.2025.Developer -e --silent `
  --accept-package-agreements --accept-source-agreements
```

Approve the UAC prompt; winget runs the supported silent Basic install
(`/ACTION=Install /quiet /IACCEPTSQLSERVERLICENSETERMS`). The engine takes
roughly 10–20 minutes to download and install.

If you use the GUI bootstrapper instead, choose **Basic** and accept the
default instance.

### SSMS (optional)

```powershell
winget install --id Microsoft.SQLServerManagementStudio -e
```

SSMS 21+ supports SQL Server 2025. SSMS is convenient for browsing tables but
is not required — `sqlcmd` and Swagger are enough for development.

### Create the database

```powershell
dotnet ef database update -p src/CampusKey.Infrastructure -s src/CampusKey.Api
```

The API auto-applies migrations in Development when the database is reachable.
It only seeds the two reference departments (Computer Science and Electrical
Engineering); it never creates users or passwords.

### First-run administrator setup

On a fresh database the Users table is empty and the app reports
`requiresSetup: true`. Create the first Super Admin in either of these ways:

1. Open <http://localhost:5173/setup> after starting the web app.
2. Run the helper:

   ```powershell
   .\scripts\setup-admin.ps1
   ```

3. Call the API directly:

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

`GET /api/v1/setup/status` reports whether setup is still required. The setup
endpoint returns `409 SETUP_ALREADY_COMPLETED` once any user exists, so it cannot be used
to add administrators later. Sign in as the Super Admin and open **Staff** to
create Department Admins, Exam Admins, Librarians, Lab Admins, Guards and SSC
officers. Staff accounts receive a one-time temporary password (emailed when an
address is supplied) and must change it at first sign-in. Students are created
by approving an admission or from the **Students** page.

## 2. Credential email (Gmail SMTP)

Admission approval and admin-created student accounts send the one-time
username/password to the student's email address. The API uses standard SMTP and
works with Gmail app passwords or any other SMTP provider. Without SMTP
configuration the account is still created and the credentials are shown to the
administrator, but `emailSent` is `false`.

### Gmail setup

1. Turn on **2-Step Verification** for the Gmail account.
2. Open **Google Account → Security → App passwords**.
3. Create an app password named `CampusKey`. Copy the 16-character password and
   remove the spaces Google displays.
4. Store the settings in `.env` at the repository root (gitignored):

```ini
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_ENABLE_SSL=true
SMTP_USERNAME=your.address@gmail.com
SMTP_PASSWORD=your16characterapppassword
SMTP_FROM_ADDRESS=your.address@gmail.com
SMTP_FROM_NAME=CampusKey
SMTP_TIMEOUT_SECONDS=15
```

Copy `.env.example` to `.env` first if the file does not exist. The API loads it
at startup (`DotEnvConfiguration`) and takes precedence over
`appsettings.Development.json`; real environment variables and .NET
user-secrets still override it. Restart the API after editing.

**Alternative:** the same values can live in .NET user-secrets, which are read
before `.env`. Either use the helper or set them one by one:

```powershell
# From the repository root
.\scripts\configure-smtp.ps1 -GmailAddress "your.address@gmail.com"
```

```powershell
dotnet user-secrets set "Smtp:Host" "smtp.gmail.com" --project src/CampusKey.Api
dotnet user-secrets set "Smtp:Port" "587" --project src/CampusKey.Api
dotnet user-secrets set "Smtp:EnableSsl" "true" --project src/CampusKey.Api
dotnet user-secrets set "Smtp:Username" "your.address@gmail.com" --project src/CampusKey.Api
dotnet user-secrets set "Smtp:Password" "your16charapppassword" --project src/CampusKey.Api
dotnet user-secrets set "Smtp:FromAddress" "your.address@gmail.com" --project src/CampusKey.Api
dotnet user-secrets set "Smtp:FromName" "CampusKey" --project src/CampusKey.Api
```

If the .NET SDK is unavailable, the helper writes the same values directly to
the API's user-secrets JSON file; the password still stays outside the
repository.

After configuring, send a test message to confirm the provider accepts the app
password before trying the admission flow:

```powershell
.\scripts\test-smtp.ps1 -To "student.address@example.edu"
```

The script prints which source (`user-secrets` or `.env`) supplied each value, so
a stale user-secret can never silently shadow `.env`.

`Smtp:Username` and `Smtp:FromAddress` must be the same Gmail address. Restart
the API after changing these values. Check the stored keys with:

```powershell
dotnet user-secrets list --project src/CampusKey.Api
```

Environment variables (`Smtp__Host`, `Smtp__Port`, `Smtp__Username`,
`Smtp__Password`, `Smtp__FromAddress`, and so on) override both user-secrets and
`.env`, and are useful for deployment. Never commit the app password.


### What the account holder receives

The email contains the username (the registration number for students), the
one-time temporary password, and a reminder that the password must be changed at
first sign-in. The same message is used when a Super Admin creates a staff
account. The password is never stored in plain text or logged. If delivery fails,
the approval or creation response still includes the credentials and the
web/mobile dialog tells the administrator to share them manually.

## 3. JDK 17 + Android Studio (React Native)

### Status: installed and verified

Installed with:

```powershell
winget install --id Microsoft.OpenJDK.17 -e --silent `
  --accept-package-agreements --accept-source-agreements
winget install --id Google.AndroidStudio -e --silent `
  --accept-package-agreements --accept-source-agreements
```

Approve the UAC prompts. The environment is configured as follows:

| Variable | Value |
| --- | --- |
| `JAVA_HOME` | `C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot` |
| `ANDROID_HOME` | `%LOCALAPPDATA%\Android\Sdk` |
| `ANDROID_SDK_ROOT` | `%LOCALAPPDATA%\Android\Sdk` |

The user PATH includes the JDK `bin`, `platform-tools` and
`cmdline-tools\latest\bin` directories.

React Native 0.88 in `mobile/android/build.gradle` requires:

| Setting | Value |
| --- | --- |
| `compileSdkVersion` | 37 |
| `targetSdkVersion` | 36 |
| `buildToolsVersion` | 37.0.0 |
| `minSdkVersion` | 24 |
| `ndkVersion` | 27.1.12297006 |

The Android SDK uses the versioned API 37 package name:

```powershell
sdkmanager --sdk_root="$env:LOCALAPPDATA\Android\Sdk" `
  "platform-tools" "platforms;android-37.0" `
  "build-tools;37.0.0" "ndk;27.1.12297006" "cmake;3.22.1"
```

Gradle also installs Build-Tools 36.0.0 automatically when a dependency needs
it. The SDK location is recorded in the machine-specific
`mobile/android/local.properties`:

```properties
sdk.dir=C:/Users/sohai/AppData/Local/Android/Sdk
```

### Build verification

```powershell
cd mobile/android
.\gradlew.bat :app:assembleDebug --console=plain
```

The first build took about 10 minutes (Gradle 9.4.1 download plus native
compilation) and produced:

```text
mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

The build used JDK 17.0.20.1. If Android Studio asks which Gradle JDK to use,
select `C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot`.

### Running on the emulator

Installed and verified:

- Android Emulator 37.2.12
- `system-images;android-37.0;google_apis;x86_64`
- AVD `CampusKey_Pixel_8_API_37` (Pixel 8, Android 17 / API 37, 4 cores, 2 GB RAM)
- Front camera mapped to `webcam0` (HP Wide Vision HD Camera)
- Back camera emulated
- WHPX hardware acceleration confirmed with `emulator -accel-check`

Start the emulator:

```powershell
emulator -avd CampusKey_Pixel_8_API_37
```

Or use **Android Studio → Device Manager**. Wait until `adb devices` shows:

```text
emulator-5554    device
```

On Android 17 the first launch asks for **nearby devices / local network**
access. Allow it so the app can reach `10.0.2.2:5253`. That address is already
set in `mobile/src/config.js`. Then run:

```powershell
cd mobile
npm run android
```

The emulator captures from the laptop webcam, so camera previews work. Final
face/liveness accuracy should still be checked on a physical phone before the
demo.

### Camera permissions (QR scanning)

The FYP-I scanner uses `react-native-camera-kit`. Permission is configured in
both native projects:

- Android: `android.permission.CAMERA` is declared in
  `mobile/android/app/src/main/AndroidManifest.xml`. `QrScanner.js` requests it
  at runtime on first use; if the user denies it, the scanner offers an **Open
  app settings** link.
- iOS: `NSCameraUsageDescription` is declared in
  `mobile/ios/CampusKeyMobile/Info.plist`. iOS shows the system prompt the first
  time the camera opens.

The web scanner uses `@zxing/browser` and the browser's own camera permission.
It only works on `http://localhost` (or an HTTPS origin); plain-HTTP LAN
addresses are treated as insecure by the browser. All scan screens include a
manual token field as a fallback.

The complete FYP-I walkthrough, including the QR and borrowing demo, is in
`docs/DEMO.md`.

### Running on a physical phone (optional)

1. Enable **Developer options** and **USB debugging** on the phone.
2. Connect it by USB and accept the RSA authorization prompt.
3. Confirm it appears in `adb devices`.
4. Change `mobile/src/config.js` to the PC's LAN address, for example
   `http://192.168.1.20:5253`, and allow port 5253 through Windows Firewall.
   The `10.0.2.2` address is emulator-only.

Then:

```powershell
cd mobile
npm run android
```

## 4. Face models (ONNX)

The face pipeline needs three model files in `face-models/`. They are not
committed to git. Download and verify them:

```powershell
pwsh scripts/fetch-face-models.ps1
```

| File | Model | Size | Purpose |
| --- | --- | --- | --- |
| `ultraface.onnx` | UltraFace RFB-320 | ~1.2 MB | Face detection |
| `antispoof.onnx` | MiniFASNetV2 | ~1.7 MB | Passive liveness |
| `facenet.onnx` | InsightFace `w600k_mbf` | ~13 MB | 512-D embedding |

Confirm readiness after starting the API:

```powershell
# Sign in as a student, then:
GET /api/v1/face/status     # engineReady should be true
```

If a file is missing the API still starts; `engineReady` is `false` and
registration returns a stable error until the models are present. Paths and
thresholds are configurable under `Face` in `appsettings.json` or user-secrets.

## 5. Python 3.11 (optional — model training/conversion only)

```powershell
winget install --id Python.Python.3.11 -e
```

Used only for ONNX model conversion and FAR/FRR evaluation scripts.

## Notes

- If `dotnet --version` reports "No .NET SDKs were found", the 8.0.426 SDK is a
  per-user install. Use it explicitly for this shell:
  `$env:PATH = "$env:USERPROFILE\.dotnet;$env:PATH"` (or call
  `%USERPROFILE%\.dotnet\dotnet.exe`). `C:\Program Files\dotnet` only has the
  host on this machine.
- If the emulator shows "Unable to load script" while Metro is running, start
  Metro on all interfaces (`npm start -- --host 0.0.0.0`) or set the debug
  server host to `localhost:8081` in the dev menu and keep
  `adb reverse tcp:8081 tcp:8081` active. The emulator otherwise tries
  `10.0.2.2:8081`, which can be blocked by the host firewall.
- npm 11.17 blocks the React Native CLI's template install
  (`EALLOWSCRIPTS`). The app was therefore scaffolded by applying
  `@react-native-community/template@0.88.0` manually; prefer
  `npx react-native ...` commands inside `mobile/` and avoid re-running
  `init` with this npm version.
- The revoked SQL Server 2022 bootstrapper is a Microsoft-side change; do not
  pin `Microsoft.SQLServer.2022.Developer` in winget until its manifest is
  refreshed upstream.
