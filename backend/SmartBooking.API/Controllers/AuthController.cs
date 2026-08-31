using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Data;
using SmartBooking.API.DTOs;
using SmartBooking.API.Models;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.IdentityModel.Tokens;
using System.Text;

namespace SmartBooking.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IConfiguration _configuration;

    public AuthController(
        ApplicationDbContext context,
        IConfiguration configuration)
    {
        _context = context;
        _configuration = configuration;
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Email) || string.IsNullOrWhiteSpace(dto.Password))
            return BadRequest("Email et mot de passe sont obligatoires.");

        if (await _context.Users.AnyAsync(u => u.Email.ToLower() == dto.Email.Trim().ToLower()))
            return BadRequest("Cette adresse email est déjà associée à un compte.");

        var role = (dto.Role ?? "CLIENT").Trim().ToUpper();
        if (role != "CLIENT" && role != "AGENCY")
            role = "CLIENT";

        // Résolution des zones multiples / uniques
        List<int> targetZoneIds = new();
        if (dto.ZoneIds != null && dto.ZoneIds.Any())
        {
            targetZoneIds.AddRange(dto.ZoneIds.Where(id => id > 0).Distinct());
        }
        else if (dto.ZoneId.HasValue && dto.ZoneId.Value > 0)
        {
            targetZoneIds.Add(dto.ZoneId.Value);
        }

        // Pour les agences, vérification des champs requis
        if (role == "AGENCY")
        {
            if (string.IsNullOrWhiteSpace(dto.AgencyName) && string.IsNullOrWhiteSpace(dto.FirstName))
                return BadRequest("Le nom commercial ou la raison sociale de l'agence est obligatoire.");

            if (string.IsNullOrWhiteSpace(dto.TaxNumber))
                return BadRequest("Le Matricule Fiscal ou l'Identifiant Unique RNE est obligatoire pour vérifier l'agence.");

            if (!targetZoneIds.Any())
                return BadRequest("Veuillez sélectionner au moins une zone / ville d'implantation pour votre agence.");
        }

        var user = new User
        {
            FirstName = dto.FirstName?.Trim() ?? "",
            LastName = dto.LastName?.Trim() ?? "",
            Email = dto.Email.Trim(),
            Phone = dto.Phone?.Trim() ?? "",
            Role = role,
            ZoneId = targetZoneIds.FirstOrDefault() > 0 ? targetZoneIds.First() : null,
            AgencyName = role == "AGENCY" ? (string.IsNullOrWhiteSpace(dto.AgencyName) ? $"{dto.FirstName} {dto.LastName}".Trim() : dto.AgencyName.Trim()) : null,
            TaxNumber = role == "AGENCY" ? dto.TaxNumber?.Trim() : null,
            CommercialRegister = role == "AGENCY" ? dto.CommercialRegister?.Trim() : null,
            BusinessAddress = role == "AGENCY" ? dto.BusinessAddress?.Trim() : null,
            ApprovalStatus = role == "AGENCY" ? "Pending" : "Approved",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            CreatedAt = DateTime.UtcNow
        };

        if (targetZoneIds.Any())
        {
            var attachedZones = await _context.Zones.Where(z => targetZoneIds.Contains(z.Id)).ToListAsync();
            foreach (var z in attachedZones)
            {
                user.Zones.Add(z);
            }
        }

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        if (role == "AGENCY")
        {
            return Ok(new
            {
                message = "Votre demande de création de compte agence a été soumise avec succès. Elle est actuellement en attente de vérification et d'approbation par un administrateur.",
                approvalStatus = "Pending",
                isPendingApproval = true,
                user = new
                {
                    user.Id,
                    user.Email,
                    user.Role,
                    user.AgencyName,
                    user.ApprovalStatus,
                    zones = user.Zones.Select(z => new { z.Id, z.Name })
                }
            });
        }

        return Ok(new
        {
            message = "Compte créé avec succès",
            approvalStatus = "Approved",
            isPendingApproval = false,
            user = new
            {
                user.Id,
                user.Email,
                user.Role
            }
        });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        var email = (dto.Email ?? "").Trim().ToLower();
        var user = await _context.Users
            .Include(u => u.Zone)
            .Include(u => u.Zones)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == email);

        if (user == null)
            return Unauthorized("Email ou mot de passe incorrect.");

        if (user.IsBlocked)
            return Unauthorized("Votre compte a été suspendu/bloqué par un administrateur.");

        if (!BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
            return Unauthorized("Email ou mot de passe incorrect.");

        // Vérification du statut d'approbation pour les agences
        if (user.Role == "AGENCY")
        {
            var status = (user.ApprovalStatus ?? "Approved").Trim();
            if (status.Equals("Pending", StringComparison.OrdinalIgnoreCase))
            {
                return Unauthorized("⏳ Votre compte agence est actuellement en cours de vérification par l'administrateur. Vous recevrez l'accès dès validation de votre matricule / entreprise.");
            }
            if (status.Equals("Rejected", StringComparison.OrdinalIgnoreCase))
            {
                return Unauthorized("❌ Votre demande d'inscription d'agence a été refusée par l'administrateur. Veuillez contacter le support.");
            }
        }

        var token = GenerateToken(user);

        return Ok(new
        {
            token,
            user = new
            {
                user.Id,
                user.FirstName,
                user.LastName,
                displayName = !string.IsNullOrWhiteSpace(user.AgencyName) ? user.AgencyName : $"{user.FirstName} {user.LastName}",
                agencyName = user.AgencyName,
                taxNumber = user.TaxNumber,
                commercialRegister = user.CommercialRegister,
                businessAddress = user.BusinessAddress,
                approvalStatus = user.ApprovalStatus,
                user.Email,
                user.Phone,
                user.Role,
                zoneId = user.ZoneId,
                zoneName = user.Zones.Any() ? string.Join(", ", user.Zones.Select(z => z.Name)) : user.Zone?.Name,
                zones = user.Zones.Select(z => new { z.Id, z.Name })
            }
        });
    }

    private string GenerateToken(User user)
    {
        var claims = new[]
        {
            new Claim(
                ClaimTypes.NameIdentifier,
                user.Id.ToString()),

            new Claim(
                ClaimTypes.Email,
                user.Email),

            new Claim(
                ClaimTypes.Role,
                user.Role)
        };

        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(
                _configuration["Jwt:Key"]!));

        var credentials =
            new SigningCredentials(
                key,
                SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            claims: claims,
            expires: DateTime.UtcNow.AddHours(8),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler()
            .WriteToken(token);
    }
}