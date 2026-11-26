using CampusKey.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CampusKey.Infrastructure.Persistence.Configurations;

public class DepartmentConfiguration : IEntityTypeConfiguration<Department>
{
    public void Configure(EntityTypeBuilder<Department> b)
    {
        b.Property(x => x.Name).HasMaxLength(128).IsRequired();
        b.Property(x => x.Code).HasMaxLength(16).IsRequired();
        b.HasIndex(x => x.Name).IsUnique();
        b.HasIndex(x => x.Code).IsUnique();
    }
}

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> b)
    {
        b.Property(x => x.Username).HasMaxLength(64).IsRequired();
        b.Property(x => x.PasswordHash).HasMaxLength(256).IsRequired();
        b.Property(x => x.Role).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.FullName).HasMaxLength(160);
        b.Property(x => x.Email).HasMaxLength(160);
        b.Property(x => x.Phone).HasMaxLength(32);

        b.HasIndex(x => x.Username).IsUnique();
        b.HasIndex(x => x.Email);
        b.HasIndex(x => x.Role);

        b.HasOne(x => x.Department)
            .WithMany(d => d.Users)
            .HasForeignKey(x => x.DepartmentId);
    }
}

public class StudentProfileConfiguration : IEntityTypeConfiguration<StudentProfile>
{
    public void Configure(EntityTypeBuilder<StudentProfile> b)
    {
        b.Property(x => x.RegNo).HasMaxLength(32).IsRequired();
        b.Property(x => x.Program).HasMaxLength(128);
        b.Property(x => x.Batch).HasMaxLength(32);
        b.Property(x => x.ProfilePhotoPath).HasMaxLength(512);

        b.HasIndex(x => x.RegNo).IsUnique();
        b.HasIndex(x => x.DepartmentId);

        b.HasOne(x => x.User)
            .WithOne(u => u.StudentProfile)
            .HasForeignKey<StudentProfile>(x => x.UserId);

        b.HasOne(x => x.Department)
            .WithMany(d => d.StudentProfiles)
            .HasForeignKey(x => x.DepartmentId);
    }
}

public class StudentApplicationConfiguration : IEntityTypeConfiguration<StudentApplication>
{
    public void Configure(EntityTypeBuilder<StudentApplication> b)
    {
        b.Property(x => x.FullName).HasMaxLength(160).IsRequired();
        b.Property(x => x.RegNo).HasMaxLength(32).IsRequired();
        b.Property(x => x.Email).HasMaxLength(160);
        b.Property(x => x.Phone).HasMaxLength(32);
        b.Property(x => x.Program).HasMaxLength(128);
        b.Property(x => x.Batch).HasMaxLength(32);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.RejectionReason).HasMaxLength(512);

        b.HasIndex(x => x.Status);
        b.HasIndex(x => x.RegNo);
        b.HasIndex(x => x.CreatedAtUtc);

        b.HasOne(x => x.Department)
            .WithMany(d => d.Applications)
            .HasForeignKey(x => x.DepartmentId);

        b.HasOne(x => x.ReviewedBy)
            .WithMany()
            .HasForeignKey(x => x.ReviewedByUserId);
    }
}

public class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> b)
    {
        b.Property(x => x.TokenHash).HasMaxLength(128).IsRequired();
        b.Property(x => x.ReplacedByTokenHash).HasMaxLength(128);
        b.Property(x => x.CreatedByIp).HasMaxLength(64);
        b.Property(x => x.UserAgent).HasMaxLength(256);

        b.HasIndex(x => x.TokenHash).IsUnique();
        b.HasIndex(x => new { x.UserId, x.FamilyId });
        b.HasIndex(x => x.ExpiresAtUtc);

        b.HasOne(x => x.User)
            .WithMany(u => u.RefreshTokens)
            .HasForeignKey(x => x.UserId);
    }
}

public class AuditLogConfiguration : IEntityTypeConfiguration<AuditLog>
{
    public void Configure(EntityTypeBuilder<AuditLog> b)
    {
        b.Property(x => x.Action).HasMaxLength(64).IsRequired();
        b.Property(x => x.Entity).HasMaxLength(64);
        b.Property(x => x.EntityId).HasMaxLength(64);
        b.Property(x => x.MetadataJson).HasMaxLength(4000);
        b.Property(x => x.IpAddress).HasMaxLength(64);
        b.Property(x => x.UserAgent).HasMaxLength(256);

        b.HasIndex(x => x.CreatedAtUtc);
        b.HasIndex(x => new { x.Entity, x.EntityId });
        b.HasIndex(x => x.UserId);

        b.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId);
    }
}

public class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    public void Configure(EntityTypeBuilder<Notification> b)
    {
        b.Property(x => x.Title).HasMaxLength(160).IsRequired();
        b.Property(x => x.Body).HasMaxLength(2000).IsRequired();
        b.Property(x => x.Type).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.Link).HasMaxLength(512);

        b.HasIndex(x => new { x.UserId, x.IsRead });
        b.HasIndex(x => x.CreatedAtUtc);

        b.HasOne(x => x.User)
            .WithMany(u => u.Notifications)
            .HasForeignKey(x => x.UserId);
    }
}

public class SystemSettingConfiguration : IEntityTypeConfiguration<SystemSetting>
{
    public void Configure(EntityTypeBuilder<SystemSetting> b)
    {
        b.Property(x => x.Key).HasMaxLength(128).IsRequired();
        b.Property(x => x.Value).HasMaxLength(4000).IsRequired();
        b.Property(x => x.Description).HasMaxLength(512);

        b.HasIndex(x => x.Key).IsUnique();
    }
}

public class TwoFactorCodeConfiguration : IEntityTypeConfiguration<TwoFactorCode>
{
    public void Configure(EntityTypeBuilder<TwoFactorCode> b)
    {
        b.Property(x => x.CodeHash).HasMaxLength(128).IsRequired();
        b.Property(x => x.TwoFactorToken).HasMaxLength(64).IsRequired();

        b.HasIndex(x => x.TwoFactorToken).IsUnique();
        b.HasIndex(x => new { x.UserId, x.ExpiresAtUtc });

        b.HasOne(x => x.User)
            .WithMany(u => u.TwoFactorCodes)
            .HasForeignKey(x => x.UserId);
    }
}

