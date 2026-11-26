using CampusKey.Domain.Enums;
using Microsoft.AspNetCore.Authorization;

namespace CampusKey.Api.Authorization;

/// <summary>
/// Role policies for the eight proposal roles. Controllers reference these
/// constants instead of repeating role strings, so role changes stay in one place.
/// </summary>
public static class Policies
{
    public const string Student = nameof(Role.Student);
    public const string DepartmentAdmin = nameof(Role.DepartmentAdmin);
    public const string ExamAdmin = nameof(Role.ExamAdmin);
    public const string Librarian = nameof(Role.Librarian);
    public const string LabAdmin = nameof(Role.LabAdmin);
    public const string SuperAdmin = nameof(Role.SuperAdmin);
    public const string SecurityGuard = nameof(Role.SecurityGuard);
    public const string Ssc = nameof(Role.Ssc);

    /// <summary>Every non-student role.</summary>
    public const string StaffOnly = "StaffOnly";

    /// <summary>Roles allowed to review admission applications.</summary>
    public const string AdmissionReviewers = "AdmissionReviewers";

    /// <summary>Roles allowed to scan a student's digital card at a gate or kiosk.</summary>
    public const string CardScanner = "CardScanner";

    public static void AddCampusKeyPolicies(this AuthorizationOptions options)
    {
        options.AddPolicy(Student, policy => policy.RequireRole(nameof(Role.Student)));
        options.AddPolicy(DepartmentAdmin, policy => policy.RequireRole(nameof(Role.DepartmentAdmin)));
        options.AddPolicy(ExamAdmin, policy => policy.RequireRole(nameof(Role.ExamAdmin)));
        options.AddPolicy(Librarian, policy => policy.RequireRole(nameof(Role.Librarian)));
        options.AddPolicy(LabAdmin, policy => policy.RequireRole(nameof(Role.LabAdmin)));
        options.AddPolicy(SuperAdmin, policy => policy.RequireRole(nameof(Role.SuperAdmin)));
        options.AddPolicy(SecurityGuard, policy => policy.RequireRole(nameof(Role.SecurityGuard)));
        options.AddPolicy(Ssc, policy => policy.RequireRole(nameof(Role.Ssc)));

        options.AddPolicy(StaffOnly, policy => policy.RequireRole(
            nameof(Role.DepartmentAdmin),
            nameof(Role.ExamAdmin),
            nameof(Role.Librarian),
            nameof(Role.LabAdmin),
            nameof(Role.SuperAdmin),
            nameof(Role.SecurityGuard),
            nameof(Role.Ssc)));

        options.AddPolicy(AdmissionReviewers, policy => policy.RequireRole(
            nameof(Role.DepartmentAdmin),
            nameof(Role.SuperAdmin)));

        // Card scanning exposes another student's identity, so it is limited to
        // the gate/kiosk roles. Student-to-student handover scans go through
        // /api/v1/borrow/handovers, which performs its own ownership check.
        options.AddPolicy(CardScanner, policy => policy.RequireRole(
            nameof(Role.SecurityGuard),
            nameof(Role.SuperAdmin)));
    }
}
