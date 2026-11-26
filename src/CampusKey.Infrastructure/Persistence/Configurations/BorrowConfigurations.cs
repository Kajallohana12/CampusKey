using CampusKey.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CampusKey.Infrastructure.Persistence.Configurations;

public class BorrowPostConfiguration : IEntityTypeConfiguration<BorrowPost>
{
    public void Configure(EntityTypeBuilder<BorrowPost> b)
    {
        b.Property(x => x.Title).HasMaxLength(160).IsRequired();
        b.Property(x => x.Description).HasMaxLength(2000);
        b.Property(x => x.Category).HasMaxLength(64);
        b.Property(x => x.PresetKey).HasMaxLength(64);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();

        b.HasIndex(x => x.Status);
        b.HasIndex(x => new { x.OwnerUserId, x.Status });
        b.HasIndex(x => x.CreatedAtUtc);

        b.HasOne(x => x.Owner)
            .WithMany(u => u.BorrowPosts)
            .HasForeignKey(x => x.OwnerUserId);
    }
}

public class BorrowOfferConfiguration : IEntityTypeConfiguration<BorrowOffer>
{
    public void Configure(EntityTypeBuilder<BorrowOffer> b)
    {
        b.Property(x => x.Message).HasMaxLength(1000);
        b.Property(x => x.ItemPhoto);
        b.Property(x => x.AvailableFromUtc);
        b.Property(x => x.ReturnDueUtc);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();

        b.HasIndex(x => new { x.PostId, x.LenderUserId }).IsUnique();
        b.HasIndex(x => x.Status);

        b.HasOne(x => x.Post)
            .WithMany(p => p.Offers)
            .HasForeignKey(x => x.PostId);

        b.HasOne(x => x.Lender)
            .WithMany(u => u.BorrowOffers)
            .HasForeignKey(x => x.LenderUserId);
    }
}

public class BorrowHandoverConfiguration : IEntityTypeConfiguration<BorrowHandover>
{
    public void Configure(EntityTypeBuilder<BorrowHandover> b)
    {
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.BorrowerVerifiedVia).HasMaxLength(32).IsRequired();
        b.Property(x => x.HandoverNotes).HasMaxLength(2000);
        b.Property(x => x.ReturnNotes).HasMaxLength(2000);

        b.HasIndex(x => x.OfferId).IsUnique();
        b.HasIndex(x => new { x.BorrowerUserId, x.Status });
        b.HasIndex(x => new { x.LenderUserId, x.Status });
        b.HasIndex(x => x.DueAtUtc);
        b.HasIndex(x => x.Status);

        b.HasOne(x => x.Post)
            .WithMany(p => p.Handovers)
            .HasForeignKey(x => x.PostId);

        b.HasOne(x => x.Offer)
            .WithMany()
            .HasForeignKey(x => x.OfferId);

        b.HasOne(x => x.Lender)
            .WithMany()
            .HasForeignKey(x => x.LenderUserId);

        b.HasOne(x => x.Borrower)
            .WithMany()
            .HasForeignKey(x => x.BorrowerUserId);

        b.HasOne(x => x.BorrowerScanLog)
            .WithMany()
            .HasForeignKey(x => x.BorrowerScanLogId);
    }
}

public class BorrowConditionPhotoConfiguration : IEntityTypeConfiguration<BorrowConditionPhoto>
{
    public void Configure(EntityTypeBuilder<BorrowConditionPhoto> b)
    {
        b.Property(x => x.Stage).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.FilePath).HasMaxLength(512).IsRequired();
        b.Property(x => x.ContentType).HasMaxLength(64).IsRequired();

        b.HasIndex(x => new { x.HandoverId, x.Stage });

        b.HasOne(x => x.Handover)
            .WithMany(h => h.ConditionPhotos)
            .HasForeignKey(x => x.HandoverId);
    }
}

public class BorrowOverdueReportConfiguration : IEntityTypeConfiguration<BorrowOverdueReport>
{
    public void Configure(EntityTypeBuilder<BorrowOverdueReport> b)
    {
        b.Property(x => x.ReportHtml).IsRequired();

        b.HasIndex(x => new { x.HandoverId, x.ThresholdMinutes }).IsUnique();
        b.HasIndex(x => x.GeneratedAtUtc);

        b.HasOne(x => x.Handover)
            .WithMany(h => h.OverdueReports)
            .HasForeignKey(x => x.HandoverId);
    }
}
