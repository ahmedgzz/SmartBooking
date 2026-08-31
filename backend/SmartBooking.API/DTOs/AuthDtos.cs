namespace SmartBooking.API.DTOs;

public class RegisterDto
{
    public string FirstName { get; set; } = "";
    public string LastName { get; set; } = "";
    public string Email { get; set; } = "";
    public string Password { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Role { get; set; } = "CLIENT";
    public int? ZoneId { get; set; }
    public List<int> ZoneIds { get; set; } = new();

    // Agency verification fields
    public string? AgencyName { get; set; }
    public string? TaxNumber { get; set; }
    public string? CommercialRegister { get; set; }
    public string? BusinessAddress { get; set; }
}

public class LoginDto
{
    public string Email { get; set; } = "";
    public string Password { get; set; } = "";
}