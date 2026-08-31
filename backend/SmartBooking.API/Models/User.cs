namespace SmartBooking.API.Models;

public class User
{
    public int Id { get; set; }

    public string FirstName { get; set; } = "";
    public string LastName { get; set; } = "";

    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";

    public string Phone { get; set; } = "";

    // CLIENT, AGENCY, ADMIN
    public string Role { get; set; } = "CLIENT";

    // Agency verification fields
    public string? AgencyName { get; set; }
    public string? TaxNumber { get; set; }
    public string? CommercialRegister { get; set; }
    public string? BusinessAddress { get; set; }

    // Approval status for agencies: "Approved", "Pending", "Rejected"
    public string ApprovalStatus { get; set; } = "Approved";

    public bool IsBlocked { get; set; } = false;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public int? ZoneId { get; set; }
    public Zone? Zone { get; set; }
    public ICollection<Zone> Zones { get; set; } = new List<Zone>();

    public ICollection<Service> Services { get; set; } = new List<Service>();
    public ICollection<Reservation> Reservations { get; set; } = new List<Reservation>();
    public ICollection<Review> Reviews { get; set; } = new List<Review>();
}