using CampusKey.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CampusKey.Infrastructure.Persistence.Configurations;

public class CardRequestConfiguration : IEntityTypeConfiguration<CardRequest>
{
    public void Configure(EntityTypeBuilder<CardRequest> b)
    {
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.RejectionReason).HasMaxLength(512);

        // One pending request per student.
        b.HasIndex(x => x.StudentUserId)
            .IsUnique()
            .HasFilter("[Status] = 'Pending'");
        b.HasIndex(x => x.Status);

        b.HasOne(x => x.Student)
            .WithMany(u => u.CardRequests)
            .HasForeignKey(x => x.StudentUserId);

        b.HasOne(x => x.ReviewedBy)
            .WithMany()
            .HasForeignKey(x => x.ReviewedByUserId);
    }
}

public class DigitalCardConfiguration : IEntityTypeConfiguration<DigitalCard>
{
    public void Configure(EntityTypeBuilder<DigitalCard> b)
    {
        b.Property(x => x.CardNumber).HasMaxLength(32).IsRequired();
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.RevocationReason).HasMaxLength(512);
        b.Property(x => x.QrSecretProtected).IsRequired();

        b.HasIndex(x => x.CardNumber).IsUnique();
        b.HasIndex(x => x.StudentUserId).IsUnique();
        b.HasIndex(x => x.Status);

        b.HasOne(x => x.Student)
            .WithOne(u => u.DigitalCard)
            .HasForeignKey<DigitalCard>(x => x.StudentUserId);
    }
}

public class CardScanLogConfiguration : IEntityTypeConfiguration<CardScanLog>
{
    public void Configure(EntityTypeBuilder<CardScanLog> b)
    {
        b.Property(x => x.Purpose).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.IpAddress).HasMaxLength(64);

        b.HasIndex(x => new { x.DigitalCardId, x.CreatedAtUtc });
        b.HasIndex(x => x.Purpose);

        b.HasOne(x => x.DigitalCard)
            .WithMany()
            .HasForeignKey(x => x.DigitalCardId);

        b.HasOne(x => x.ScannedBy)
            .WithMany()
            .HasForeignKey(x => x.ScannedByUserId);
    }
}

public class FaceEmbeddingConfiguration : IEntityTypeConfiguration<FaceEmbedding>
{
    public void Configure(EntityTypeBuilder<FaceEmbedding> b)
    {
        b.Property(x => x.ModelName).HasMaxLength(64).IsRequired();
        b.Property(x => x.ModelVersion).HasMaxLength(32).IsRequired();
        b.Property(x => x.ConsentVersion).HasMaxLength(16).IsRequired();
        b.Property(x => x.EmbeddingProtected).IsRequired();

        // One active embedding per user.
        b.HasIndex(x => x.UserId)
            .IsUnique()
            .HasFilter("[IsActive] = 1");

        b.HasOne(x => x.User)
            .WithMany(u => u.FaceEmbeddings)
            .HasForeignKey(x => x.UserId);
    }
}

public class FaceVerificationAttemptConfiguration : IEntityTypeConfiguration<FaceVerificationAttempt>
{
    public void Configure(EntityTypeBuilder<FaceVerificationAttempt> b)
    {
        b.Property(x => x.Purpose).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.FailureReason).HasMaxLength(64);
        b.Property(x => x.IpAddress).HasMaxLength(64);
        b.Property(x => x.DeviceInfo).HasMaxLength(256);

        b.HasIndex(x => new { x.UserId, x.CreatedAtUtc });
        b.HasIndex(x => x.Success);

        b.HasOne(x => x.User)
            .WithMany(u => u.FaceVerificationAttempts)
            .HasForeignKey(x => x.UserId);
    }
}

public class FaceLivenessChallengeConfiguration : IEntityTypeConfiguration<FaceLivenessChallenge>
{
    public void Configure(EntityTypeBuilder<FaceLivenessChallenge> b)
    {
        b.Property(x => x.Nonce).HasMaxLength(64).IsRequired();
        b.Property(x => x.ChallengeType).HasMaxLength(32).IsRequired();

        b.HasIndex(x => x.Nonce).IsUnique();
        b.HasIndex(x => x.ExpiresAtUtc);

        b.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId);
    }
}
