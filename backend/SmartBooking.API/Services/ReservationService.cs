using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Data;
using SmartBooking.API.Models;

namespace SmartBooking.API.Services;

public class ReservationService
{
    private readonly ApplicationDbContext _context;

    public ReservationService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<(bool Success, string Message, Reservation? Reservation)> Create(
        int clientId,
        int serviceId,
        int? calendarSlotId,
        DateTime? date,
        TimeSpan? startTime,
        int? customDuration = null,
        string? customDurationUnit = null,
        decimal? customTotalPrice = null,
        string? notes = null)
    {
        var service = await _context.Services
            .Include(s => s.Agency)
            .FirstOrDefaultAsync(s => s.Id == serviceId);

        if (service == null)
            return (false, "Service introuvable.", null);

        DateTime bookingDate;
        TimeSpan bookingStartTime;
        TimeSpan bookingEndTime;

        string effectiveUnit = (!string.IsNullOrWhiteSpace(customDurationUnit) ? customDurationUnit : service.DurationUnit ?? "HOUR").Trim().ToUpper();
        int effectiveDuration = (customDuration.HasValue && customDuration.Value > 0) ? customDuration.Value : (service.Duration > 0 ? service.Duration : 1);

        if (calendarSlotId.HasValue && calendarSlotId.Value > 0)
        {
            var targetSlot = await _context.CalendarSlots
                .FirstOrDefaultAsync(c => c.Id == calendarSlotId.Value && c.ServiceId == serviceId);

            if (targetSlot == null || !targetSlot.IsAvailable)
                return (false, "Ce créneau horaire n'est plus disponible.", null);

            bookingDate = DateTime.SpecifyKind(targetSlot.Date.Date, DateTimeKind.Utc);
            bookingStartTime = targetSlot.StartTime;
            bookingEndTime = targetSlot.EndTime;
        }
        else if (date.HasValue && startTime.HasValue)
        {
            bookingDate = DateTime.SpecifyKind(date.Value.Date, DateTimeKind.Utc);
            bookingStartTime = startTime.Value;

            if (effectiveUnit == "DAY")
            {
                // Pour une location par jour : heure de fin à la même heure de prise en charge ou fin de journée
                bookingEndTime = bookingStartTime;
            }
            else if (effectiveUnit == "HOUR")
            {
                bookingEndTime = bookingStartTime.Add(TimeSpan.FromHours(effectiveDuration));
                if (bookingEndTime > TimeSpan.FromHours(24))
                {
                    bookingEndTime = TimeSpan.FromHours(23).Add(TimeSpan.FromMinutes(59));
                }
            }
            else // MINUTE
            {
                bookingEndTime = bookingStartTime.Add(TimeSpan.FromMinutes(effectiveDuration));
            }
        }
        else
        {
            return (false, "Veuillez spécifier un créneau ou une date et heure de prise en charge valides.", null);
        }

        // Conflit uniquement si une réservation ACCEPTED existe sur le même créneau pour ce service
        var conflict = await _context.Reservations.AnyAsync(r =>
            r.ServiceId == serviceId &&
            r.Date.Date == bookingDate &&
            r.Status == "ACCEPTED" &&
            r.StartTime < bookingEndTime &&
            r.EndTime > bookingStartTime);

        if (conflict)
            return (false, "Ce créneau a déjà été accepté pour une autre réservation.", null);

        var reservation = new Reservation
        {
            ClientId = clientId,
            ServiceId = serviceId,
            Date = bookingDate,
            StartTime = bookingStartTime,
            EndTime = bookingEndTime,
            Duration = effectiveDuration,
            DurationUnit = effectiveUnit,
            TotalPrice = customTotalPrice.HasValue && customTotalPrice.Value > 0
                ? customTotalPrice.Value
                : service.Price * effectiveDuration,
            Notes = notes,
            Status = "PENDING",
            CreatedAt = DateTime.UtcNow
        };

        _context.Reservations.Add(reservation);
        await _context.SaveChangesAsync();

        reservation.Service = service;

        return (true, "Demande de réservation envoyée avec succès ! En attente de confirmation par l'agence.", reservation);
    }

    public static int GetDurationInMinutes(int duration, string? durationUnit)
    {
        if (duration <= 0) duration = 1;
        return (durationUnit?.ToUpper()) switch
        {
            "DAY" => duration * 1440,
            "HOUR" => duration * 60,
            "MINUTE" => duration,
            _ => duration >= 60 ? duration : duration * 60
        };
    }
}