namespace SmartBooking.API.DTOs;

public class CreateReviewDto
{
    public int ServiceId { get; set; }
    public int Rating { get; set; }       // 1 à 5
    public string Comment { get; set; } = "";
}

public class ReviewResponseDto
{
    public int Id { get; set; }
    public int ClientId { get; set; }
    public string ClientName { get; set; } = "";
    public int ServiceId { get; set; }
    public string ServiceName { get; set; } = "";
    public int Rating { get; set; }
    public string Comment { get; set; } = "";
    public DateTime CreatedAt { get; set; }
}
