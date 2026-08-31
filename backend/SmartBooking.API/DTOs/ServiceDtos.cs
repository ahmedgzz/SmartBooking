namespace SmartBooking.API.DTOs;

public class CreateServiceDto
{
    public string Name { get; set; } = "";

    public string Description { get; set; } = "";

    public decimal Price { get; set; }

    public int DurationMinutes { get; set; }

    public int CategoryId { get; set; }

    public int AgencyId { get; set; }
}
