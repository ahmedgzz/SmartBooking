using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Models;

namespace SmartBooking.API.Data;

public static class DbInitializer
{
    public static async Task InitializeAsync(IServiceProvider serviceProvider)
    {
        using var scope = serviceProvider.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<ApplicationDbContext>>();

        try
        {
            await context.Database.EnsureCreatedAsync();

            // S'assurer que les nouvelles colonnes de vérification d'agence existent dans PostgreSQL
            try
            {
                await context.Database.ExecuteSqlRawAsync(@"
                    ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""AgencyName"" text;
                    ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""TaxNumber"" text;
                    ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""CommercialRegister"" text;
                    ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""BusinessAddress"" text;
                    ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""ApprovalStatus"" text DEFAULT 'Approved';
                    CREATE TABLE IF NOT EXISTS ""AgencyZones"" (
                        ""UserId"" integer NOT NULL,
                        ""ZoneId"" integer NOT NULL,
                        CONSTRAINT ""PK_AgencyZones"" PRIMARY KEY (""UserId"", ""ZoneId"")
                    );
                ");
            }
            catch (Exception exSql)
            {
                logger.LogInformation("Colonnes Users ou AgencyZones déjà synchronisées: {Message}", exSql.Message);
            }

            // Seed des 24 Gouvernorats de Tunisie
            var tunisianGovernorates = new List<string>
            {
                "Ariana",
                "Béja",
                "Ben Arous",
                "Bizerte",
                "Gabès",
                "Gafsa",
                "Jendouba",
                "Kairouan",
                "Kasserine",
                "Kébili",
                "Le Kef",
                "Mahdia",
                "La Manouba",
                "Médenine",
                "Monastir",
                "Nabeul",
                "Sfax",
                "Sidi Bouzid",
                "Siliana",
                "Sousse",
                "Tataouine",
                "Tozeur",
                "Tunis",
                "Zaghouan",
                "La Marsa"
            };

            foreach (var govName in tunisianGovernorates)
            {
                if (!await context.Zones.AnyAsync(z => z.Name.ToLower() == govName.ToLower()))
                {
                    context.Zones.Add(new Zone { Name = govName });
                }
            }
            await context.SaveChangesAsync();

            var zoneTunis = await context.Zones.FirstOrDefaultAsync(z => z.Name == "Tunis");
            var zoneMarsa = await context.Zones.FirstOrDefaultAsync(z => z.Name == "La Marsa");
            var zoneSousse = await context.Zones.FirstOrDefaultAsync(z => z.Name == "Sousse");

            // Seed Users
            if (!await context.Users.AnyAsync())
            {
                var admin = new User
                {
                    FirstName = "Admin",
                    LastName = "System",
                    Email = "admin@smartbooking.com",
                    Role = "ADMIN",
                    ApprovalStatus = "Approved",
                    Phone = "12345678",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin123!"),
                    CreatedAt = DateTime.UtcNow
                };

                var agency1 = new User
                {
                    FirstName = "AutoDrive",
                    LastName = "Services",
                    AgencyName = "AutoDrive Services SARL",
                    TaxNumber = "1458923/A/P/M/000",
                    CommercialRegister = "RC-B202100492",
                    BusinessAddress = "Avenue Habib Bourguiba, Tunis",
                    Email = "agency@smartbooking.com",
                    Role = "AGENCY",
                    ApprovalStatus = "Approved",
                    Phone = "98765432",
                    ZoneId = zoneTunis?.Id,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("Agency123!"),
                    CreatedAt = DateTime.UtcNow
                };
                if (zoneTunis != null) agency1.Zones.Add(zoneTunis);

                var agency2 = new User
                {
                    FirstName = "Salon",
                    LastName = "Élégance",
                    AgencyName = "Salon Élégance & Beauté",
                    TaxNumber = "1298456/B/P/M/000",
                    CommercialRegister = "RC-B201948201",
                    BusinessAddress = "Rue de la Plage, La Marsa",
                    Email = "elegance@smartbooking.com",
                    Role = "AGENCY",
                    ApprovalStatus = "Approved",
                    Phone = "55443322",
                    ZoneId = zoneMarsa?.Id ?? zoneTunis?.Id,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("Agency123!"),
                    CreatedAt = DateTime.UtcNow
                };
                if (zoneMarsa != null) agency2.Zones.Add(zoneMarsa);
                if (zoneTunis != null && zoneMarsa != zoneTunis) agency2.Zones.Add(zoneTunis);

                var client = new User
                {
                    FirstName = "Mohamed",
                    LastName = "Ali",
                    Email = "client@smartbooking.com",
                    Role = "CLIENT",
                    ApprovalStatus = "Approved",
                    Phone = "22334455",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("Client123!"),
                    CreatedAt = DateTime.UtcNow
                };

                context.Users.AddRange(admin, agency1, agency2, client);
                await context.SaveChangesAsync();
            }
            else
            {
                // Update existing agencies with default approval status and details if missing
                var existingAgencies = await context.Users.Include(u => u.Zones).Where(u => u.Role == "AGENCY").ToListAsync();
                foreach (var ag in existingAgencies)
                {
                    bool isOfficialDemo = ag.Email == "agency@smartbooking.com" || ag.Email == "elegance@smartbooking.com";
                    if (string.IsNullOrEmpty(ag.ApprovalStatus))
                    {
                        ag.ApprovalStatus = isOfficialDemo ? "Approved" : "Pending";
                    }
                    if (string.IsNullOrEmpty(ag.AgencyName)) ag.AgencyName = $"{ag.FirstName} {ag.LastName}".Trim();
                    if (string.IsNullOrEmpty(ag.TaxNumber) && isOfficialDemo) ag.TaxNumber = "1000000/A/P/M/000";
                    if (string.IsNullOrEmpty(ag.BusinessAddress) && isOfficialDemo) ag.BusinessAddress = "Tunis, Tunisie";
                    if (ag.ZoneId == null) ag.ZoneId = zoneTunis?.Id;
                    if (!ag.Zones.Any() && ag.ZoneId.HasValue)
                    {
                        var z = await context.Zones.FindAsync(ag.ZoneId.Value);
                        if (z != null) ag.Zones.Add(z);
                    }
                }
                await context.SaveChangesAsync();
            }

            // Seed Categories
            if (!await context.Categories.AnyAsync())
            {
                var categories = new List<Category>
                {
                    new() { Name = "Location de voitures", Description = "Louez une voiture rapidement et simplement." },
                    new() { Name = "Coiffure", Description = "Trouvez les meilleurs salons de coiffure et stylistes." },
                    new() { Name = "Médecin", Description = "Prenez rendez-vous avec des professionnels de santé." },
                    new() { Name = "Beauté & Bien-être", Description = "Découvrez nos soins, spas et instituts de beauté." },
                    new() { Name = "Sport & Fitness", Description = "Réservez des cours et séances d'entraînement." },
                    new() { Name = "Services divers", Description = "Réparation, maintenance et services à domicile." }
                };

                context.Categories.AddRange(categories);
                await context.SaveChangesAsync();
            }

            // Seed Services
            if (!await context.Services.AnyAsync())
            {
                var agency1 = await context.Users.FirstOrDefaultAsync(u => u.Email == "agency@smartbooking.com");
                var agency2 = await context.Users.FirstOrDefaultAsync(u => u.Email == "elegance@smartbooking.com");
                var catVoiture = await context.Categories.FirstOrDefaultAsync(c => c.Name.Contains("voiture"));
                var catCoiffure = await context.Categories.FirstOrDefaultAsync(c => c.Name.Contains("Coiffure"));

                if (agency1 != null && catVoiture != null)
                {
                    var s1 = new Service
                    {
                        Name = "Location SUV Premium",
                        Description = "Véhicule tout terrain confortable avec boîte automatique et GPS inclus.",
                        Price = 120,
                        Duration = 1,
                        DurationUnit = "DAY",
                        CategoryId = catVoiture.Id,
                        AgencyId = agency1.Id
                    };

                    var s2 = new Service
                    {
                        Name = "Location Citadine Economique",
                        Description = "Idéale pour la ville, faible consommation de carburant.",
                        Price = 60,
                        Duration = 1,
                        DurationUnit = "DAY",
                        CategoryId = catVoiture.Id,
                        AgencyId = agency1.Id
                    };

                    context.Services.AddRange(s1, s2);
                }

                if (agency2 != null && catCoiffure != null)
                {
                    var s3 = new Service
                    {
                        Name = "Coupe & Coiffage Tendance",
                        Description = "Shampoing traitant, coupe personnalisée et coiffage professionnel.",
                        Price = 35,
                        Duration = 1,
                        DurationUnit = "HOUR",
                        CategoryId = catCoiffure.Id,
                        AgencyId = agency2.Id
                    };

                    var s4 = new Service
                    {
                        Name = "Coloration & Soin Kératine",
                        Description = "Soin capillaire complet pour sublimer votre chevelure.",
                        Price = 80,
                        Duration = 2,
                        DurationUnit = "HOUR",
                        CategoryId = catCoiffure.Id,
                        AgencyId = agency2.Id
                    };

                    context.Services.AddRange(s3, s4);
                }

                await context.SaveChangesAsync();
            }
            else
            {
                // Fix existing services with incorrect duration / unit
                var existingServices = await context.Services.ToListAsync();
                foreach (var s in existingServices)
                {
                    if (s.Name.ToLower().Contains("location") || s.Name.ToLower().Contains("voiture") || s.Name.ToLower().Contains("suv"))
                    {
                        s.Duration = 1;
                        s.DurationUnit = "DAY";
                    }
                    else if (s.Duration >= 1440 && s.DurationUnit == "HOUR")
                    {
                        s.Duration = 1;
                        s.DurationUnit = "DAY";
                    }
                    else if (string.IsNullOrEmpty(s.DurationUnit))
                    {
                        s.DurationUnit = "HOUR";
                        if (s.Duration <= 0) s.Duration = 1;
                    }
                }
                await context.SaveChangesAsync();
            }

            // Seed Calendar Slots (ensure upcoming slots exist)
            var todayDate = DateTime.UtcNow.Date;
            if (!await context.CalendarSlots.AnyAsync(c => c.Date >= todayDate && c.IsAvailable))
            {
                var services = await context.Services.ToListAsync();

                foreach (var service in services)
                {
                    int durationMin = service.DurationUnit switch
                    {
                        "DAY" => service.Duration * 1440,
                        "HOUR" => service.Duration * 60,
                        _ => service.Duration > 0 ? service.Duration : 60
                    };

                    for (int dayOffset = 0; dayOffset <= 7; dayOffset++)
                    {
                        var slotDate = todayDate.AddDays(dayOffset);

                        if (service.DurationUnit == "DAY" || durationMin >= 720)
                        {
                            context.CalendarSlots.Add(new CalendarSlot
                            {
                                ServiceId = service.Id,
                                Date = slotDate,
                                StartTime = new TimeSpan(8, 0, 0),
                                EndTime = new TimeSpan(20, 0, 0),
                                IsAvailable = true
                            });

                            context.CalendarSlots.Add(new CalendarSlot
                            {
                                ServiceId = service.Id,
                                Date = slotDate,
                                StartTime = new TimeSpan(9, 0, 0),
                                EndTime = new TimeSpan(18, 0, 0),
                                IsAvailable = true
                            });
                        }
                        else
                        {
                            context.CalendarSlots.Add(new CalendarSlot
                            {
                                ServiceId = service.Id,
                                Date = slotDate,
                                StartTime = new TimeSpan(9, 0, 0),
                                EndTime = new TimeSpan(10, 0, 0),
                                IsAvailable = true
                            });

                            context.CalendarSlots.Add(new CalendarSlot
                            {
                                ServiceId = service.Id,
                                Date = slotDate,
                                StartTime = new TimeSpan(11, 0, 0),
                                EndTime = new TimeSpan(12, 0, 0),
                                IsAvailable = true
                            });

                            context.CalendarSlots.Add(new CalendarSlot
                            {
                                ServiceId = service.Id,
                                Date = slotDate,
                                StartTime = new TimeSpan(14, 0, 0),
                                EndTime = new TimeSpan(15, 0, 0),
                                IsAvailable = true
                            });

                            context.CalendarSlots.Add(new CalendarSlot
                            {
                                ServiceId = service.Id,
                                Date = slotDate,
                                StartTime = new TimeSpan(16, 0, 0),
                                EndTime = new TimeSpan(17, 0, 0),
                                IsAvailable = true
                            });
                        }
                    }
                }

                await context.SaveChangesAsync();
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "DbInitializer: Erreur lors de l'initialisation de la base de données.");
        }
    }
}
