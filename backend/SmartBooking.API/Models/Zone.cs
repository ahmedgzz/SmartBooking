namespace SmartBooking.API.Models;

public class Zone
{
    public int Id { get; set; }

    public string Name { get; set; } = "";

    public ICollection<User> Agencies { get; set; } = new List<User>();
}
