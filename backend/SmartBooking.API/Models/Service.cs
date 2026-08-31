namespace SmartBooking.API.Models;

public class Service
{
    public int Id { get; set; }

    public string Name { get; set; } = "";
    public string Description { get; set; } = "";

    public decimal Price { get; set; }

    public int Duration { get; set; } = 1;
    // MINUTE, HOUR, DAY
    public string DurationUnit { get; set; } = "HOUR";

    public int CategoryId { get; set; }
    public Category? Category { get; set; }

    // User avec Role = AGENCY
    public int AgencyId { get; set; }
    public User? Agency { get; set; }

    public ICollection<CalendarSlot> CalendarSlots { get; set; }
        = new List<CalendarSlot>();

    public ICollection<Reservation> Reservations { get; set; }
        = new List<Reservation>();

    public ICollection<Review> Reviews { get; set; }
        = new List<Review>();
}