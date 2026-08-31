using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Data;

namespace SmartBooking.API.Services;

public class RecommendationService
{
    private readonly ApplicationDbContext _context;

    public RecommendationService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<object> Recommend(int? categoryId = null, int? zoneId = null)
    {
        var query = _context.Services
            .Include(s => s.Agency)
                .ThenInclude(a => a!.Zone)
            .Include(s => s.Reviews)
            .Include(s => s.CalendarSlots)
            .Include(s => s.Category)
            .AsQueryable();

        if (categoryId.HasValue && categoryId.Value > 0)
        {
            query = query.Where(s => s.CategoryId == categoryId.Value);
        }

        if (zoneId.HasValue && zoneId.Value > 0)
        {
            query = query.Where(s => s.Agency != null && s.Agency.ZoneId == zoneId.Value);
        }

        var services = await query.ToListAsync();

        var result = services.Select(s =>
        {
            var approvedReviews = s.Reviews.Where(r => r.Status == "Approved").ToList();
            var rating = approvedReviews.Any()
                ? approvedReviews.Average(r => r.Rating)
                : 4.8; // Default good rating if unreviewed

            var availability = s.CalendarSlots.Count(c => c.IsAvailable);

            var ratingScore = (rating / 5.0) * 100;
            var availabilityScore = Math.Min(availability * 15, 100);
            var priceScore = Math.Max(0, 100 - ((double)s.Price * 0.5));

            var score = (ratingScore * 0.4) + (availabilityScore * 0.3) + (priceScore * 0.3);

            string agencyName = s.Agency != null
                ? $"{s.Agency.FirstName} {s.Agency.LastName}"
                : "Agence SmartBooking";

            string zoneName = s.Agency?.Zone?.Name ?? "Non spécifiée";

            return new
            {
                serviceId = s.Id,
                id = s.Id,
                service = s.Name,
                name = agencyName,
                agency = agencyName,
                agencyName = agencyName,
                categoryName = s.Category != null ? s.Category.Name : "Service",
                categoryId = s.CategoryId,
                zoneName = zoneName,
                zoneId = s.Agency?.ZoneId,
                duration = s.Duration,
                durationUnit = s.DurationUnit,
                rating = Math.Round(rating, 1),
                averageRating = Math.Round(rating, 1),
                price = s.Price,
                score = $"{Math.Round(score, 0)}%",
                numericScore = Math.Round(score, 2),
                availableSlotsCount = availability,
                description = s.Description
            };
        })
        .OrderByDescending(x => x.numericScore)
        .ToList();

        return result;
    }
}