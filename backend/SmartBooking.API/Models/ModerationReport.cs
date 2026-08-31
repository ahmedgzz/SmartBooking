namespace SmartBooking.API.Models;

public class ModerationReport
{
    public int Id { get; set; }

    public int ReviewId { get; set; }
    public Review? Review { get; set; }

    public int ClientId { get; set; }
    public User? Client { get; set; }

    public string CommentSnippet { get; set; } = "";
    public string Reason { get; set; } = "";

    // Pending, Approved, Rejected
    public string Status { get; set; } = "Pending";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ModeratedAt { get; set; }
}
