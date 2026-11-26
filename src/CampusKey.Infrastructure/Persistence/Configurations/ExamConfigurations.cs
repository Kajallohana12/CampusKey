using CampusKey.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CampusKey.Infrastructure.Persistence.Configurations;

public class ExamTermConfiguration : IEntityTypeConfiguration<ExamTerm>
{
    public void Configure(EntityTypeBuilder<ExamTerm> b)
    {
        b.Property(x => x.Name).HasMaxLength(128).IsRequired();
        b.Property(x => x.AcademicYear).HasMaxLength(32).IsRequired();

        b.HasIndex(x => new { x.Name, x.AcademicYear }).IsUnique();
        b.HasIndex(x => x.IsActive);
    }
}

public class AdmitCardRequestConfiguration : IEntityTypeConfiguration<AdmitCardRequest>
{
    public void Configure(EntityTypeBuilder<AdmitCardRequest> b)
    {
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.RejectionReason).HasMaxLength(512);
        b.Property(x => x.Room).HasMaxLength(64);
        b.Property(x => x.SeatNo).HasMaxLength(32);
        b.Property(x => x.Instructions).HasMaxLength(2000);

        // One request per student per exam term.
        b.HasIndex(x => new { x.StudentUserId, x.ExamTermId }).IsUnique();
        b.HasIndex(x => x.Status);

        b.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentUserId);

        b.HasOne(x => x.ExamTerm)
            .WithMany(t => t.Requests)
            .HasForeignKey(x => x.ExamTermId);

        b.HasOne(x => x.ReviewedBy)
            .WithMany()
            .HasForeignKey(x => x.ReviewedByUserId);
    }
}

public class AdmitCardConfiguration : IEntityTypeConfiguration<AdmitCard>
{
    public void Configure(EntityTypeBuilder<AdmitCard> b)
    {
        b.Property(x => x.CardNumber).HasMaxLength(32).IsRequired();
        b.Property(x => x.HtmlHash).HasMaxLength(128);

        b.HasIndex(x => x.CardNumber).IsUnique();
        b.HasIndex(x => x.RequestId).IsUnique();
        b.HasIndex(x => x.StudentUserId);

        b.HasOne(x => x.Request)
            .WithOne(r => r.AdmitCard)
            .HasForeignKey<AdmitCard>(x => x.RequestId);

        b.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentUserId);

        b.HasOne(x => x.ExamTerm)
            .WithMany(t => t.AdmitCards)
            .HasForeignKey(x => x.ExamTermId);

        b.HasOne(x => x.Signature)
            .WithMany(s => s.AdmitCards)
            .HasForeignKey(x => x.SignatureId);
    }
}

public class DigitalSignatureConfiguration : IEntityTypeConfiguration<DigitalSignature>
{
    public void Configure(EntityTypeBuilder<DigitalSignature> b)
    {
        b.Property(x => x.Name).HasMaxLength(128).IsRequired();
        b.Property(x => x.SignatoryName).HasMaxLength(160).IsRequired();
        b.Property(x => x.Designation).HasMaxLength(160).IsRequired();
        b.Property(x => x.ImagePath).HasMaxLength(512).IsRequired();
        b.Property(x => x.ImageHash).HasMaxLength(128);

        b.HasIndex(x => x.IsActive);
    }
}
