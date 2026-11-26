namespace CampusKey.Domain.Enums;

/// <summary>Platform roles as defined in the proposal.</summary>
public enum Role
{
    Student = 0,
    DepartmentAdmin = 1,
    ExamAdmin = 2,
    Librarian = 3,
    LabAdmin = 4,
    SuperAdmin = 5,
    SecurityGuard = 6,
    Ssc = 7,
}

public enum ApplicationStatus
{
    Pending = 0,
    Approved = 1,
    Rejected = 2,
}

public enum CardRequestStatus
{
    Pending = 0,
    Approved = 1,
    Rejected = 2,
}

public enum CardStatus
{
    Active = 0,
    Revoked = 1,
    Expired = 2,
}

public enum CardScanPurpose
{
    BorrowHandover = 0,
    LibraryIssue = 1,
    LibraryReturn = 2,
    ParkingCheckIn = 3,
    ParkingCheckOut = 4,
    LabVerification = 5,
    ExamVerification = 6,
    Other = 7,
}

public enum FaceVerificationPurpose
{
    CardOpen = 0,
    AdmitCardOpen = 1,
    FaceReregistration = 2,
    AdminOverride = 3,
}

public enum BorrowPostStatus
{
    Open = 0,
    Claimed = 1,
    Completed = 2,
    Cancelled = 3,
}

public enum BorrowOfferStatus
{
    Pending = 0,
    Accepted = 1,
    Declined = 2,
    Withdrawn = 3,
}

public enum BorrowHandoverStatus
{
    Active = 0,
    Overdue = 1,
    Returned = 2,
}

public enum PhotoStage
{
    Handover = 0,
    Return = 1,
}

public enum ExamRequestStatus
{
    Pending = 0,
    Approved = 1,
    Rejected = 2,
}

public enum BookCopyStatus
{
    Available = 0,
    Issued = 1,
    Lost = 2,
    Damaged = 3,
}

public enum BookLoanStatus
{
    Active = 0,
    Overdue = 1,
    Returned = 2,
}

public enum LabPasswordRequestStatus
{
    Pending = 0,
    InProgress = 1,
    Completed = 2,
    Rejected = 3,
    Cancelled = 4,
}

public enum ParkingSessionStatus
{
    Inside = 0,
    Exited = 1,
}

public enum SportsEquipmentLoanStatus
{
    Active = 0,
    Overdue = 1,
    Returned = 2,
}

public enum NotificationType
{
    Info = 0,
    Approval = 1,
    Rejection = 2,
    Overdue = 3,
    Delivery = 4,
    Reminder = 5,
}

public enum ReportType
{
    BorrowOverdue = 0,
    LibraryOverdue = 1,
    ActivitySummary = 2,
}

public enum ReportFormat
{
    Html = 0,
    Csv = 1,
}
