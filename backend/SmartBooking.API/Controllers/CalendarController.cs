using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Data;
using SmartBooking.API.Models;

namespace SmartBooking.API.Controllers;

[ApiController]
[Route("api/calendar")]
public class CalendarController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public CalendarController(ApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet("service/{serviceId}")]
    public async Task<IActionResult> GetByService(int serviceId)
    {
        var today = DateTime.UtcNow.Date;

        var slots = await _context.CalendarSlots
            .Where(c => c.ServiceId == serviceId && c.IsAvailable && c.Date >= today)
            .OrderBy(c => c.Date)
            .ThenBy(c => c.StartTime)
            .ToListAsync();

        // If no upcoming available slots exist, auto-generate slots based on service duration
        if (slots.Count == 0)
        {
            var service = await _context.Services.FindAsync(serviceId);
            if (service != null)
            {
                var newSlots = new List<CalendarSlot>();
                int durationMinutes = service.DurationUnit switch
                {
                    "DAY" => service.Duration * 1440,
                    "HOUR" => service.Duration * 60,
                    _ => service.Duration > 0 ? service.Duration : 60
                };

                for (int dayOffset = 0; dayOffset <= 7; dayOffset++)
                {
                    var slotDate = today.AddDays(dayOffset);

                    if (service.DurationUnit == "DAY" || durationMinutes >= 720)
                    {
                        newSlots.Add(new CalendarSlot
                        {
                            ServiceId = serviceId,
                            Date = slotDate,
                            StartTime = new TimeSpan(8, 0, 0),
                            EndTime = new TimeSpan(20, 0, 0),
                            IsAvailable = true
                        });
                        newSlots.Add(new CalendarSlot
                        {
                            ServiceId = serviceId,
                            Date = slotDate,
                            StartTime = new TimeSpan(9, 0, 0),
                            EndTime = new TimeSpan(18, 0, 0),
                            IsAvailable = true
                        });
                    }
                    else
                    {
                        // Generate slots according to duration
                        var startHours = new[] { 9, 11, 14, 16 };
                        foreach (var hour in startHours)
                        {
                            var sTime = new TimeSpan(hour, 0, 0);
                            var eTime = sTime.Add(TimeSpan.FromMinutes(durationMinutes));
                            newSlots.Add(new CalendarSlot
                            {
                                ServiceId = serviceId,
                                Date = slotDate,
                                StartTime = sTime,
                                EndTime = eTime,
                                IsAvailable = true
                            });
                        }
                    }
                }

                _context.CalendarSlots.AddRange(newSlots);
                await _context.SaveChangesAsync();

                slots = newSlots;
            }
        }

        var result = slots.Select(c => new
        {
            c.Id,
            c.ServiceId,
            date = c.Date.ToString("yyyy-MM-dd"),
            startTime = c.StartTime.ToString(@"hh\:mm"),
            endTime = c.EndTime.ToString(@"hh\:mm"),
            rawStartTime = c.StartTime,
            rawEndTime = c.EndTime,
            c.IsAvailable
        });

        return Ok(result);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CalendarSlot slot)
    {
        if (slot.ServiceId <= 0)
        {
            return BadRequest(new { message = "ServiceId obligatoire." });
        }

        slot.Date = slot.Date.Date;
        slot.IsAvailable = true;

        if (slot.EndTime <= slot.StartTime)
        {
            var service = await _context.Services.FindAsync(slot.ServiceId);
            int durationMinutes = 60;
            if (service != null)
            {
                durationMinutes = service.DurationUnit switch
                {
                    "DAY" => service.Duration * 1440,
                    "HOUR" => service.Duration * 60,
                    _ => service.Duration > 0 ? service.Duration : 60
                };
            }
            slot.EndTime = slot.StartTime.Add(TimeSpan.FromMinutes(durationMinutes));
        }

        _context.CalendarSlots.Add(slot);
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Créneau ajouté avec succès.",
            slot = new
            {
                slot.Id,
                slot.ServiceId,
                date = slot.Date.ToString("yyyy-MM-dd"),
                startTime = slot.StartTime.ToString(@"hh\:mm"),
                endTime = slot.EndTime.ToString(@"hh\:mm"),
                slot.IsAvailable
            }
        });
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] CalendarSlot updated)
    {
        var slot = await _context.CalendarSlots.FindAsync(id);

        if (slot == null)
            return NotFound(new { message = "Créneau introuvable." });

        slot.Date = updated.Date;
        slot.StartTime = updated.StartTime;
        slot.EndTime = updated.EndTime;
        slot.IsAvailable = updated.IsAvailable;

        await _context.SaveChangesAsync();

        return Ok(slot);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var slot = await _context.CalendarSlots.FindAsync(id);
        if (slot == null)
            return NotFound(new { message = "Créneau introuvable." });

        _context.CalendarSlots.Remove(slot);
        await _context.SaveChangesAsync();

        return Ok(new { message = "Créneau supprimé avec succès." });
    }
}