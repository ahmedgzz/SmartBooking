using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Data;
using SmartBooking.API.Models;
using System.Security.Claims;

namespace SmartBooking.API.Controllers;

[ApiController]
[Route("api/services")]
public class ServiceController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public ServiceController(ApplicationDbContext context)
    {
        _context = context;
    }

    private int? GetCurrentUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (int.TryParse(claim, out var id))
            return id;
        return null;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? categoryId,
        [FromQuery] int? zoneId,
        [FromQuery] string? search)
    {
        var query = _context.Services
            .Include(s => s.Category)
            .Include(s => s.Agency)
                .ThenInclude(a => a!.Zone)
            .Include(s => s.Reviews)
            .AsQueryable();

        if (categoryId.HasValue && categoryId.Value > 0)
        {
            query = query.Where(s => s.CategoryId == categoryId.Value);
        }

        if (zoneId.HasValue && zoneId.Value > 0)
        {
            query = query.Where(s => s.Agency != null && (s.Agency.ZoneId == zoneId.Value || s.Agency.Zones.Any(z => z.Id == zoneId.Value)));
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var sLower = search.Trim().ToLower();
            query = query.Where(s =>
                s.Name.ToLower().Contains(sLower) ||
                s.Description.ToLower().Contains(sLower) ||
                (s.Agency != null && (s.Agency.FirstName.ToLower().Contains(sLower) || s.Agency.LastName.ToLower().Contains(sLower) || (s.Agency.AgencyName != null && s.Agency.AgencyName.ToLower().Contains(sLower)))) ||
                (s.Category != null && s.Category.Name.ToLower().Contains(sLower)) ||
                (s.Agency != null && (
                    (s.Agency.Zone != null && s.Agency.Zone.Name.ToLower().Contains(sLower)) ||
                    s.Agency.Zones.Any(z => z.Name.ToLower().Contains(sLower))
                )));
        }

        var services = await query
            .Select(s => new
            {
                s.Id,
                s.Name,
                s.Description,
                s.Price,
                duration = s.Duration,
                durationUnit = s.DurationUnit,
                durationMinutes = s.DurationUnit == "DAY" ? s.Duration * 1440 : (s.DurationUnit == "HOUR" ? s.Duration * 60 : s.Duration),
                s.CategoryId,
                category = s.Category != null ? new { s.Category.Id, s.Category.Name } : null,
                s.AgencyId,
                agency = s.Agency != null ? new
                {
                    s.Agency.Id,
                    name = !string.IsNullOrEmpty(s.Agency.AgencyName) ? s.Agency.AgencyName : $"{s.Agency.FirstName} {s.Agency.LastName}",
                    agencyName = s.Agency.AgencyName,
                    zoneId = s.Agency.ZoneId,
                    zoneName = s.Agency.Zones.Any() ? string.Join(", ", s.Agency.Zones.Select(z => z.Name)) : (s.Agency.Zone != null ? s.Agency.Zone.Name : null),
                    zones = s.Agency.Zones.Select(z => new { z.Id, z.Name })
                } : null,
                averageRating = s.Reviews.Any(r => r.Status == "Approved")
                    ? Math.Round(s.Reviews.Where(r => r.Status == "Approved").Average(r => (double)r.Rating), 1)
                    : 4.8
            })
            .ToListAsync();

        return Ok(services);
    }

    [HttpGet("category/{categoryId}")]
    public async Task<IActionResult> GetByCategory(int categoryId, [FromQuery] int? zoneId)
    {
        return await GetAll(categoryId, zoneId, null);
    }

    [HttpGet("my-services")]
    public async Task<IActionResult> GetMyServices()
    {
        int? userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            var firstAgency = await _context.Users.FirstOrDefaultAsync(u => u.Role == "AGENCY");
            if (firstAgency != null) userId = firstAgency.Id;
            else return Ok(new List<object>());
        }

        return await GetByAgency(userId.Value);
    }

    [HttpGet("agency/{agencyId}")]
    public async Task<IActionResult> GetByAgency(int agencyId)
    {
        var services = await _context.Services
            .Include(s => s.Category)
            .Include(s => s.Agency)
                .ThenInclude(a => a!.Zone)
            .Include(s => s.CalendarSlots)
            .Include(s => s.Reservations)
            .Where(s => s.AgencyId == agencyId)
            .OrderByDescending(s => s.Id)
            .Select(s => new
            {
                s.Id,
                s.Name,
                s.Description,
                s.Price,
                duration = s.Duration,
                durationUnit = s.DurationUnit,
                durationMinutes = s.DurationUnit == "DAY" ? s.Duration * 1440 : (s.DurationUnit == "HOUR" ? s.Duration * 60 : s.Duration),
                s.CategoryId,
                category = s.Category != null ? new { s.Category.Id, s.Category.Name } : null,
                s.AgencyId,
                agency = s.Agency != null ? new
                {
                    s.Agency.Id,
                    name = $"{s.Agency.FirstName} {s.Agency.LastName}",
                    zoneId = s.Agency.ZoneId,
                    zoneName = s.Agency.Zone != null ? s.Agency.Zone.Name : null
                } : null,
                slotsCount = s.CalendarSlots.Count(c => c.IsAvailable),
                reservationsCount = s.Reservations.Count
            })
            .ToListAsync();

        return Ok(services);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        var service = await _context.Services
            .Include(s => s.Category)
            .Include(s => s.Agency)
                .ThenInclude(a => a!.Zone)
            .Include(s => s.CalendarSlots)
            .Include(s => s.Reviews)
            .FirstOrDefaultAsync(s => s.Id == id);

        if (service == null)
            return NotFound(new { message = "Service introuvable." });

        return Ok(new
        {
            service.Id,
            service.Name,
            service.Description,
            service.Price,
            duration = service.Duration,
            durationUnit = service.DurationUnit,
            durationMinutes = service.DurationUnit == "DAY" ? service.Duration * 1440 : (service.DurationUnit == "HOUR" ? service.Duration * 60 : service.Duration),
            service.CategoryId,
            category = service.Category != null ? new { service.Category.Id, service.Category.Name } : null,
            service.AgencyId,
            agency = service.Agency != null ? new
            {
                service.Agency.Id,
                name = $"{service.Agency.FirstName} {service.Agency.LastName}",
                zoneId = service.Agency.ZoneId,
                zoneName = service.Agency.Zone != null ? service.Agency.Zone.Name : null
            } : null,
            calendarSlots = service.CalendarSlots.Where(c => c.IsAvailable).OrderBy(c => c.Date).ThenBy(c => c.StartTime)
        });
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Service service)
    {
        int? userId = GetCurrentUserId();

        if (service.AgencyId <= 0)
        {
            if (userId.HasValue)
            {
                service.AgencyId = userId.Value;
            }
            else
            {
                var agency = await _context.Users.FirstOrDefaultAsync(u => u.Role == "AGENCY");
                if (agency != null) service.AgencyId = agency.Id;
            }
        }

        var agencyUser = await _context.Users.FindAsync(service.AgencyId);
        if (agencyUser == null || agencyUser.Role != "AGENCY")
        {
            return BadRequest(new { message = "Agence invalide ou introuvable." });
        }

        // Normaliser l'unité de durée
        if (string.IsNullOrWhiteSpace(service.DurationUnit))
        {
            service.DurationUnit = service.Duration >= 60 && service.Duration % 60 == 0 ? "HOUR" : "MINUTE";
        }
        else
        {
            service.DurationUnit = service.DurationUnit.Trim().ToUpper();
            if (service.DurationUnit != "MINUTE" && service.DurationUnit != "HOUR" && service.DurationUnit != "DAY")
            {
                service.DurationUnit = "HOUR";
            }
        }

        if (service.Duration <= 0) service.Duration = 1;

        // Validate Category
        if (service.CategoryId > 0)
        {
            var cat = await _context.Categories.FindAsync(service.CategoryId);
            if (cat == null)
            {
                var firstCat = await _context.Categories.FirstOrDefaultAsync();
                if (firstCat != null) service.CategoryId = firstCat.Id;
            }
        }
        else
        {
            var firstCat = await _context.Categories.FirstOrDefaultAsync();
            if (firstCat != null) service.CategoryId = firstCat.Id;
        }

        _context.Services.Add(service);
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Service créé avec succès.",
            service = new
            {
                service.Id,
                service.Name,
                service.Description,
                service.Price,
                duration = service.Duration,
                durationUnit = service.DurationUnit,
                service.CategoryId,
                service.AgencyId
            }
        });
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] Service updated)
    {
        var service = await _context.Services.FindAsync(id);

        if (service == null)
            return NotFound(new { message = "Service introuvable." });

        service.Name = updated.Name;
        service.Description = updated.Description;
        service.Price = updated.Price;
        service.Duration = updated.Duration > 0 ? updated.Duration : 1;

        if (!string.IsNullOrWhiteSpace(updated.DurationUnit))
        {
            var unit = updated.DurationUnit.Trim().ToUpper();
            if (unit == "MINUTE" || unit == "HOUR" || unit == "DAY")
            {
                service.DurationUnit = unit;
            }
        }

        if (updated.CategoryId > 0)
        {
            service.CategoryId = updated.CategoryId;
        }

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Service mis à jour avec succès.",
            service
        });
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var service = await _context.Services
            .Include(s => s.CalendarSlots)
            .Include(s => s.Reservations)
            .FirstOrDefaultAsync(s => s.Id == id);

        if (service == null)
            return NotFound(new { message = "Service introuvable." });

        _context.CalendarSlots.RemoveRange(service.CalendarSlots);
        _context.Reservations.RemoveRange(service.Reservations);
        _context.Services.Remove(service);

        await _context.SaveChangesAsync();

        return Ok(new { message = "Service supprimé avec succès." });
    }
}