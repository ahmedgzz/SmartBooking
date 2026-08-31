using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Data;

namespace SmartBooking.API.Controllers;

[ApiController]
[Route("api/admin")]
public class AdminController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public AdminController(ApplicationDbContext context)
    {
        _context = context;
    }

    // Tous les utilisateurs
    [HttpGet("users")]
    public async Task<IActionResult> GetUsers()
    {
        var users = await _context.Users
            .Include(u => u.Zone)
            .Include(u => u.Zones)
            .OrderByDescending(u => u.CreatedAt)
            .Select(u => new
            {
                u.Id,
                u.FirstName,
                u.LastName,
                name = $"{u.FirstName} {u.LastName}",
                agencyName = u.AgencyName,
                taxNumber = u.TaxNumber,
                commercialRegister = u.CommercialRegister,
                businessAddress = u.BusinessAddress,
                approvalStatus = u.ApprovalStatus ?? "Approved",
                u.Email,
                u.Phone,
                u.Role,
                isBlocked = u.IsBlocked,
                blocked = u.IsBlocked,
                zoneId = u.ZoneId,
                zoneName = u.Zones.Any() ? string.Join(", ", u.Zones.Select(z => z.Name)) : (u.Zone != null ? u.Zone.Name : null),
                zones = u.Zones.Select(z => new { z.Id, z.Name }),
                u.CreatedAt
            })
            .ToListAsync();

        return Ok(users);
    }

    // Clients
    [HttpGet("clients")]
    public async Task<IActionResult> GetClients()
    {
        var clients = await _context.Users
            .Where(u => u.Role == "CLIENT")
            .Select(u => new
            {
                u.Id,
                u.FirstName,
                u.LastName,
                name = $"{u.FirstName} {u.LastName}",
                u.Email,
                u.Phone,
                isBlocked = u.IsBlocked,
                blocked = u.IsBlocked,
                u.CreatedAt
            })
            .ToListAsync();

        return Ok(clients);
    }

    // Agences (avec détails complets de vérification et statut d'approbation)
    [HttpGet("agencies")]
    public async Task<IActionResult> GetAgencies()
    {
        var agencies = await _context.Users
            .Include(u => u.Zone)
            .Include(u => u.Zones)
            .Include(u => u.Services)
            .Where(u => u.Role == "AGENCY")
            .OrderByDescending(u => u.CreatedAt)
            .Select(u => new
            {
                u.Id,
                u.FirstName,
                u.LastName,
                name = $"{u.FirstName} {u.LastName}",
                agencyName = u.AgencyName ?? $"{u.FirstName} {u.LastName}",
                taxNumber = u.TaxNumber,
                commercialRegister = u.CommercialRegister,
                businessAddress = u.BusinessAddress,
                approvalStatus = u.ApprovalStatus ?? "Approved",
                u.Email,
                u.Phone,
                isBlocked = u.IsBlocked,
                blocked = u.IsBlocked,
                zoneId = u.ZoneId,
                zoneName = u.Zones.Any() ? string.Join(", ", u.Zones.Select(z => z.Name)) : (u.Zone != null ? u.Zone.Name : null),
                zones = u.Zones.Select(z => new { z.Id, z.Name }),
                servicesCount = u.Services.Count,
                u.CreatedAt
            })
            .ToListAsync();

        return Ok(agencies);
    }

    // Approuver une agence (Irréversible : impossible si déjà refusée)
    [HttpPut("agencies/{id}/approve")]
    public async Task<IActionResult> ApproveAgency(int id)
    {
        var agency = await _context.Users.FirstOrDefaultAsync(u => u.Id == id && u.Role == "AGENCY");
        if (agency == null)
            return NotFound(new { message = "Agence introuvable." });

        if (agency.ApprovalStatus == "Rejected")
            return BadRequest(new { message = "Cette agence a déjà été refusée. La décision de refus est définitive et irréversible." });

        if (agency.ApprovalStatus == "Approved")
            return BadRequest(new { message = "Cette agence est déjà validée." });

        agency.ApprovalStatus = "Approved";
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = $"L'agence \"{agency.AgencyName ?? agency.FirstName}\" a été validée avec succès. Elle peut désormais se connecter et gérer ses services.",
            approvalStatus = "Approved"
        });
    }

    // Refuser une agence (Irréversible : impossible si déjà acceptée)
    [HttpPut("agencies/{id}/reject")]
    public async Task<IActionResult> RejectAgency(int id)
    {
        var agency = await _context.Users.FirstOrDefaultAsync(u => u.Id == id && u.Role == "AGENCY");
        if (agency == null)
            return NotFound(new { message = "Agence introuvable." });

        if (agency.ApprovalStatus == "Approved")
            return BadRequest(new { message = "Cette agence a déjà été approuvée. La décision de validation est définitive et irréversible." });

        if (agency.ApprovalStatus == "Rejected")
            return BadRequest(new { message = "Cette demande d'agence a déjà été refusée." });

        agency.ApprovalStatus = "Rejected";
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = $"La demande de l'agence \"{agency.AgencyName ?? agency.FirstName}\" a été refusée définitivement.",
            approvalStatus = "Rejected"
        });
    }

    // Bloquer
    [HttpPut("users/{id}/block")]
    public async Task<IActionResult> BlockUser(int id)
    {
        var user = await _context.Users.FindAsync(id);

        if (user == null)
            return NotFound(new { message = "Utilisateur introuvable." });

        user.IsBlocked = true;
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Utilisateur bloqué avec succès.",
            isBlocked = true
        });
    }

    // Débloquer
    [HttpPut("users/{id}/unblock")]
    public async Task<IActionResult> UnblockUser(int id)
    {
        var user = await _context.Users.FindAsync(id);

        if (user == null)
            return NotFound(new { message = "Utilisateur introuvable." });

        user.IsBlocked = false;
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Utilisateur débloqué avec succès.",
            isBlocked = false
        });
    }

    // ==========================================
    // MODÉRATION & SIGNALEMENTS
    // ==========================================

    // Liste des signalements
    [HttpGet("reports")]
    public async Task<IActionResult> GetReports()
    {
        var reports = await _context.ModerationReports
            .Include(m => m.Client)
            .Include(m => m.Review)
                .ThenInclude(r => r!.Service)
                    .ThenInclude(s => s!.Agency)
            .OrderByDescending(m => m.CreatedAt)
            .Select(m => new
            {
                m.Id,
                m.ReviewId,
                m.ClientId,
                clientName = m.Client != null ? $"{m.Client.FirstName} {m.Client.LastName}" : "Client",
                clientEmail = m.Client != null ? m.Client.Email : "",
                clientPhone = m.Client != null ? m.Client.Phone : "",
                isClientBlocked = m.Client != null && m.Client.IsBlocked,
                comment = m.Review != null ? m.Review.Comment : m.CommentSnippet,
                m.Reason,
                m.Status,
                rating = m.Review != null ? m.Review.Rating : 0,
                serviceName = m.Review != null && m.Review.Service != null ? m.Review.Service.Name : "Service",
                agencyName = m.Review != null && m.Review.Service != null && m.Review.Service.Agency != null
                    ? $"{m.Review.Service.Agency.FirstName} {m.Review.Service.Agency.LastName}"
                    : "Agence",
                m.CreatedAt,
                m.ModeratedAt
            })
            .ToListAsync();

        return Ok(reports);
    }

    // Approuver un avis signalé (l'autoriser à s'afficher)
    [HttpPut("reports/{id}/approve")]
    public async Task<IActionResult> ApproveReport(int id)
    {
        var report = await _context.ModerationReports
            .Include(m => m.Review)
            .FirstOrDefaultAsync(m => m.Id == id);

        if (report == null)
            return NotFound(new { message = "Signalement introuvable." });

        report.Status = "Approved";
        report.ModeratedAt = DateTime.UtcNow;

        if (report.Review != null)
        {
            report.Review.Status = "Approved";
            report.Review.IsModerated = true;
        }

        await _context.SaveChangesAsync();

        return Ok(new { message = "Avis approuvé et publié avec succès." });
    }

    // Rejeter un avis signalé (l'avis reste masqué / rejeté)
    [HttpPut("reports/{id}/reject")]
    public async Task<IActionResult> RejectReport(int id)
    {
        var report = await _context.ModerationReports
            .Include(m => m.Review)
            .FirstOrDefaultAsync(m => m.Id == id);

        if (report == null)
            return NotFound(new { message = "Signalement introuvable." });

        report.Status = "Rejected";
        report.ModeratedAt = DateTime.UtcNow;

        if (report.Review != null)
        {
            report.Review.Status = "Rejected";
            report.Review.IsModerated = true;
        }

        await _context.SaveChangesAsync();

        return Ok(new { message = "Avis rejeté et masqué définitivement." });
    }

    // Toutes les réservations pour l'Admin
    [HttpGet("reservations")]
    public async Task<IActionResult> GetReservations()
    {
        try
        {
            var nowLocal = DateTime.UtcNow.AddHours(1);
            var today = DateTime.SpecifyKind(nowLocal.Date, DateTimeKind.Utc);
            var currentTime = nowLocal.TimeOfDay;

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
        }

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
}