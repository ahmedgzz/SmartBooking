namespace SmartBooking.API.DTOs;

public class CreateCalendarSlotDto
{
    public int ServiceId { get; set; }

    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }
}