# CampusKey - implemented ERD

Generated from the SQL Server schema (`CampusKeyDb`). Every primary key is a `uniqueidentifier` (GUID).

```mermaid
erDiagram
  AdmitCardRequests {
    uniqueidentifier Id PK
    uniqueidentifier StudentUserId
    uniqueidentifier ExamTermId
    nvarchar Status
    uniqueidentifier ReviewedByUserId
    datetime2 ReviewedAtUtc
    nvarchar RejectionReason
    date ExamDate
    time StartTime
    nvarchar Room
    nvarchar SeatNo
    nvarchar Instructions
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  AdmitCards {
    uniqueidentifier Id PK
    uniqueidentifier RequestId
    uniqueidentifier StudentUserId
    uniqueidentifier ExamTermId
    nvarchar CardNumber
    uniqueidentifier SignatureId
    datetime2 IssuedAtUtc
    nvarchar HtmlHash
    bit IsActive
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  AuditLogs {
    uniqueidentifier Id PK
    uniqueidentifier UserId
    nvarchar Action
    nvarchar Entity
    nvarchar EntityId
    nvarchar MetadataJson
    nvarchar IpAddress
    nvarchar UserAgent
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  BookCopies {
    uniqueidentifier Id PK
    uniqueidentifier BookId
    nvarchar Barcode
    nvarchar Status
    nvarchar Condition
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  BookLoans {
    uniqueidentifier Id PK
    uniqueidentifier BookCopyId
    uniqueidentifier StudentUserId
    uniqueidentifier IssuedByUserId
    datetime2 IssuedAtUtc
    datetime2 DueAtUtc
    datetime2 ReturnedAtUtc
    uniqueidentifier ReturnedToUserId
    nvarchar Status
    decimal FineAmount
    bit FinePaid
    datetime2 PaidAtUtc
    nvarchar Notes
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  Books {
    uniqueidentifier Id PK
    nvarchar Isbn
    nvarchar Title
    nvarchar Author
    nvarchar Publisher
    nvarchar Category
    nvarchar ShelfLocation
    int TotalCopies
    int AvailableCopies
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  BorrowConditionPhotos {
    uniqueidentifier Id PK
    uniqueidentifier HandoverId
    nvarchar Stage
    nvarchar FilePath
    nvarchar ContentType
    bigint FileSizeBytes
    int SortOrder
    datetime2 CapturedAtUtc
    uniqueidentifier UploadedByUserId
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  BorrowHandovers {
    uniqueidentifier Id PK
    uniqueidentifier PostId
    uniqueidentifier OfferId
    uniqueidentifier LenderUserId
    uniqueidentifier BorrowerUserId
    datetime2 HandedOverAtUtc
    datetime2 DueAtUtc
    datetime2 ReturnedAtUtc
    nvarchar Status
    nvarchar BorrowerVerifiedVia
    uniqueidentifier BorrowerScanLogId
    nvarchar HandoverNotes
    nvarchar ReturnNotes
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  BorrowOffers {
    uniqueidentifier Id PK
    uniqueidentifier PostId
    uniqueidentifier LenderUserId
    nvarchar Message
    nvarchar Status
    datetime2 RespondedAtUtc
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  BorrowOverdueReports {
    uniqueidentifier Id PK
    uniqueidentifier HandoverId
    int ThresholdMinutes
    datetime2 GeneratedAtUtc
    int MinutesOverdue
    nvarchar ReportHtml
    datetime2 NotifiedAtUtc
    datetime2 ResolvedAtUtc
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  BorrowPosts {
    uniqueidentifier Id PK
    uniqueidentifier OwnerUserId
    nvarchar Title
    nvarchar Description
    nvarchar Category
    nvarchar Status
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  CardRequests {
    uniqueidentifier Id PK
    uniqueidentifier StudentUserId
    nvarchar Status
    uniqueidentifier ReviewedByUserId
    datetime2 ReviewedAtUtc
    nvarchar RejectionReason
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  CardScanLogs {
    uniqueidentifier Id PK
    uniqueidentifier DigitalCardId
    uniqueidentifier ScannedByUserId
    nvarchar Purpose
    uniqueidentifier ContextId
    nvarchar IpAddress
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  Departments {
    uniqueidentifier Id PK
    nvarchar Name
    nvarchar Code
    bit IsActive
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  DigitalCards {
    uniqueidentifier Id PK
    uniqueidentifier StudentUserId
    nvarchar CardNumber
    datetime2 IssuedAtUtc
    datetime2 ExpiresAtUtc
    nvarchar Status
    datetime2 RevokedAtUtc
    nvarchar RevocationReason
    nvarchar QrSecretProtected
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  DigitalSignatures {
    uniqueidentifier Id PK
    nvarchar Name
    nvarchar SignatoryName
    nvarchar Designation
    nvarchar ImagePath
    nvarchar ImageHash
    bit IsActive
    uniqueidentifier CreatedByUserId
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  ExamTerms {
    uniqueidentifier Id PK
    nvarchar Name
    nvarchar AcademicYear
    date StartDate
    date EndDate
    bit IsActive
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  FaceEmbeddings {
    uniqueidentifier Id PK
    uniqueidentifier UserId
    nvarchar EmbeddingProtected
    nvarchar ModelName
    nvarchar ModelVersion
    float LivenessScore
    float QualityScore
    datetime2 ConsentAtUtc
    nvarchar ConsentVersion
    bit IsActive
    datetime2 RegisteredAtUtc
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  FaceLivenessChallenges {
    uniqueidentifier Id PK
    uniqueidentifier UserId
    nvarchar Nonce
    nvarchar ChallengeType
    datetime2 IssuedAtUtc
    datetime2 ExpiresAtUtc
    datetime2 CompletedAtUtc
    bit IsUsed
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  FaceVerificationAttempts {
    uniqueidentifier Id PK
    uniqueidentifier UserId
    nvarchar Purpose
    bit Success
    float CosineDistance
    float LivenessScore
    nvarchar FailureReason
    nvarchar IpAddress
    nvarchar DeviceInfo
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  GeneratedReports {
    uniqueidentifier Id PK
    nvarchar Type
    nvarchar Format
    datetime2 PeriodStartUtc
    datetime2 PeriodEndUtc
    uniqueidentifier GeneratedByUserId
    nvarchar FilePath
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  LabAdminAssignments {
    uniqueidentifier Id PK
    uniqueidentifier LabId
    uniqueidentifier UserId
    datetime2 AssignedAtUtc
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  LabPasswordRequests {
    uniqueidentifier Id PK
    uniqueidentifier StudentUserId
    uniqueidentifier LabId
    nvarchar Reason
    nvarchar Status
    datetime2 RequestedAtUtc
    uniqueidentifier HandledByUserId
    datetime2 HandledAtUtc
    uniqueidentifier StaticPasswordId
    nvarchar AdminNotes
    nvarchar RejectionReason
    datetime2 DeliveredAtUtc
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  Labs {
    uniqueidentifier Id PK
    nvarchar Name
    nvarchar Code
    nvarchar Room
    bit IsActive
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  LabStaticPasswords {
    uniqueidentifier Id PK
    uniqueidentifier LabId
    nvarchar Label
    nvarchar PasswordProtected
    bit IsActive
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  Notifications {
    uniqueidentifier Id PK
    uniqueidentifier UserId
    nvarchar Title
    nvarchar Body
    nvarchar Type
    nvarchar Link
    bit IsRead
    datetime2 ReadAtUtc
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  ParkingLots {
    uniqueidentifier Id PK
    nvarchar Name
    int Capacity
    bit IsActive
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  ParkingSessions {
    uniqueidentifier Id PK
    uniqueidentifier StudentUserId
    uniqueidentifier VehicleId
    uniqueidentifier ParkingLotId
    datetime2 CheckInAtUtc
    datetime2 CheckOutAtUtc
    uniqueidentifier CheckInByUserId
    uniqueidentifier CheckOutByUserId
    nvarchar Status
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  RefreshTokens {
    uniqueidentifier Id PK
    uniqueidentifier UserId
    uniqueidentifier FamilyId
    nvarchar TokenHash
    datetime2 ExpiresAtUtc
    datetime2 RevokedAtUtc
    nvarchar ReplacedByTokenHash
    nvarchar CreatedByIp
    nvarchar UserAgent
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  SportsEquipment {
    uniqueidentifier Id PK
    nvarchar Name
    nvarchar Code
    int TotalQuantity
    int AvailableQuantity
    nvarchar Condition
    bit IsActive
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  SportsEquipmentLoans {
    uniqueidentifier Id PK
    uniqueidentifier EquipmentId
    uniqueidentifier StudentUserId
    uniqueidentifier IssuedByUserId
    int Quantity
    datetime2 IssuedAtUtc
    datetime2 DueAtUtc
    datetime2 ReturnedAtUtc
    uniqueidentifier ReturnedToUserId
    nvarchar Status
    nvarchar Notes
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  StudentApplications {
    uniqueidentifier Id PK
    nvarchar FullName
    nvarchar RegNo
    nvarchar Email
    nvarchar Phone
    nvarchar Program
    nvarchar Batch
    uniqueidentifier DepartmentId
    nvarchar Status
    uniqueidentifier ReviewedByUserId
    datetime2 ReviewedAtUtc
    nvarchar RejectionReason
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  StudentProfiles {
    uniqueidentifier Id PK
    uniqueidentifier UserId
    nvarchar RegNo
    nvarchar Program
    nvarchar Batch
    uniqueidentifier DepartmentId
    int Semester
    date AdmissionDate
    nvarchar ProfilePhotoPath
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  SystemSettings {
    uniqueidentifier Id PK
    nvarchar Key
    nvarchar Value
    nvarchar Description
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  Users {
    uniqueidentifier Id PK
    nvarchar Username
    nvarchar PasswordHash
    nvarchar Role
    nvarchar FullName
    nvarchar Email
    nvarchar Phone
    uniqueidentifier DepartmentId
    bit MustChangePassword
    bit IsActive
    int FailedLoginCount
    datetime2 LockoutEndUtc
    datetime2 LastLoginAtUtc
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  Vehicles {
    uniqueidentifier Id PK
    uniqueidentifier StudentUserId
    nvarchar RegistrationNumber
    nvarchar MakeModel
    nvarchar Color
    bit IsActive
    datetime2 CreatedAtUtc
    datetime2 UpdatedAtUtc
    timestamp RowVersion
  }
  ExamTerms ||--o{ AdmitCardRequests : "ExamTermId"
  Users ||--o{ AdmitCardRequests : "ReviewedByUserId"
  Users ||--o{ AdmitCardRequests : "StudentUserId"
  ExamTerms ||--o{ AdmitCards : "ExamTermId"
  AdmitCardRequests ||--o{ AdmitCards : "RequestId"
  DigitalSignatures ||--o{ AdmitCards : "SignatureId"
  Users ||--o{ AdmitCards : "StudentUserId"
  Users ||--o{ AuditLogs : "UserId"
  Books ||--o{ BookCopies : "BookId"
  BookCopies ||--o{ BookLoans : "BookCopyId"
  Users ||--o{ BookLoans : "IssuedByUserId"
  Users ||--o{ BookLoans : "ReturnedToUserId"
  Users ||--o{ BookLoans : "StudentUserId"
  BorrowHandovers ||--o{ BorrowConditionPhotos : "HandoverId"
  CardScanLogs ||--o{ BorrowHandovers : "BorrowerScanLogId"
  Users ||--o{ BorrowHandovers : "BorrowerUserId"
  Users ||--o{ BorrowHandovers : "LenderUserId"
  BorrowOffers ||--o{ BorrowHandovers : "OfferId"
  BorrowPosts ||--o{ BorrowHandovers : "PostId"
  Users ||--o{ BorrowOffers : "LenderUserId"
  BorrowPosts ||--o{ BorrowOffers : "PostId"
  BorrowHandovers ||--o{ BorrowOverdueReports : "HandoverId"
  Users ||--o{ BorrowPosts : "OwnerUserId"
  Users ||--o{ CardRequests : "ReviewedByUserId"
  Users ||--o{ CardRequests : "StudentUserId"
  DigitalCards ||--o{ CardScanLogs : "DigitalCardId"
  Users ||--o{ CardScanLogs : "ScannedByUserId"
  Users ||--o{ DigitalCards : "StudentUserId"
  Users ||--o{ FaceEmbeddings : "UserId"
  Users ||--o{ FaceLivenessChallenges : "UserId"
  Users ||--o{ FaceVerificationAttempts : "UserId"
  Users ||--o{ GeneratedReports : "GeneratedByUserId"
  Labs ||--o{ LabAdminAssignments : "LabId"
  Users ||--o{ LabAdminAssignments : "UserId"
  Users ||--o{ LabPasswordRequests : "HandledByUserId"
  Labs ||--o{ LabPasswordRequests : "LabId"
  LabStaticPasswords ||--o{ LabPasswordRequests : "StaticPasswordId"
  Users ||--o{ LabPasswordRequests : "StudentUserId"
  Labs ||--o{ LabStaticPasswords : "LabId"
  Users ||--o{ Notifications : "UserId"
  Users ||--o{ ParkingSessions : "CheckInByUserId"
  Users ||--o{ ParkingSessions : "CheckOutByUserId"
  ParkingLots ||--o{ ParkingSessions : "ParkingLotId"
  Users ||--o{ ParkingSessions : "StudentUserId"
  Vehicles ||--o{ ParkingSessions : "VehicleId"
  Users ||--o{ RefreshTokens : "UserId"
  SportsEquipment ||--o{ SportsEquipmentLoans : "EquipmentId"
  Users ||--o{ SportsEquipmentLoans : "IssuedByUserId"
  Users ||--o{ SportsEquipmentLoans : "ReturnedToUserId"
  Users ||--o{ SportsEquipmentLoans : "StudentUserId"
  Departments ||--o{ StudentApplications : "DepartmentId"
  Users ||--o{ StudentApplications : "ReviewedByUserId"
  Departments ||--o{ StudentProfiles : "DepartmentId"
  Users ||--o{ StudentProfiles : "UserId"
  Departments ||--o{ Users : "DepartmentId"
  Users ||--o{ Vehicles : "StudentUserId"
```
