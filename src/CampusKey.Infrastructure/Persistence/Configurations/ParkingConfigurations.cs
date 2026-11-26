using CampusKey.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CampusKey.Infrastructure.Persistence.Configurations;

public class ParkingLotConfiguration : IEntityTypeConfiguration<ParkingLot>
{
    public void Configure(EntityTypeBuilder<ParkingLot> b)
    {
        b.Property(x => x.Name).HasMaxLength(128).IsRequired();

        b.HasIndex(x => x.Name).IsUnique();
        b.HasIndex(x => x.IsActive);
    }
}

public class VehicleConfiguration : IEntityTypeConfiguration<Vehicle>
{
    public void Configure(EntityTypeBuilder<Vehicle> b)
    {
        b.Property(x => x.RegistrationNumber).HasMaxLength(32).IsRequired();
        b.Property(x => x.MakeModel).HasMaxLength(128);
        b.Property(x => x.Color).HasMaxLength(32);

        b.HasIndex(x => x.RegistrationNumber).IsUnique();
        b.HasIndex(x => new { x.StudentUserId, x.IsActive });

        b.HasOne(x => x.Student)
            .WithMany(u => u.Vehicles)
            .HasForeignKey(x => x.StudentUserId);
    }
}

public class ParkingSessionConfiguration : IEntityTypeConfiguration<ParkingSession>
{
    public void Configure(EntityTypeBuilder<ParkingSession> b)
    {
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();

        // One open session per vehicle.
        b.HasIndex(x => x.VehicleId)
            .IsUnique()
            .HasFilter("[Status] = 'Inside'");
        b.HasIndex(x => new { x.StudentUserId, x.Status });
        b.HasIndex(x => new { x.ParkingLotId, x.Status });
        b.HasIndex(x => x.CheckInAtUtc);

        b.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentUserId);

        b.HasOne(x => x.Vehicle)
            .WithMany(v => v.Sessions)
            .HasForeignKey(x => x.VehicleId);

        b.HasOne(x => x.ParkingLot)
            .WithMany(l => l.Sessions)
            .HasForeignKey(x => x.ParkingLotId);

        b.HasOne(x => x.CheckInBy)
            .WithMany()
            .HasForeignKey(x => x.CheckInByUserId);

        b.HasOne(x => x.CheckOutBy)
            .WithMany()
            .HasForeignKey(x => x.CheckOutByUserId);
    }
}
