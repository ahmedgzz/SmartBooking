namespace SmartBooking.API.DTOs;

public class CreateReservationDto
{
    public int? ClientId { get; set; }
    public int ServiceId { get; set; }
    public int? CalendarSlotId { get; set; }
    public DateTime? Date { get; set; }
    public string? StartTime { get; set; }
    public int? Duration { get; set; }
    public string? DurationUnit { get; set; }
    public decimal? TotalPrice { get; set; }
    public string? Notes { get; set; }
}

public class ReservationResponseDto
{
    public int Id { get; set; }
    public int ClientId { get; set; }
    public int ServiceId { get; set; }
    public string ServiceName { get; set; } = "";
    public decimal ServicePrice { get; set; }
    public int Duration { get; set; } = 1;
    public string DurationUnit { get; set; } = "HOUR";
    public decimal TotalPrice { get; set; }
    public DateTime Date { get; set; }
    public DateTime? EndDate { get; set; }
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
    public string Status { get; set; } = "PENDING";
    public DateTime CreatedAt { get; set; }
}
