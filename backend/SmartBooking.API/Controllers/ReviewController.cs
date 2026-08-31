using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Data;
using SmartBooking.API.DTOs;
using SmartBooking.API.Models;
using SmartBooking.API.Services;
using System.Security.Claims;

namespace SmartBooking.API.Controllers;

[ApiController]
[Route("api/reviews")]
public class ReviewController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly ContentModerationService _moderationService;

    public ReviewController(
        ApplicationDbContext context,
        ContentModerationService moderationService)
    {
        _context = context;
        _moderationService = moderationService;
    }

    private int? GetCurrentUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (int.TryParse(claim, out var id))
            return id;
        return null;
    }

    // POST /api/reviews — Soumettre un avis avec modération automatique
    [HttpPost]
    public async Task<IActionResult> CreateReview([FromBody] CreateReviewDto dto)
    {
        int? clientId = GetCurrentUserId();

        if (!clientId.HasValue)
        {
            var fallback = await _context.Users.FirstOrDefaultAsync(u => u.Role == "CLIENT");
            if (fallback != null)
                clientId = fallback.Id;
            else
                return BadRequest(new { message = "Utilisateur non identifié. Veuillez vous connecter." });
        }

        if (dto.Rating < 1 || dto.Rating > 5)
            return BadRequest(new { message = "La note doit être entre 1 et 5." });

        var service = await _context.Services.FindAsync(dto.ServiceId);
        if (service == null)
            return NotFound(new { message = "Service introuvable." });

        // Vérifier qu'il n'a pas déjà laissé un avis pour ce service
        var existing = await _context.Reviews
            .FirstOrDefaultAsync(r => r.ClientId == clientId.Value && r.ServiceId == dto.ServiceId);

        if (existing != null)
            return BadRequest(new { message = "Vous avez déjà laissé un avis pour ce service." });

        // Vérifier que le client a une réservation (non annulée) pour ce service
        var hasReservation = await _context.Reservations
            .AnyAsync(r => r.ClientId == clientId.Value
                        && r.ServiceId == dto.ServiceId
                        && r.Status != "CANCELLED"
                        && r.Status != "REJECTED");

        if (!hasReservation)
            return BadRequest(new { message = "Vous devez avoir une réservation confirmée pour ce service avant de laisser un avis." });

        // Analyse automatique du contenu par ContentModerationService
        var modResult = _moderationService.Moderate(dto.Comment);

        var review = new Review
        {
            ClientId = clientId.Value,
            ServiceId = dto.ServiceId,
            Rating = dto.Rating,
            Comment = dto.Comment ?? "",
            CreatedAt = DateTime.UtcNow
        };

        if (modResult.IsFlagged)
        {
            review.Status = "Flagged";
            review.ModerationReason = modResult.Reason;
            review.IsModerated = false;

            _context.Reviews.Add(review);
            await _context.SaveChangesAsync();

            // Création de la notification / rapport pour l'Admin
            var report = new ModerationReport
            {
                ReviewId = review.Id,
                ClientId = clientId.Value,
                CommentSnippet = dto.Comment ?? "",
                Reason = modResult.Reason,
                Status = "Pending",
                CreatedAt = DateTime.UtcNow
            };

            _context.ModerationReports.Add(report);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Votre avis a été enregistré et est en attente de validation par la modération.",
                isFlagged = true,
                reviewId = review.Id
            });
        }
        else
        {
            review.Status = "Approved";
            review.IsModerated = true;

            _context.Reviews.Add(review);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Avis soumis avec succès. Merci !",
                isFlagged = false,
                reviewId = review.Id
            });
        }
    }

    // GET /api/reviews/service/{serviceId} — Avis approuvés d'un service
    [HttpGet("service/{serviceId}")]
    public async Task<IActionResult> GetByService(int serviceId)
    {
        var reviews = await _context.Reviews
            .Include(r => r.Client)
            .Where(r => r.ServiceId == serviceId && r.Status == "Approved")
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new ReviewResponseDto
            {
                Id = r.Id,
                ClientId = r.ClientId,
                ClientName = r.Client != null ? $"{r.Client.FirstName} {r.Client.LastName}" : "Client",
                ServiceId = r.ServiceId,
                ServiceName = r.Service != null ? r.Service.Name : "",
                Rating = r.Rating,
                Comment = r.Comment,
                CreatedAt = r.CreatedAt
            })
            .ToListAsync();

        return Ok(reviews);
    }

    // GET /api/reviews/my — Avis du client connecté
    [HttpGet("my")]
    public async Task<IActionResult> GetMyReviews()
    {
        int? clientId = GetCurrentUserId();

        if (!clientId.HasValue)
        {
            var fallback = await _context.Users.FirstOrDefaultAsync(u => u.Role == "CLIENT");
            if (fallback != null)
                clientId = fallback.Id;
            else
                return Ok(new List<ReviewResponseDto>());
        }

        var reviews = await _context.Reviews
            .Include(r => r.Service)
            .Where(r => r.ClientId == clientId.Value)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new
            {
                r.Id,
                r.ClientId,
                serviceId = r.ServiceId,
                serviceName = r.Service != null ? r.Service.Name : "",
                r.Rating,
                r.Comment,
                status = r.Status,
                r.CreatedAt
            })
            .ToListAsync();

        return Ok(reviews);
    }
}
