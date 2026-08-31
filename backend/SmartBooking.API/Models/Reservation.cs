namespace SmartBooking.API.Models;

public class Reservation
{
    public int Id { get; set; }

    public int ClientId { get; set; }
    public User? Client { get; set; }

    public int ServiceId { get; set; }
    public Service? Service { get; set; }

    public DateTime Date { get; set; }

    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }

    // Duration chosen by the client (e.g. 5 days, 2 hours)
    public int Duration { get; set; } = 1;
    // MINUTE | HOUR | DAY
    public string DurationUnit { get; set; } = "HOUR";

    public decimal TotalPrice { get; set; }

    public string? Notes { get; set; }

    public string Status { get; set; } = "PENDING";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}