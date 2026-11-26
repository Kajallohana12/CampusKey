using CampusKey.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CampusKey.Infrastructure.Persistence.Configurations;

public class SportsEquipmentConfiguration : IEntityTypeConfiguration<SportsEquipment>
{
    public void Configure(EntityTypeBuilder<SportsEquipment> b)
    {
        b.ToTable("SportsEquipment");
        b.Property(x => x.Name).HasMaxLength(128).IsRequired();
        b.Property(x => x.Code).HasMaxLength(32).IsRequired();
        b.Property(x => x.Condition).HasMaxLength(256);

        b.HasIndex(x => x.Code).IsUnique();
        b.HasIndex(x => x.IsActive);
    }
}

public class SportsEquipmentLoanConfiguration : IEntityTypeConfiguration<SportsEquipmentLoan>
{
    public void Configure(EntityTypeBuilder<SportsEquipmentLoan> b)
    {
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.Notes).HasMaxLength(1000);

        b.HasIndex(x => new { x.StudentUserId, x.Status });
        b.HasIndex(x => x.DueAtUtc);
        b.HasIndex(x => x.Status);

        b.HasOne(x => x.Equipment)
            .WithMany(e => e.Loans)
            .HasForeignKey(x => x.EquipmentId);

        b.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentUserId);

        b.HasOne(x => x.IssuedBy)
            .WithMany()
            .HasForeignKey(x => x.IssuedByUserId);

        b.HasOne(x => x.ReturnedTo)
            .WithMany()
            .HasForeignKey(x => x.ReturnedToUserId);
    }
}

public class GeneratedReportConfiguration : IEntityTypeConfiguration<GeneratedReport>
{
    public void Configure(EntityTypeBuilder<GeneratedReport> b)
    {
        b.Property(x => x.Type).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.Format).HasConversion<string>().HasMaxLength(16).IsRequired();
        b.Property(x => x.FilePath).HasMaxLength(512).IsRequired();

        b.HasIndex(x => x.Type);
        b.HasIndex(x => x.CreatedAtUtc);

        b.HasOne(x => x.GeneratedBy)
            .WithMany()
            .HasForeignKey(x => x.GeneratedByUserId);
    }
}
