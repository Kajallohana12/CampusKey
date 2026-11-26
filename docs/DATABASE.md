# CampusKey — SQL Server Database Design

Database: **Microsoft SQL Server 2025 Developer** (`CampusKeyDb`) via **EF Core 8**.
SQL Server 2022+ works identically (the schema uses no version-specific features).
Code-first migrations only; no manual schema drift.

## Conventions

- `uniqueidentifier` primary keys, default `NEWSEQUENTIALID()`.
- `datetime2` UTC timestamps suffixed `Utc`; `DateOnly`/`TimeOnly` for exam
  dates and times.
- `rowversion` concurrency tokens on mutable workflow tables.
- Enums stored as strings; validated in the application.
- `decimal(10,2)` for fines.
- Soft state via `IsActive`/status columns; no destructive deletes for audited
  records.
- Filtered unique indexes enforce "one active" rules.
- All privileged actions recorded in `AuditLogs`.

## Tables

The current schema has **37 tables**. Identity, admissions, digital card, scan
logs and borrow tables are implemented; the exam, library, lab, parking, SSC and
report tables exist for FYP-II.

### Identity, onboarding and platform

| Table | Key columns | Rules |
| --- | --- | --- |
| `Departments` | Id, Name, Code, IsActive | Name/Code unique |
| `Users` | Id, Username, PasswordHash, Role, FullName, Email, Phone, DepartmentId, MustChangePassword, IsActive, FailedLoginCount, LockoutEndUtc, LastLoginAtUtc, RowVersion | Username unique and immutable |
| `StudentProfiles` | Id, UserId, RegNo, Program, Batch, DepartmentId, Semester, AdmissionDate, ProfilePhotoPath | UserId/RegNo unique; optional encrypted portrait |
| `StudentApplications` | Id, FullName, RegNo, Email, Phone, Program, Batch, DepartmentId, Status, ReviewedByUserId, ReviewedAtUtc, RejectionReason | Public data entry; approval creates account |
| `RefreshTokens` | Id, UserId, FamilyId, TokenHash, ExpiresAtUtc, RevokedAtUtc, ReplacedByTokenHash, CreatedByIp, UserAgent | Hash only; rotation and reuse detection |
| `AuditLogs` | Id, UserId, Action, Entity, EntityId, MetadataJson, IpAddress, UserAgent, CreatedAtUtc | Append-only |
| `Notifications` | Id, UserId, Title, Body, Type, Link, IsRead, ReadAtUtc, CreatedAtUtc | In-app notifications |
| `SystemSettings` | Key, Value, Description, UpdatedAtUtc | Thresholds and configuration |

### Face and digital card

| Table | Key columns | Rules |
| --- | --- | --- |
| `CardRequests` | Id, StudentUserId, Status, CreatedAtUtc, ReviewedByUserId, ReviewedAtUtc, RejectionReason | One Pending per student (filtered unique) |
| `DigitalCards` | Id, StudentUserId, CardNumber, IssuedAtUtc, ExpiresAtUtc, Status, RevokedAtUtc, RevocationReason, QrSecretProtected, RowVersion | One card per student; `QrSecretProtected` is a SHA-256 hash of a random 32-byte secret and is never returned |
| `CardScanLogs` | Id, DigitalCardId, ScannedByUserId, Purpose, ContextId, IpAddress, CreatedAtUtc | Every scan logged |
| `FaceEmbeddings` | Id, UserId, EmbeddingProtected, ModelName, ModelVersion, LivenessScore, QualityScore, ConsentAtUtc, ConsentVersion, IsActive, RegisteredAtUtc | Implemented (v1); one active embedding per user (filtered unique); Data-Protection-encrypted JSON |
| `FaceVerificationAttempts` | Id, UserId, Purpose, Success, CosineDistance, LivenessScore, FailureReason, IpAddress, DeviceInfo, CreatedAtUtc | Implemented (v1); every attempt audited; five failures in ten minutes locks for ten minutes |
| `FaceLivenessChallenges` | Id, UserId, Nonce, ChallengeType, IssuedAtUtc, ExpiresAtUtc, CompletedAtUtc, Status | Implemented (v1); one-time nonce, three-minute expiry, replay prevention |

### Borrow

| Table | Key columns | Rules |
| --- | --- | --- |
| `BorrowPosts` | Id, OwnerUserId, Title, Description, Category, Status, CreatedAtUtc, UpdatedAtUtc, RowVersion | Open → Claimed → Completed/Cancelled |
| `BorrowOffers` | Id, PostId, LenderUserId, Message, Status, CreatedAtUtc, RespondedAtUtc | Unique PostId + LenderUserId |
| `BorrowHandovers` | Id, PostId, OfferId, LenderUserId, BorrowerUserId, HandedOverAtUtc, DueAtUtc, ReturnedAtUtc, Status, BorrowerVerifiedVia, BorrowerScanLogId, HandoverNotes, ReturnNotes, RowVersion | One handover per accepted offer |
| `BorrowConditionPhotos` | Id, HandoverId, Stage, FilePath, ContentType, FileSizeBytes, SortOrder, CapturedAtUtc, UploadedByUserId | 3–4 at handover; 1–4 at return |
| `BorrowOverdueReports` | Id, HandoverId, ThresholdMinutes, GeneratedAtUtc, MinutesOverdue, ReportHtml, NotifiedAtUtc, ResolvedAtUtc | Unique HandoverId + ThresholdMinutes (default 30) |

### Exam

| Table | Key columns | Rules |
| --- | --- | --- |
| `ExamTerms` | Id, Name, AcademicYear, StartDate, EndDate, IsActive | One active term |
| `AdmitCardRequests` | Id, StudentUserId, ExamTermId, Status, RequestedAtUtc, ReviewedByUserId, ReviewedAtUtc, RejectionReason, ExamDate, StartTime, Room, SeatNo, Instructions | Unique StudentUserId + ExamTermId |
| `AdmitCards` | Id, RequestId, StudentUserId, ExamTermId, CardNumber, SignatureId, IssuedAtUtc, HtmlHash, IsActive, RowVersion | One card per approved request |
| `DigitalSignatures` | Id, Name, SignatoryName, Designation, ImagePath, ImageHash, IsActive, CreatedByUserId, CreatedAtUtc, UpdatedAtUtc | Changeable by Exam Admin |

### Library

| Table | Key columns | Rules |
| --- | --- | --- |
| `Books` | Id, ISBN, Title, Author, Publisher, Category, ShelfLocation, TotalCopies, AvailableCopies, RowVersion | AvailableCopies ≥ 0 |
| `BookCopies` | Id, BookId, Barcode, Status, Condition | Barcode unique |
| `BookLoans` | Id, BookCopyId, StudentUserId, IssuedByUserId, IssuedAtUtc, DueAtUtc, ReturnedAtUtc, ReturnedToUserId, Status, FineAmount, FinePaid, PaidAtUtc, Notes | One active loan per copy (filtered unique) |

### Lab

| Table | Key columns | Rules |
| --- | --- | --- |
| `Labs` | Id, Name, Code, Room, IsActive | Code unique |
| `LabAdminAssignments` | LabId, UserId, AssignedAtUtc | Composite PK |
| `LabStaticPasswords` | Id, LabId, Label, PasswordProtected, IsActive | Encrypted; dropdown shows label only |
| `LabPasswordRequests` | Id, StudentUserId, LabId, Reason, Status, RequestedAtUtc, HandledByUserId, HandledAtUtc, StaticPasswordId, AdminNotes, RejectionReason, DeliveredAtUtc, RowVersion | Only assigned lab admin completes |

### Parking

| Table | Key columns | Rules |
| --- | --- | --- |
| `ParkingLots` | Id, Name, Capacity, IsActive | |
| `Vehicles` | Id, StudentUserId, RegistrationNumber, MakeModel, Color, IsActive | RegistrationNumber unique |
| `ParkingSessions` | Id, StudentUserId, VehicleId, ParkingLotId, CheckInAtUtc, CheckOutAtUtc, CheckInByUserId, CheckOutByUserId, Status, RowVersion | One active session per vehicle (filtered unique) |

### SSC and reports

| Table | Key columns | Rules |
| --- | --- | --- |
| `SportsEquipment` | Id, Name, Code, TotalQuantity, AvailableQuantity, Condition, IsActive | Code unique |
| `SportsEquipmentLoans` | Id, EquipmentId, StudentUserId, IssuedByUserId, Quantity, IssuedAtUtc, DueAtUtc, ReturnedAtUtc, ReturnedToUserId, Status, Notes | Quantity > 0 |
| `GeneratedReports` | Id, Type, Format, PeriodStartUtc, PeriodEndUtc, GeneratedByUserId, FilePath, CreatedAtUtc | Automatic and manual reports |

## Key indexes

- Unique: `Users.Username`, `StudentProfiles.RegNo`, `DigitalCards.CardNumber`,
  `BookCopies.Barcode`, `Vehicles.RegistrationNumber`.
- Filtered unique: pending card request per student; active face embedding per
  user; active book loan per copy; active parking session per vehicle.
- Composite unique: `AdmitCardRequests(StudentUserId, ExamTermId)`,
  `BorrowOffers(PostId, LenderUserId)`,
  `BorrowOverdueReports(HandoverId, ThresholdMinutes)`.
- Queue indexes on status/date columns for applications, card requests,
  handovers, loans, lab requests, parking sessions and notifications.

## Migrations

```bash
dotnet ef migrations add InitialIdentity \
  -p src/CampusKey.Infrastructure -s src/CampusKey.Api
dotnet ef database update \
  -p src/CampusKey.Infrastructure -s src/CampusKey.Api
```

Development connection string (Windows auth):

```
Server=localhost;Database=CampusKeyDb;Trusted_Connection=True;
TrustServerCertificate=True;MultipleActiveResultSets=True
```

Store secrets with `dotnet user-secrets`, never in `appsettings.json`.
