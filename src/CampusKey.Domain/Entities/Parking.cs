using CampusKey.Domain.Common;
using CampusKey.Domain.Enums;

namespace CampusKey.Domain.Entities;

public class ParkingLot : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<ParkingSession> Sessions { get; set; } = new List<ParkingSession>();
}

public class Vehicle : BaseEntity
{
    public Guid StudentUserId { get; set; }
    public User Student { get; set; } = null!;

    public string RegistrationNumber { get; set; } = string.Empty;
    public string? MakeModel { get; set; }
    public string? Color { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<ParkingSession> Sessions { get; set; } = new List<ParkingSession>();
}

/// <summary>
/// A car's stay in a parking lot. Security guards check cars in and out by
/// scanning the student's rotating card QR.
/// </summary>
public class ParkingSession : BaseEntity
{
    public Guid StudentUserId { get; set; }
    public User Student { get; set; } = null!;

    public Guid VehicleId { get; set; }
    public Vehicle Vehicle { get; set; } = null!;

    public Guid ParkingLotId { get; set; }
    public ParkingLot ParkingLot { get; set; } = null!;

    public DateTime CheckInAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? CheckOutAtUtc { get; set; }

    public Guid CheckInByUserId { get; set; }
    public User CheckInBy { get; set; } = null!;
    public Guid? CheckOutByUserId { get; set; }
    public User? CheckOutBy { get; set; }

    public ParkingSessionStatus Status { get; set; } = ParkingSessionStatus.Inside;
}
