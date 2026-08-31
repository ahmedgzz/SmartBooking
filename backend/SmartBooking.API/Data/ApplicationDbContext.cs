using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Models;

namespace SmartBooking.API.Data;

public class ApplicationDbContext : DbContext
{
    public ApplicationDbContext(
        DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Service> Services => Set<Service>();
    public DbSet<CalendarSlot> CalendarSlots => Set<CalendarSlot>();
    public DbSet<Reservation> Reservations => Set<Reservation>();
    public DbSet<Review> Reviews => Set<Review>();
    public DbSet<Zone> Zones => Set<Zone>();
    public DbSet<ModerationReport> ModerationReports => Set<ModerationReport>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // 1-to-many: Zone -> User (Primary Zone)
        modelBuilder.Entity<User>()
            .HasOne(u => u.Zone)
            .WithMany(z => z.Agencies)
            .HasForeignKey(u => u.ZoneId)
            .OnDelete(DeleteBehavior.SetNull);

        // many-to-many: User <-> Zones (Multiple Zones)
        modelBuilder.Entity<User>()
            .HasMany(u => u.Zones)
            .WithMany()
            .UsingEntity<Dictionary<string, object>>(
                "AgencyZones",
                j => j.HasOne<Zone>().WithMany().HasForeignKey("ZoneId"),
                j => j.HasOne<User>().WithMany().HasForeignKey("UserId"));
    }
}