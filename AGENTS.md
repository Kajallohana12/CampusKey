# CampusKey (DUID) — Master System Architecture & Architectural Memory

> **Universal Master Project Memory & Definitive Architectural Rulebook**  
> *CampusKey — Digital University ID (DUID) | SZABIST University Profile & Universal University Standard*  
> *Permanent memory across all sessions, turns, and agent instantiations.*

---

## 1. System Overview & Executive Identity
* **System Name:** CampusKey — Digital University ID (DUID)
* **Institutional Profile:** Universal institutional white-label standard (`UNIVERSITY`) across student mobile interfaces, web admin, and email templates.
* **Core Mission:** Proposal-aligned smart campus identity and peer-to-peer resource exchange platform. Replaces physical plastic ID cards with:
  1. High-security digital student ID card with live countdown security ribbon.
  2. Rotating cryptographic QR codes (refreshed every 60 seconds with HMAC-SHA256 signature).
  3. Local on-device / backend face biometric verification (RFB-320 detection, MiniFASNetV2 passive liveness, InsightFace 512-D embeddings).
  4. Campus Resource Exchange (Borrow & Lend) with 20 university/library essentials, 1-tap requests, physical condition photo uploads, full-screen inspection, and mandatory return deadline banners.
* **Codebase Workspaces:**
  * Primary Repository Root: `c:\Users\Kajal\Downloads\DUID-main\DUID-main`
  * Secondary Workspace: `c:\Users\Kajal\Downloads\DUID-main`

---

## 2. Codebase Topology & File Directory Manifest (270 Files)

```
CampusKey (DUID)
├── src/
│   ├── CampusKey.Api/ (25 files)
│   │   ├── Controllers/ (Admissions, Auth, Borrow, Cards, Dashboard, Departments, Face, Health, Setup, Staff, Students)
│   │   ├── Middleware/ (ExceptionHandlingMiddleware, PasswordChangeRequiredMiddleware)
│   │   ├── Configuration/ (DotEnvConfiguration)
│   │   ├── Serialization/ (UtcDateTimeJsonConverter)
│   │   ├── Authorization/ (Policies)
│   │   └── Program.cs
│   ├── CampusKey.Application/ (34 files)
│   │   ├── Abstractions/ (Repositories, BorrowRepositories, CardRepositories, DashboardRepositories, FaceRepositories, IEmailSender, IPasswordService, IQrCodeGenerator)
│   │   ├── Admissions/ (AdmissionDtos, AdmissionService)
│   │   ├── Auth/ (AuthDtos, IAuthService, TokenContracts, TwoFactorEmail)
│   │   ├── Borrow/ (BorrowDtos, BorrowService)
│   │   ├── Cards/ (CardDtos, CardService)
│   │   ├── Dashboard/ (DashboardDtos, DashboardService)
│   │   ├── Departments/ (DepartmentService)
│   │   ├── Face/ (FaceContracts, FaceDtos, FaceOptions, FaceService)
│   │   ├── Setup/ (SetupDtos, SetupService)
│   │   ├── Staff/ (StaffDtos, StaffAccountService)
│   │   ├── Students/ (StudentAccountDtos, StudentAccountService, AccountCredentialsEmail)
│   │   └── Common/ (AppException)
│   ├── CampusKey.Domain/ (11 files)
│   │   ├── Common/ (BaseEntity)
│   │   ├── Entities/ (Borrow, Exam, FaceAndCard, Identity, Lab, Library, Parking, SscAndReports)
│   │   └── Enums/ (Enums)
│   ├── CampusKey.Face/ (4 files)
│   │   ├── DecodedImage.cs
│   │   ├── FaceEngine.cs (RFB-320, MiniFASNetV2, InsightFace ArcFace)
│   │   └── FaceServiceCollectionExtensions.cs
│   └── CampusKey.Infrastructure/ (31 files)
│       ├── Persistence/ (CampusKeyDbContext, CampusKeyDbContextFactory)
│       ├── Persistence/Configurations/ (Borrow, Card, Exam, Identity, Lab, Library, Parking, Ssc)
│       ├── Persistence/Migrations/ (20261022222508_InitialCreate, 20261120170000_AddTwoFactorCodes, 20261121020000_AddBorrowOfferPhotoAndSchedule)
│       ├── Persistence/Repositories/ (BorrowRepositories, CardRepositories, DashboardRepository, FaceRepositories, Repositories)
│       ├── Email/ (SmtpEmailSender, SmtpOptions)
│       ├── Qr/ (QrCodeGenerator)
│       ├── Security/ (DataProtectionFaceEmbeddingProtector, JwtTokenService, PasswordService)
│       ├── Seed/ (DataSeeder)
│       └── DependencyInjection.cs
├── mobile/ (95 files)
│   ├── src/
│   │   ├── screens/ (HomeScreen, MyCardScreen, BorrowScreen, FaceScreen, ScanIdScreen, LoginScreen, ApplyScreen, AdmissionsScreen, StudentsScreen, CardRequestsScreen, ChangePasswordScreen, SplashScreen)
│   │   ├── components/ (UniversityDrawer, ScreenHeader, PrimaryButton, QrScanner, CredentialsModal, Field, Badge, Logo)
│   │   ├── api/ (client.js, storage.js)
│   │   ├── session/ (useSession.js)
│   │   ├── config.js, features.js, permissions.js, theme.js
│   ├── App.js, index.js, package.json
├── web/ (40 files)
│   ├── src/
│   │   ├── pages/ (DashboardPage, AdmissionsPage, StudentsPage, StaffPage, CardRequestsPage, BorrowPage, DepartmentsPage, FacePage, ScanIdPage, LoginPage, SetupPage, ChangePasswordPage, MyCardPage, ApplyPage)
│   │   ├── components/ (Layout, Modal, QrScanner)
│   │   ├── auth/ (AuthContext)
│   │   ├── api/ (client.js)
│   │   ├── features.js, index.css, main.jsx, App.jsx
├── face-models/ (5 files)
│   ├── ultraface.onnx (RFB-320 face detection)
│   ├── antispoof.onnx (MiniFASNetV2 passive liveness)
│   └── facenet.onnx (MobileFaceNet / ArcFace 512-D embeddings)
├── database/ (2 files)
│   └── Database scripts and schema documentation
├── scripts/ (15 files)
│   ├── dev.mjs (Main dev orchestrator: API + Web + Metro + ADB Reverse Proxy)
│   ├── reset-demo-data.ps1 (Restores verified campus demo database)
│   ├── configure-smtp.ps1, test-smtp.ps1 (Configures Gmail SMTP & tests delivery)
│   ├── smoke-cards.ps1 (Automated API test for card generation and QR rotation)
│   └── fetch-face-models.ps1, setup-admin.ps1, seed-demo.ps1, start-emulator.bat
└── tests/ (13 files)
    ├── CampusKey.UnitTests (AccountCredentialsEmailTests, ModelConfigurationTests)
    ├── CampusKey.IntegrationTests (UtcDateTimeJsonConverterTests)
    └── CampusKey.FaceTests (FaceEngineSmokeTests)
```

---

## 3. Database Schema & All 35 Entity DbSets

**Database Engine:** Microsoft SQL Server Developer 2025 (`Server=KAJAL-LOHANA\SQLEXPRESS;Database=CampusKeyDb;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=True`).

| DbSet | Entity | Module | Description & Key Fields |
|---|---|---|---|
| `Departments` | `Department` | Identity | `Id`, `Name`, `Code` (CS, BBA, EE), `IsActive` |
| `Users` | `User` | Identity | `Id`, `Username` (unique, immutable), `PasswordHash`, `Role` (0-7), `FullName`, `Email`, `Phone`, `DepartmentId`, `MustChangePassword`, `IsActive`, `FailedLoginCount`, `LockoutEndUtc` |
| `StudentProfiles` | `StudentProfile` | Identity | `Id`, `UserId` (FK), `RegNo` (e.g. `2380111`), `Program`, `Batch`, `DepartmentId`, `Semester`, `AdmissionDate`, `ProfilePhotoPath` |
| `StudentApplications` | `StudentApplication` | Identity | `Id`, `FullName`, `RegNo`, `Email`, `Phone`, `Program`, `Batch`, `DepartmentId`, `Status` (Pending=0, Approved=1, Rejected=2), `ReviewedByUserId`, `RejectionReason` |
| `RefreshTokens` | `RefreshToken` | Identity | `Id`, `UserId`, `FamilyId` (reuse detection), `TokenHash` (SHA-256), `ExpiresAtUtc`, `RevokedAtUtc`, `ReplacedByTokenHash` |
| `AuditLogs` | `AuditLog` | Identity | `Id`, `UserId`, `Action`, `Entity`, `EntityId`, `MetadataJson`, `IpAddress`, `CreatedAtUtc` |
| `Notifications` | `Notification` | Identity | `Id`, `UserId`, `Title`, `Body`, `Type` (0-5), `Link`, `IsRead`, `ReadAtUtc` |
| `SystemSettings` | `SystemSetting` | Core | Global key-value operational configuration |
| `TwoFactorCodes` | `TwoFactorCode` | Security | `Id`, `UserId`, `CodeHash` (SHA-256), `TwoFactorToken` (Guid), `ExpiresAtUtc` (10m), `UsedAtUtc`, `Attempts` |
| `DigitalCards` | `DigitalCard` | Identity Card | `Id`, `StudentUserId` (1-to-1), `CardNumber` (`CK-2026-TM6VQG8W`), `IssuedAtUtc`, `ExpiresAtUtc`, `Status` (0-2), `QrSecretProtected` (encrypted via Data Protection) |
| `CardRequests` | `CardRequest` | Identity Card | `Id`, `StudentUserId`, `Status` (Pending=0, Approved=1, Rejected=2), `ReviewedByUserId` (Unique filtered index on Pending) |
| `CardScanLogs` | `CardScanLog` | Audit & Verification | `Id`, `DigitalCardId`, `ScannedByUserId`, `Purpose` (Borrow=0, Library=1,2, Parking=3,4, Lab=5, Exam=6, Other=7), `ContextId`, `CreatedAtUtc` |
| `FaceEmbeddings` | `FaceEmbedding` | Face Biometrics | `Id`, `UserId`, `EmbeddingProtected` (Encrypted JSON of 512-D float array; raw image discarded), `ModelName`, `LivenessScore`, `ConsentAtUtc`, `IsActive` |
| `FaceVerificationAttempts` | `FaceVerificationAttempt` | Face Biometrics | `Id`, `UserId`, `Purpose` (0-3), `Success`, `CosineDistance`, `LivenessScore`, `FailureReason`, `CreatedAtUtc` |
| `FaceLivenessChallenges` | `FaceLivenessChallenge` | Face Biometrics | `Id`, `UserId`, `Nonce`, `ChallengeType`, `IssuedAtUtc`, `ExpiresAtUtc`, `CompletedAtUtc`, `IsUsed` |
| `BorrowPosts` | `BorrowPost` | Resource Exchange | `Id`, `OwnerUserId`, `Title`, `Description`, `Category`, `PresetKey`, `Status` (Open=0, Claimed=1, Completed=2, Cancelled=3), `CreatedAtUtc` |
| `BorrowOffers` | `BorrowOffer` | Resource Exchange | `Id`, `PostId`, `LenderUserId`, `Message`, `ItemPhoto` (base64 image URL), `AvailableFromUtc`, `ReturnDueUtc`, `Status` (Pending=0, Accepted=1, Declined=2, Withdrawn=3) |
| `BorrowHandovers` | `BorrowHandover` | Resource Exchange | `Id`, `PostId`, `OfferId`, `LenderUserId`, `BorrowerUserId`, `HandedOverAtUtc`, `DueAtUtc`, `ReturnedAtUtc`, `Status` (Active=0, Overdue=1, Returned=2), `BorrowerVerifiedVia` (`QrScan`) |
| `BorrowConditionPhotos` | `BorrowConditionPhoto` | Resource Exchange | `Id`, `HandoverId`, `Stage` (Handover=0, Return=1), `FilePath`, `FileSizeBytes`, `CapturedAtUtc`, `UploadedByUserId` |
| `BorrowOverdueReports` | `BorrowOverdueReport` | Resource Exchange | `Id`, `HandoverId`, `ThresholdMinutes` (30), `GeneratedAtUtc`, `MinutesOverdue`, `ReportHtml`, `NotifiedAtUtc`, `ResolvedAtUtc` |
| `ExamTerms` | `ExamTerm` | Extended Campus | `Id`, `Name`, `AcademicYear`, `StartDate`, `EndDate`, `IsActive` |
| `AdmitCardRequests` | `AdmitCardRequest` | Extended Campus | `Id`, `StudentUserId`, `ExamTermId`, `Status` |
| `AdmitCards` | `AdmitCard` | Extended Campus | `Id`, `StudentUserId`, `ExamTermId`, `CardNumber`, `ClearanceStatus`, `IssuedAtUtc` |
| `DigitalSignatures` | `DigitalSignature` | Security | Cryptographic digital signatures for verified examination admit cards |
| `Books` | `Book` | Library | `Id`, `Title`, `Author`, `Isbn`, `Publisher`, `Category`, `TotalCopies` |
| `BookCopies` | `BookCopy` | Library | `Id`, `BookId`, `Barcode`, `Status` (Available, Issued, Maintenance) |
| `BookLoans` | `BookLoan` | Library | `Id`, `BookCopyId`, `BorrowerUserId`, `IssuedAtUtc`, `DueAtUtc`, `ReturnedAtUtc`, `FineAmount`, `FinePaid`, `Status` |
| `Labs` | `Lab` | Lab Access | `Id`, `Name`, `RoomNumber`, `Capacity`, `IsActive` |
| `LabAdminAssignments` | `LabAdminAssignment` | Lab Access | `Id`, `LabId`, `AdminUserId`, `AssignedAtUtc` |
| `LabStaticPasswords` | `LabStaticPassword` | Lab Access | Encrypted station passwords |
| `LabPasswordRequests` | `LabPasswordRequest` | Lab Access | Ephemeral lab access requests and OTPs |
| `ParkingLots` | `ParkingLot` | Parking | `Id`, `Name`, `TotalCapacity`, `OccupiedSpots`, `IsActive` |
| `Vehicles` | `Vehicle` | Parking | `Id`, `OwnerUserId`, `PlateNumber`, `VehicleType`, `RegisteredAtUtc` |
| `ParkingSessions` | `ParkingSession` | Parking | `Id`, `VehicleId`, `LotId`, `EntryAtUtc`, `ExitAtUtc`, `Status` (Inside=0, Exited=1) |
| `SportsEquipments` | `SportsEquipment` | SSC | `Id`, `Name`, `Category`, `TotalQuantity`, `AvailableQuantity` |
| `SportsEquipmentLoans` | `SportsEquipmentLoan` | SSC | `Id`, `EquipmentId`, `BorrowerUserId`, `IssuedAtUtc`, `DueAtUtc`, `ReturnedAtUtc` |
| `GeneratedReports` | `GeneratedReport` | Reporting | `Id`, `ReportType`, `GeneratedByUserId`, `ParametersJson`, `FileUrl`, `GeneratedAtUtc` |

---

## 4. Complete Catalog of 34 API Endpoints

### Admissions (`api/v1/admissions`)
* `POST /api/v1/admissions`: Submit public admission application.
* `GET /api/v1/admissions`: List all admission applications (Admin).
* `POST /api/v1/admissions/{id}/approve`: Approve admission (creates Student User with `MustChangePassword = true`, dispatches welcome credentials email).
* `POST /api/v1/admissions/{id}/reject`: Reject admission with reason.

### Authentication & 2FA (`api/v1/auth`)
* `POST /api/v1/auth/login`: Authenticate with username/password. Returns `{ requiresTwoFactor: true, twoFactorToken, maskedEmail }`. Dispatches 6-digit OTP via SMTP.
* `POST /api/v1/auth/verify-2fa`: Validates SHA-256 OTP hash and returns `{ accessToken, refreshToken, user }`.
* `POST /api/v1/auth/resend-2fa`: Regenerates OTP and re-dispatches security email.
* `POST /api/v1/auth/refresh`: Rotates JWT access and refresh token family.
* `POST /api/v1/auth/logout`: Revokes refresh token.
* `GET /api/v1/auth/me`: Retrieves authenticated user profile and permissions.
* `POST /api/v1/auth/change-password`: Changes password and clears `MustChangePassword` flag.

### Borrow & Lend (`api/v1/borrow`)
* `GET /api/v1/borrow/posts`: List open resource requests (supports category filtering).
* `GET /api/v1/borrow/posts/me`: List current user's posted requests.
* `GET /api/v1/borrow/posts/{id}`: Get single request details with offers.
* `POST /api/v1/borrow/posts`: Create new item request (from 20 essentials or custom).
* `GET /api/v1/borrow/posts/{id}/offers`: List peer offers for a post.
* `POST /api/v1/borrow/posts/{id}/offers`: Submit peer lending offer with condition photo and return deadline.
* `POST /api/v1/borrow/offers/{id}/accept`: Accept offer (transitions post to `Claimed`, declines other pending offers).
* `GET /api/v1/borrow/offers/me`: List all offers submitted by the current user.
* `POST /api/v1/borrow/offers/{id}/decline`: Decline an offer.
* `POST /api/v1/borrow/handovers`: Confirm physical handover via QR scan verification.
* `GET /api/v1/borrow/handovers/me`: List user's active and historical handovers.

### Digital Cards (`api/v1/cards`)
* `POST /api/v1/cards/requests`: Submit application for new digital student ID card.
* `GET /api/v1/cards/requests/me`: Get status of user's card request.
* `GET /api/v1/cards/requests`: List pending card requests (Admin).
* `POST /api/v1/cards/requests/{id}/approve`: Approve card issuance, generate card serial, and create `DigitalCard`.
* `POST /api/v1/cards/requests/{id}/reject`: Reject card issuance.
* `GET /api/v1/cards/me`: Retrieve current active student card data.
* `GET /api/v1/cards/me/qr`: Generate live rotating signed HMAC-SHA256 QR payload.
* `POST /api/v1/cards/scan`: Scan and cryptographically verify student QR code.
* `POST /api/v1/cards/{id}/revoke`: Administratively revoke compromised card.

### Face Biometrics (`api/v1/face`)
* `GET /api/v1/face/status`: Check whether current user has enrolled face biometrics.
* `GET /api/v1/face/attempts`: Audit log of face verification attempts.
* `POST /api/v1/face/challenge`: Issue anti-spoofing challenge nonce.
* `POST /api/v1/face/register`: Detect face, verify liveness, extract 512-D embedding, encrypt, and store.
* `POST /api/v1/face/verify`: Match camera capture against encrypted 512-D embedding via cosine similarity.

### Staff, Students, Departments & System
* `GET /api/v1/dashboard`: Campus KPIs (cards, borrows, scans, admissions).
* `GET /api/v1/departments` & `GET /api/v1/departments/all`: Department directories.
* `POST /api/v1/departments`: Create new department.
* `GET /api/v1/staff`: List staff accounts (Admin).
* `POST /api/v1/staff`: Create new staff user with specific role.
* `POST /api/v1/staff/{id}/status`: Toggle active status of staff account.
* `GET /api/v1/students`: List student directory.
* `POST /api/v1/students`: Directly provision student account.
* `GET /api/v1/setup/status` & `POST /api/v1/setup`: System initialization wizard.
* `GET /health/live`, `GET /health/ready`, `GET /health/face`: Health check endpoints.

---

## 5. Face AI Inference Pipeline (`src/CampusKey.Face/FaceEngine.cs`)

1. **UltraFace-RFB-320 Face Detector (`face-models/ultraface.onnx`):**
   * Input: `[1, 3, 240, 320]` float RGB normalized tensor `(pixel - 127.0) / 128.0`.
   * Inference: Bounding box regression + confidence scores.
   * Parameters: Confidence threshold $\ge 0.50$ (calibrated for indoor room webcam lighting), NMS IoU threshold $= 0.35$.
2. **MiniFASNetV2 Anti-Spoofing & Liveness (`face-models/antispoof.onnx`):**
   * Input: `[1, 3, 80, 80]` cropped face region with 1.2x scale expansion.
   * Inference: Multi-class classification (Real Face vs. Screen / Paper Printout).
   * Liveness Threshold: $\ge 0.35$ (calibrated from 0.60 so real webcam selfies reliably pass under normal indoor lighting while strictly blocking 2D printouts $< 0.15$).
3. **InsightFace MobileFaceNet / ArcFace Feature Extractor (`face-models/facenet.onnx`):**
   * Input: `[1, 3, 112, 112]` aligned facial crop.
   * Output: 512-dimensional normalized float embedding vector.
   * Comparison Metric: Cosine distance $d = 1.0 - (\vec{u} \cdot \vec{v})$.
   * Verification Threshold: $d \le 0.45$ (Cosine similarity $\ge 0.55$).
4. **Data Protection Security & Diagnostics:**
   * Raw facial images are processed purely in-memory and immediately destroyed.
   * 512-D float vectors are serialized to JSON and encrypted using ASP.NET Core `IDataProtector` before persisting in SQL Server (`FaceEmbeddings` table).
   * Diagnostic Health Check (`GET /health/face`) returns live engine state, model names (`UltraFace-RFB-320`, `MiniFASNetV2`, `InsightFace-w600k_mbf`), and readiness flags.
   * Student Mobile Interface (`FaceScreen.js`) provides high-contrast executive summary card, single-use anti-replay challenge nonces, dual capture options (Native Front Camera + System Photo Library picker), and vibrant emerald verification cards (`#F0FDF4` / `#10B981`) upon match.
5. **Emulator & Hardware Acceleration Environment:**
   * Pixel 8 API 37 AVD configured with `hw.gpu.enabled=yes`, `hw.gpu.mode=auto` (utilizing NVIDIA GeForce RTX 5050 Laptop GPU via ANGLE / DirectX), 4096MB RAM, and 512MB VM heap.
   * Camera input wired to host **HP Wide Vision HD Camera (`webcam0`)** for real-time video capture without lag or delay.
   * Zero-config launcher: `npm run android` invokes `mobile/scripts/launch.mjs` to auto-boot the emulator, configure reverse ports (8081 Metro, 5253 API), and launch CampusKey.

---

## 6. Cryptography, Tokens & Security

* **Rotating QR Code Protocol:**
  * Payload Format: `CK1.{cardId}.{unixTimestampUtc}.{nonce}.{hmacSha256Signature}`.
  * Secret Key: Per-card cryptographic secret encrypted in database via Data Protection (`QrSecretProtected`).
  * Rotation Cycle: 60 seconds with strict replay prevention.
* **Two-Factor Authentication (2FA) & Credential Emails:**
  * Official SZABIST University brand header with crest emblem 'U' and executive gradient bar (`#0A2A66` -> `#1D5FE0`).
  * Individual monospace digit tiles for OTP code (`[2] [6] [7] [3] [6] [3]`) with 10-minute expiry pill.
  * Explicit FYP Evaluation Panel Showcase Box:
    - Student Developer: Kajal Lohana (Reg: 2380111) · BS Computer Science
    - Faculty of Computing & Engineering · SZABIST University
    - Architecture: CampusKey (DUID) — ASP.NET Core 8 & SQL Server Enterprise
* **Two-Factor Authentication (2FA):**
  * 6-digit random numeric OTP.
  * SHA-256 hash stored in `TwoFactorCodes` (10-minute validity, single-use, max attempts counter).
  * HTML email delivered via MailKit / Gmail SMTP.
* **Password Security:**
  * Salted BCrypt hashing with configurable work factor.
  * First-time login enforcement: `MustChangePassword = true` triggers `PasswordChangeRequiredMiddleware`, blocking all routes except password change and logout.
* **JWT Access & Refresh Tokens:**
  * Access Token: 60-minute lifetime signed with 256-bit secret.
  * Refresh Token: 30-day lifetime with family-based reuse detection (if a previously consumed token is presented, the entire family is immediately revoked).

---

## 7. The 20 Campus & Library Essentials

The 20 essentials in `CAMPUS_PRESETS` (`BorrowScreen.js`) are arranged as an interleaved cross-campus mix so that **`All (20)`** presents a diverse multi-category selection on first load, while the category filter pills isolate exact toolsets:

| # | Item Name | Category | Preset Key | Badge Tag |
|---|:---|:---|:---|:---|
| 1 | Scientific Calculator (Casio FX-991EX) | Electronics | `calculator` | `Library & Exam` |
| 2 | Highlighters & Sticky Index Tabs | Stationery | `highlighters` | `Exam Revision` |
| 3 | Wireless Optical Mouse & USB Dongle | Accessories | `mouse` | `Computer Lab` |
| 4 | Course Textbook / Reference Book | Books | `textbook` | `Library Study` |
| 5 | Insulated Stainless Steel Water Bottle | Daily Essentials | `bottle` | `All-Day Study` |
| 6 | Laptop Charger (Type-C / 65W) | Electronics | `charger` | `Battery Low` |
| 7 | Heavy-Duty Stapler & 2-Hole Punch | Stationery | `stapler` | `Assignment Deadline` |
| 8 | USB-C Hub / HDMI Display Adapter | Accessories | `dongle` | `Presentation` |
| 9 | White Lab Coat & Safety Goggles | Lab Kit | `labcoat` | `Practical Lab` |
| 10 | Compact Windproof Campus Umbrella | Daily Essentials | `umbrella` | `Campus Commute` |
| 11 | USB 3.0 Flash Drive (32GB / Fast) | Electronics | `flashdrive` | `Print Shop & Lab` |
| 12 | Hardboard Exam Writing Clipboard | Stationery | `clipboard` | `Midterm & Final Exam` |
| 13 | Noise-Cancelling Headphones | Accessories | `headphones` | `Silent Zone` |
| 14 | Power Bank & Fast Charging Cable | Electronics | `powerbank` | `Campus Study` |
| 15 | Engineering Geometry / Drafting Set | Stationery | `geometry` | `Technical Drawing` |
| 16 | Anti-Glare Blue Light Screen Glasses | Accessories | `glasses` | `Coding & Research` |
| 17 | Power Strip & Extension Board | Electronics | `powerstrip` | `Group Study Table` |
| 18 | Spiral Lecture Notebook & Sticky Tabs | Stationery | `notebook` | `Lecture Notes` |
| 19 | Wireless Presentation Clicker | Electronics | `presenter` | `FYP / Thesis Defense` |
| 20 | Active Touch Screen Stylus Pen | Electronics | `stylus` | `Digital Note-Taking` |

* **Filter Pills:** `All (20)`, `Electronics (7)`, `Stationery (5)`, `Accessories (4)`, `Daily Essentials (2)`, `Lab & Books (2)`.
* **Dynamic Header Labels:**
  * `All (20)`: `Library & Campus Essentials` · `Quick Request Common Items` · `20 essentials`
  * `Electronics (7)`: `Electronics Category` · `Electronics (7 items)` · `7 items`
  * `Stationery (5)`: `Stationery Category` · `Stationery (5 items)` · `5 items`
* **Dynamic Request Feed Filtering:** The list below the carousel matches the active category pill, displaying a clean empty state with a `Show All Requests (n)` button if no requests exist for that category.

---

## 8. Mobile & Web UI/UX Design System

### A. Color Palette (`mobile/src/theme.js` & `web/src/index.css`)
```javascript
export const colors = {
  navy: '#0A2A66',       // Deep primary executive navy
  navySoft: '#103A82',   // Secondary header navy
  blue: '#1D5FE0',       // Vibrant active brand blue
  blueDark: '#1749B8',   // Pressed button / active state
  blueSoft: '#EDF3FE',   // Subtle blue pill background
  sky: '#6C9BF2',        // Accent light blue
  bg: '#F5F8FD',         // Page slate background
  card: '#FFFFFF',       // Clean card surface
  text: '#0B1B33',       // High-contrast slate charcoal
  muted: '#5B6B85',      // Subtitle & secondary metadata
  line: '#E3EAF4',       // 1px border divider
  lineSoft: '#EFF3FA',   // Soft container border
  danger: '#B42318',     // Error state
  dangerBg: '#FDECEA',   // Error container
  success: '#146C4E',    // Verified success green
  successBg: '#E7F6EF',  // Success badge background
  warning: '#8A5A00',    // Amber alert text
  warningBg: '#FFF6E0',  // Amber deadline container
};
```

### B. Core UI/UX Rules
1. **Universal Institutional Standard (`UNIVERSITY`):** Neutral, executive university branding across student screens and web admin with dual-gradient crest emblem `U` and gold/azure micro-tags (`UNIVERSITY · DUID`). All branding reads "UNIVERSITY" (no institutional names).
2. **Top-Left Menu Trigger (`☰`):** Side menu trigger is strictly on the header left of `HomeScreen.js`, opening `UniversityDrawer.js`.
3. **Clutter-Free Front Page:** 3 balanced quick actions (`Digital ID`, `Borrow & Lend`, `Face Passkey`). Activity timeline lives in the drawer.
4. **Clean Screen (No Dev Banners):** `mobile/index.js` suppresses LogBox toasts via `LogBox.ignoreAllLogs(true)` and muted `console.warn`.
5. **Fixed Bottom Action Buttons:** Modal sheets anchor action buttons (`Send lending offer`, `Cancel`) fixed at the bottom with `<ScrollView style={{flexShrink: 1}}>`.
6. **Condition Photos & Full-Screen Preview:** Uploaded item condition photos render with `borderRadius: 12`, `1px #E2E8F0`, and interactive `🔍 Tap to enlarge` full-screen modal with darkened backdrop (`rgba(0,0,0,0.92)`).
7. **Mandatory Return Deadline Banner:** Amber container `#FFF6E0` with deep amber text `#8A5A00`: `⏰ YOU MUST RETURN BACK BY: [Date/Time]`.
8. **Academic FYP Engineering Showcase Cards:** Prominently rendered on Web Sidebar (`Layout.jsx`), Web Dashboard Footer (`DashboardPage.jsx`), Mobile Home Feed (`HomeScreen.js`), and Auth Screens (`LoginPage.jsx`), explicitly stating:
   - Developer: **Kajal Lohana (Reg: 2380111)** · BS Computer Science
   - Faculty of Computing & Engineering · SZABIST University
   - Tech Stack: *ASP.NET Core 8 · SQL Server 2025 · React 19 · React Native 0.88 · Biometric Face AI*
9. **Physical Smart Card Aesthetics:** Digital ID card displays golden EMV Smart Chip graphic (`[===]`), animated holographic security ribbon, `📡 NFC / QR SMART PASS` indicator, rotating HMAC-SHA256 QR code, and countdown timer.
10. **Live Telemetry Dot:** Pulsing emerald dot indicating `System Operational · SQL Server 2025 · API :5253`.

---

## 9. Permanent Operational Runbook

| Operation | Command / Procedure |
| :--- | :--- |
| **Backend Build (.NET 11 Preview)** | `$env:DOTNET_CLI_DO_NOT_USE_MSBUILD_SERVER="1"; $env:DOTNET_CLI_TELEMETRY_OPTOUT="1"; dotnet build src/CampusKey.Api/CampusKey.Api.csproj --no-restore -m:1 -nodereuse:false` |
| **Backend Run** | `Set-Location src/CampusKey.Api; dotnet bin\Debug\net8.0\CampusKey.Api.dll` (listening on `http://0.0.0.0:5253`) |
| **Full Dev Stack Orchestrator** | `node scripts/dev.mjs` (simultaneously runs API on 5253, Web Admin Vite on 5173, Metro Bundler on 8081, and ADB reverse proxy) |
| **Mobile App & Emulator Launcher** | `npm run android` in `mobile/` or root (runs `mobile/scripts/launch.mjs`: auto-boots Pixel 8 with host GPU & webcam0, maps reverse ports 8081 & 5253, and starts app) |
| **Start Android Emulator** | `.\scripts\start-emulator.bat` (boots Pixel 8 with `-gpu host -camera-front webcam0 -camera-back webcam0`) |
| **Reverse Proxy (Android)** | `adb reverse tcp:8081 tcp:8081; adb reverse tcp:5253 tcp:5253` |
| **Windows ADB Screenshot** | `cmd.exe /c "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe exec-out screencap -p > %TEMP%\screen.png && copy /Y %TEMP%\screen.png <path>"` |
| **Reset Demo Database** | `powershell -ExecutionPolicy Bypass -File scripts/reset-demo-data.ps1` |
| **Configure Gmail SMTP** | `powershell -ExecutionPolicy Bypass -File scripts/configure-smtp.ps1` |
| **Test SMTP Delivery** | `powershell -ExecutionPolicy Bypass -File scripts/test-smtp.ps1` |
| **Automated Card Smoke Test** | `powershell -ExecutionPolicy Bypass -File scripts/smoke-cards.ps1` |
| **Web Admin Smoke Test** | `node scripts/web-smoke.mjs` |
