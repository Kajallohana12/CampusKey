using CampusKey.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CampusKey.Infrastructure.Persistence.Configurations;

public class LabConfiguration : IEntityTypeConfiguration<Lab>
{
    public void Configure(EntityTypeBuilder<Lab> b)
    {
        b.Property(x => x.Name).HasMaxLength(128).IsRequired();
        b.Property(x => x.Code).HasMaxLength(32).IsRequired();
        b.Property(x => x.Room).HasMaxLength(64);

        b.HasIndex(x => x.Code).IsUnique();
        b.HasIndex(x => x.IsActive);
    }
}

public class LabAdminAssignmentConfiguration : IEntityTypeConfiguration<LabAdminAssignment>
{
    public void Configure(EntityTypeBuilder<LabAdminAssignment> b)
    {
        b.HasIndex(x => new { x.LabId, x.UserId }).IsUnique();

        b.HasOne(x => x.Lab)
            .WithMany(l => l.AdminAssignments)
            .HasForeignKey(x => x.LabId);

        b.HasOne(x => x.User)
            .WithMany(u => u.LabAdminAssignments)
            .HasForeignKey(x => x.UserId);
    }
}

public class LabStaticPasswordConfiguration : IEntityTypeConfiguration<LabStaticPassword>
{
    public void Configure(EntityTypeBuilder<LabStaticPassword> b)
    {
        b.Property(x => x.Label).HasMaxLength(64).IsRequired();
        b.Property(x => x.PasswordProtected).IsRequired();

        b.HasIndex(x => new { x.LabId, x.IsActive });

        b.HasOne(x => x.Lab)
            .WithMany(l => l.StaticPasswords)
            .HasForeignKey(x => x.LabId);
    }
}

public class LabPasswordRequestConfiguration : IEntityTypeConfiguration<LabPasswordRequest>
{
    public void Configure(EntityTypeBuilder<LabPasswordRequest> b)
    {
        b.Property(x => x.Reason).HasMaxLength(1000);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.AdminNotes).HasMaxLength(1000);
        b.Property(x => x.RejectionReason).HasMaxLength(512);

        b.HasIndex(x => new { x.StudentUserId, x.Status });
        b.HasIndex(x => new { x.LabId, x.Status });
        b.HasIndex(x => x.Status);

        b.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentUserId);

        b.HasOne(x => x.Lab)
            .WithMany(l => l.PasswordRequests)
            .HasForeignKey(x => x.LabId);

        b.HasOne(x => x.HandledBy)
            .WithMany()
            .HasForeignKey(x => x.HandledByUserId);

        b.HasOne(x => x.StaticPassword)
            .WithMany()
            .HasForeignKey(x => x.StaticPasswordId);
    }
}
