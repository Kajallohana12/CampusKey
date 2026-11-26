using CampusKey.Domain.Entities;
using CampusKey.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CampusKey.Infrastructure.Seed;

/// <summary>
/// Reference data only. CampusKey does not create demo user accounts: the first
/// administrator is created through the one-time setup flow, and every other
/// account is created by an administrator or by approving an admission.
/// Safe to run repeatedly — departments are only inserted when none exist.
/// </summary>
public static class DataSeeder
{
    public static async Task SeedAsync(
        CampusKeyDbContext db,
        CancellationToken ct = default)
    {
        // Ensure student accounts route OTP to student's SZABIST email
        var students = await db.Users
            .Include(u => u.StudentProfile)
            .Where(u => u.Role == Domain.Enums.Role.Student)
            .ToListAsync(ct);
        var changed = false;
        foreach (var s in students)
        {
            if (s.Email == null || s.Email.Contains("gmail.com", StringComparison.OrdinalIgnoreCase))
            {
                var reg = (s.StudentProfile?.RegNo ?? s.Username).Trim().ToLowerInvariant();
                s.Email = reg.StartsWith("bscs", StringComparison.OrdinalIgnoreCase) ? $"{reg}@szabist.pk" : $"bscs{reg}@szabist.pk";
                changed = true;
            }
        }
        if (changed)
        {
            await db.SaveChangesAsync(ct);
        }

        if (await db.Departments.AnyAsync(ct))
        {
            return;
        }

        var now = DateTime.UtcNow;

        db.Departments.AddRange(
            new Department
            {
                Name = "Computer Science",
                Code = "CS",
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
            },
            new Department
            {
                Name = "Electrical Engineering",
                Code = "EE",
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
            });

        await db.SaveChangesAsync(ct);
    }
}
