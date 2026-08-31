namespace SmartBooking.API.Models;

public class Review
{
    public int Id { get; set; }

    public int ClientId { get; set; }
    public User? Client { get; set; }

    public int ServiceId { get; set; }
    public Service? Service { get; set; }

    public int Rating { get; set; }

    public string Comment { get; set; } = "";

    // Approved, Flagged, Pending, Rejected
    public string Status { get; set; } = "Approved";

    public string? ModerationReason { get; set; }

    public bool IsModerated { get; set; } = false;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}