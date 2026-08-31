using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Data;
using SmartBooking.API.Models;

namespace SmartBooking.API.Controllers;

[ApiController]
[Route("api/zones")]
public class ZoneController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public ZoneController(ApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var zones = await _context.Zones
            .OrderBy(z => z.Name)
            .Select(z => new
            {
                z.Id,
                z.Name,
                agenciesCount = z.Agencies.Count(a => a.Role == "AGENCY")
            })
            .ToListAsync();

        return Ok(zones);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        var zone = await _context.Zones
            .Include(z => z.Agencies)
            .FirstOrDefaultAsync(z => z.Id == id);

        if (zone == null)
            return NotFound(new { message = "Zone introuvable." });

        return Ok(new
        {
            zone.Id,
            zone.Name,
            agencies = zone.Agencies.Where(a => a.Role == "AGENCY").Select(a => new
            {
                a.Id,
                name = $"{a.FirstName} {a.LastName}",
                a.Email,
                a.Phone
            })
        });
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Zone zone)
    {
        if (string.IsNullOrWhiteSpace(zone.Name))
            return BadRequest(new { message = "Le nom de la zone est requis." });

        var name = zone.Name.Trim();
        if (await _context.Zones.AnyAsync(z => z.Name.ToLower() == name.ToLower()))
            return BadRequest(new { message = "Cette zone existe déjà." });

        var newZone = new Zone { Name = name };
        _context.Zones.Add(newZone);
        await _context.SaveChangesAsync();

        return Ok(newZone);
    }
}
