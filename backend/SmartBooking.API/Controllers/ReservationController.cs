using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Data;
using SmartBooking.API.DTOs;
using SmartBooking.API.Services;
using System.Security.Claims;

namespace SmartBooking.API.Controllers;

[ApiController]
[Route("api/reservations")]
public class ReservationController : ControllerBase
{
    private readonly ReservationService _service;
    private readonly ApplicationDbContext _context;

    public ReservationController(
        ReservationService service,
        ApplicationDbContext context)
    {
        _service = service;
        _context = context;
    }

    private int? GetCurrentUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (int.TryParse(claim, out var id))
            return id;
        return null;
    }

    private string? GetCurrentUserRole()
    {
        return User.FindFirst(ClaimTypes.Role)?.Value;
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateReservationDto dto)
    {
        int clientId = dto.ClientId ?? GetCurrentUserId() ?? 0;

        if (clientId <= 0)
        {
            var fallbackClient = await _context.Users.FirstOrDefaultAsync(u => u.Role == "CLIENT");
            if (fallbackClient != null)
                clientId = fallbackClient.Id;
            else
                return BadRequest(new { message = "Utilisateur client non identifié. Veuillez vous connecter." });
        }

        TimeSpan? startTimeParsed = null;
        if (!string.IsNullOrWhiteSpace(dto.StartTime))
        {
            if (TimeSpan.TryParse(dto.StartTime, out var ts))
                startTimeParsed = ts;
            else
                return BadRequest(new { message = "Format d'heure invalide. Utilisez HH:mm ou HH:mm:ss." });
        }

        var result = await _service.Create(
            clientId,
            dto.ServiceId,
            dto.CalendarSlotId,
            dto.Date,
            startTimeParsed,
            dto.Duration,
            dto.DurationUnit,
            dto.TotalPrice,
            dto.Notes);

        if (!result.Success)
            return BadRequest(new { message = result.Message });

        return Ok(new
        {
            message = result.Message,
            reservation = result.Reservation
        });
    }

    private async Task AutoCancelExpiredReservationsAsync()
    {
        try
        {
            var nowLocal = DateTime.UtcNow.AddHours(1); // Heure locale (UTC+1)
            var today = DateTime.SpecifyKind(nowLocal.Date, DateTimeKind.Utc);
            var currentTime = nowLocal.TimeOfDay;

            // Annuler automatiquement toutes les réservations EN ATTENTE dont la date/heure est passée
            var expiredList = await _context.Reservations
                .Where(r => r.Status == "PENDING" && 
                    (r.Date < today || (r.Date == today && r.StartTime < currentTime)))
                .ToListAsync();

            if (expiredList.Count > 0)
            {
                foreach (var res in expiredList)
                {
                    res.Status = "CANCELLED";
                }
                await _context.SaveChangesAsync();
            }
        }
        catch
        {
            // Ignorer si échec silencieux
        }
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        await AutoCancelExpiredReservationsAsync();

        var reservations = await _context.Reservations
            .Include(r => r.Client)
            .Include(r => r.Service)
                .ThenInclude(s => s!.Category)
            .Include(r => r.Service)
                .ThenInclude(s => s!.Agency)
                    .ThenInclude(a => a!.Zone)
            .OrderByDescending(r => r.Date)
            .ThenByDescending(r => r.StartTime)
            .Select(r => new
            {
                r.Id,
                r.ClientId,
                clientName = r.Client != null ? $"{r.Client.FirstName} {r.Client.LastName}" : "Client",
                clientEmail = r.Client != null ? r.Client.Email : "",
                clientPhone = r.Client != null ? r.Client.Phone : "",
                r.ServiceId,
                serviceName = r.Service != null ? r.Service.Name : "Service",
                serviceDescription = r.Service != null ? r.Service.Description : "",
                servicePrice = r.TotalPrice > 0 ? r.TotalPrice : (r.Service != null ? r.Service.Price : 0),
                duration = r.Duration > 0 ? r.Duration : (r.Service != null ? r.Service.Duration : 1),
                durationUnit = !string.IsNullOrEmpty(r.DurationUnit) ? r.DurationUnit : (r.Service != null ? r.Service.DurationUnit : "HOUR"),
                totalPrice = r.TotalPrice > 0 ? r.TotalPrice : (r.Service != null ? r.Service.Price : 0),
                notes = r.Notes ?? "",
                agencyId = r.Service != null ? r.Service.AgencyId : 0,
                agencyName = r.Service != null && r.Service.Agency != null ? $"{r.Service.Agency.FirstName} {r.Service.Agency.LastName}" : "Agence",
                zoneName = r.Service != null && r.Service.Agency != null && r.Service.Agency.Zone != null ? r.Service.Agency.Zone.Name : "",
                date = r.Date.ToString("yyyy-MM-dd"),
                startTime = r.StartTime.ToString(@"hh\:mm"),
                endTime = r.EndTime.ToString(@"hh\:mm"),
                status = r.Status,
                createdAt = r.CreatedAt
            })
            .ToListAsync();

        return Ok(reservations);
    }

    [HttpGet("my")]
    public async Task<IActionResult> GetMyReservations()
    {
        await AutoCancelExpiredReservationsAsync();

        int? userId = GetCurrentUserId();

        if (!userId.HasValue)
        {
            var fallbackClient = await _context.Users.FirstOrDefaultAsync(u => u.Role == "CLIENT");
            if (fallbackClient != null)
                userId = fallbackClient.Id;
            else
                return Ok(new List<object>());
        }

        return await GetClientReservations(userId.Value);
    }

    [HttpGet("client")]
    public async Task<IActionResult> GetClientReservationsQuery()
    {
        return await GetMyReservations();
    }

    [HttpGet("client/{clientId}")]
    public async Task<IActionResult> GetClientReservations(int clientId)
    {
        await AutoCancelExpiredReservationsAsync();

        var reservations = await _context.Reservations
            .Include(r => r.Service)
                .ThenInclude(s => s!.Category)
            .Include(r => r.Service)
                .ThenInclude(s => s!.Agency)
                    .ThenInclude(a => a!.Zone)
            .Where(r => r.ClientId == clientId)
            .OrderByDescending(r => r.Date)
            .ThenByDescending(r => r.StartTime)
            .Select(r => new
            {
                r.Id,
                r.ClientId,
                r.ServiceId,
                serviceName = r.Service != null ? r.Service.Name : "Service",
                serviceDescription = r.Service != null ? r.Service.Description : "",
                servicePrice = r.TotalPrice > 0 ? r.TotalPrice : (r.Service != null ? r.Service.Price : 0),
                duration = r.Duration > 0 ? r.Duration : (r.Service != null ? r.Service.Duration : 1),
                durationUnit = !string.IsNullOrEmpty(r.DurationUnit) ? r.DurationUnit : (r.Service != null ? r.Service.DurationUnit : "HOUR"),
                totalPrice = r.TotalPrice > 0 ? r.TotalPrice : (r.Service != null ? r.Service.Price : 0),
                notes = r.Notes ?? "",
                agencyName = r.Service != null && r.Service.Agency != null ? $"{r.Service.Agency.FirstName} {r.Service.Agency.LastName}" : "Agence",
                zoneName = r.Service != null && r.Service.Agency != null && r.Service.Agency.Zone != null ? r.Service.Agency.Zone.Name : "",
                date = r.Date.ToString("yyyy-MM-dd"),
                startTime = r.StartTime.ToString(@"hh\:mm"),
                endTime = r.EndTime.ToString(@"hh\:mm"),
                status = r.Status,
                createdAt = r.CreatedAt
            })
            .ToListAsync();

        return Ok(reservations);
    }

    [HttpGet("agency")]
    public async Task<IActionResult> GetAgencyReservations()
    {
        await AutoCancelExpiredReservationsAsync();

        int? userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            var agency = await _context.Users.FirstOrDefaultAsync(u => u.Role == "AGENCY");
            if (agency != null) userId = agency.Id;
            else return Ok(new List<object>());
        }

        return await GetReservationsForAgency(userId.Value);
    }

    [HttpGet("agency/{agencyId}")]
    public async Task<IActionResult> GetReservationsForAgency(int agencyId)
    {
        await AutoCancelExpiredReservationsAsync();

        var reservations = await _context.Reservations
            .Include(r => r.Client)
            .Include(r => r.Service)
            .Where(r => r.Service != null && r.Service.AgencyId == agencyId)
            .OrderByDescending(r => r.Date)
            .ThenByDescending(r => r.StartTime)
            .Select(r => new
            {
                r.Id,
                r.ClientId,
                clientName = r.Client != null ? $"{r.Client.FirstName} {r.Client.LastName}" : "Client",
                clientEmail = r.Client != null ? r.Client.Email : "",
                clientPhone = r.Client != null ? r.Client.Phone : "",
                r.ServiceId,
                serviceName = r.Service != null ? r.Service.Name : "Service",
                servicePrice = r.TotalPrice > 0 ? r.TotalPrice : (r.Service != null ? r.Service.Price : 0),
                duration = r.Duration > 0 ? r.Duration : (r.Service != null ? r.Service.Duration : 1),
                durationUnit = !string.IsNullOrEmpty(r.DurationUnit) ? r.DurationUnit : (r.Service != null ? r.Service.DurationUnit : "HOUR"),
                totalPrice = r.TotalPrice > 0 ? r.TotalPrice : (r.Service != null ? r.Service.Price : 0),
                notes = r.Notes ?? "",
                date = r.Date.ToString("yyyy-MM-dd"),
                startTime = r.StartTime.ToString(@"hh\:mm"),
                endTime = r.EndTime.ToString(@"hh\:mm"),
                status = r.Status,
                createdAt = r.CreatedAt
            })
            .ToListAsync();

        return Ok(reservations);
    }

    [HttpPut("{id}/accept")]
    public async Task<IActionResult> Accept(int id)
    {
        var reservation = await _context.Reservations
            .Include(r => r.Service)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (reservation == null)
            return NotFound(new { message = "Réservation introuvable." });

        int? currentUserId = GetCurrentUserId();
        string? currentUserRole = GetCurrentUserRole();

        // Seule l'agence propriétaire du service (ou un ADMIN) peut accepter
        if (currentUserId.HasValue && currentUserRole != "ADMIN")
        {
            if (reservation.Service != null && reservation.Service.AgencyId != currentUserId.Value)
            {
                return Forbid();
            }
        }

        reservation.Status = "ACCEPTED";

        // Bloquer le créneau correspondant pour éviter une double réservation
        var slot = await _context.CalendarSlots.FirstOrDefaultAsync(c =>
            c.ServiceId == reservation.ServiceId &&
            c.Date.Date == reservation.Date.Date &&
            c.StartTime == reservation.StartTime);

        if (slot != null)
        {
            slot.IsAvailable = false;
        }

        await _context.SaveChangesAsync();

        return Ok(new { message = "Réservation acceptée avec succès.", status = "ACCEPTED" });
    }

    [HttpPut("{id}/reject")]
    public async Task<IActionResult> Reject(int id)
    {
        var reservation = await _context.Reservations
            .Include(r => r.Service)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (reservation == null)
            return NotFound(new { message = "Réservation introuvable." });

        // Une réservation déjà confirmée / acceptée ne peut plus être annulée ou rejetée
        if (reservation.Status == "ACCEPTED" || reservation.Status == "CONFIRMED")
        {
            return BadRequest(new { message = "Une réservation confirmée ne peut plus être annulée ou refusée." });
        }

        int? currentUserId = GetCurrentUserId();
        string? currentUserRole = GetCurrentUserRole();

        // Seule l'agence propriétaire du service (ou un ADMIN) peut refuser
        if (currentUserId.HasValue && currentUserRole != "ADMIN")
        {
            if (reservation.Service != null && reservation.Service.AgencyId != currentUserId.Value)
            {
                return Forbid();
            }
        }

        reservation.Status = "REJECTED";

        // Libérer le créneau
        var slot = await _context.CalendarSlots.FirstOrDefaultAsync(c =>
            c.ServiceId == reservation.ServiceId &&
            c.Date.Date == reservation.Date.Date &&
            c.StartTime == reservation.StartTime);

        if (slot != null)
        {
            slot.IsAvailable = true;
        }

        await _context.SaveChangesAsync();

        return Ok(new { message = "Réservation refusée.", status = "REJECTED" });
    }

    [HttpPut("{id}/confirm")]
    public async Task<IActionResult> Confirm(int id)
    {
        return await Accept(id);
    }

    [HttpPut("{id}/cancel")]
    public async Task<IActionResult> Cancel(int id)
    {
        var reservation = await _context.Reservations.FindAsync(id);

        if (reservation == null)
            return NotFound(new { message = "Réservation introuvable." });

        // Une réservation déjà confirmée / acceptée ne peut plus être annulée
        if (reservation.Status == "ACCEPTED" || reservation.Status == "CONFIRMED")
        {
            return BadRequest(new { message = "Une réservation confirmée ne peut plus être annulée par le client." });
        }

        reservation.Status = "CANCELLED";

        var slot = await _context.CalendarSlots.FirstOrDefaultAsync(c =>
            c.ServiceId == reservation.ServiceId &&
            c.Date.Date == reservation.Date.Date &&
            c.StartTime == reservation.StartTime);

        if (slot != null)
        {
            slot.IsAvailable = true;
        }

        await _context.SaveChangesAsync();

        return Ok(new { message = "Réservation annulée avec succès.", status = "CANCELLED" });
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        return await Cancel(id);
    }
}