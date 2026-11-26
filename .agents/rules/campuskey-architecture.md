# CampusKey Architecture & Data Model Rules

## 1. Core Projects & Responsibilities
- CampusKey.Domain: Entities, enums, domain validations. Zero references to Infrastructure, Face, or Web API.
- CampusKey.Application: Application interfaces (IAuthService, IBorrowService, ICardService, IFaceService, IDashboardService, etc.), DTOs, and Business logic.
- CampusKey.Infrastructure: EF Core DbContext (35 DbSets), Repositories, SMTP Email Sender (MailKit), DataProtection Face Protector, QR Code generator, PasswordService (BCrypt).
- CampusKey.Face: ONNX Runtime face inference engine (RFB-320 detection, MiniFASNetV2 liveness, InsightFace MobileFaceNet / ArcFace 512-D embeddings).
- CampusKey.Api: Controllers (34 endpoints), Middleware, JWT bearer configuration, program startup.
- mobile: React Native 0.88 student mobile app (JavaScript, 12 screens, 8 components).
- web: React 19 + Vite + Tailwind CSS admin panel (JavaScript, 13 pages).

## 2. Database Rules & Configuration
- Database Engine: Microsoft SQL Server 2025 Developer instance (Server=KAJAL-LOHANA\SQLEXPRESS;Database=CampusKeyDb;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=True).
- Connection string: Parsed at startup from .env via DotEnvConfiguration.
- Primary Keys: Always Guid with NEWID() default.
- Timestamps: Always DateTime stored in UTC (CreatedAtUtc, UpdatedAtUtc, ExpiresAtUtc, AvailableFromUtc, ReturnDueUtc).
- Migrations: Applied via EF Core (InitialCreate, AddTwoFactorCodes, AddBorrowOfferPhotoAndSchedule).

## 3. Borrow & Lend Lifecycle & Domain Rules
1. Student creates a request (BorrowPost) with status Open.
2. Other students submit BorrowOffers with mandatory AvailableFromUtc, ReturnDueUtc, and optional ItemPhoto.
3. When the post owner accepts an offer:
   - The accepted offer transitions to Accepted.
   - All other pending offers on the post transition to Declined.
   - The post transitions to Claimed.
4. Physical item exchange (BorrowHandover):
   - Lender scans the borrower's rotating signed QR code (CK1....) using the device camera.
   - Borrower's identity is verified via HMAC signature and active card check.
   - Handover is recorded with DueAtUtc.
5. Return:
   - When returned, lender confirms and sets ReturnedAtUtc.
   - Overdue background detection flags handovers where Now > DueAtUtc and generates overdue audit reports.

## 4. Cryptographic Security & Biometrics
- Rotating QR Code: Refreshed every 60 seconds with HMAC-SHA256 signature using card's protected secret (CK1.{cardId}.{timestamp}.{nonce}.{sig}).
- Face Biometrics: 
  - UltraFace-RFB-320 detection (confidence >= 0.70).
  - MiniFASNetV2 passive anti-spoofing (livenessScore >= threshold).
  - InsightFace 512-D embedding extraction (cosine distance threshold <= 0.35 / similarity >= 0.65).
  - Raw images are never stored; 512-D float vectors are serialized to JSON and encrypted using ASP.NET Core IDataProtector.
- Authentication & 2FA:
  - 6-digit OTP stored as SHA-256 hash in TwoFactorCodes (10-minute lifetime).
  - Minimalist enterprise HTML security email dispatched via MailKit / SMTP.
  - JWT Access token (60 min) + Refresh token (30 days) with family-based reuse detection.
