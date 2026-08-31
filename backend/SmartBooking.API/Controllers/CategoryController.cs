using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartBooking.API.Data;
using SmartBooking.API.Models;
using SmartBooking.API.Services;

namespace SmartBooking.API.Controllers;

[ApiController]
[Route("api/categories")]
public class CategoryController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly TextSimilarityService _similarityService;

    public CategoryController(
        ApplicationDbContext context,
        TextSimilarityService similarityService)
    {
        _context = context;
        _similarityService = similarityService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var categories = await _context.Categories
            .OrderBy(c => c.Id)
            .Select(c => new
            {
                c.Id,
                c.Name,
                c.Description,
                servicesCount = c.Services.Count,
                services = c.Services.Select(s => new
                {
                    s.Id,
                    s.Name,
                    s.Price,
                    duration = s.Duration,
                    durationUnit = s.DurationUnit
                })
            })
            .ToListAsync();

        return Ok(categories);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        var category = await _context.Categories
            .Where(c => c.Id == id)
            .Select(c => new
            {
                c.Id,
                c.Name,
                c.Description,
                servicesCount = c.Services.Count,
                services = c.Services.Select(s => new
                {
                    s.Id,
                    s.Name,
                    s.Description,
                    s.Price,
                    duration = s.Duration,
                    durationUnit = s.DurationUnit,
                    agencyName = s.Agency != null ? $"{s.Agency.FirstName} {s.Agency.LastName}" : "Agence"
                })
            })
            .FirstOrDefaultAsync();

        if (category == null)
            return NotFound(new { message = "Catégorie introuvable." });

        return Ok(category);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Category category)
    {
        var name = category.Name?.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            return BadRequest(new { message = "Le nom de la catégorie est obligatoire." });
        }

        // Récupérer toutes les catégories existantes
        var existingNames = await _context.Categories
            .Select(c => c.Name)
            .ToListAsync();

        // Vérification de similarité intelligente (seuil >= 0.80)
        var similarityCheck = _similarityService.CheckSimilarity(name, existingNames, threshold: 0.80);
        if (similarityCheck.IsSimilar)
        {
            return BadRequest(new
            {
                message = "Cette catégorie existe déjà ou est très similaire à une catégorie existante.",
                similarCategory = similarityCheck.MatchedCategory,
                score = Math.Round(similarityCheck.Score * 100, 1)
            });
        }

        var newCat = new Category
        {
            Name = name,
            Description = category.Description?.Trim() ?? ""
        };

        _context.Categories.Add(newCat);
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Catégorie créée avec succès.",
            category = new
            {
                newCat.Id,
                newCat.Name,
                newCat.Description,
                servicesCount = 0
            }
        });
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] Category updated)
    {
        var category = await _context.Categories.FindAsync(id);
        if (category == null)
            return NotFound(new { message = "Catégorie introuvable." });

        var name = updated.Name?.Trim();
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { message = "Le nom de la catégorie est obligatoire." });

        // Vérifier la similarité avec les autres catégories (sauf elle-même)
        var otherNames = await _context.Categories
            .Where(c => c.Id != id)
            .Select(c => c.Name)
            .ToListAsync();

        var similarityCheck = _similarityService.CheckSimilarity(name, otherNames, threshold: 0.80);
        if (similarityCheck.IsSimilar)
        {
            return BadRequest(new
            {
                message = "Cette catégorie existe déjà ou est très similaire à une catégorie existante.",
                similarCategory = similarityCheck.MatchedCategory,
                score = Math.Round(similarityCheck.Score * 100, 1)
            });
        }

        category.Name = name;
        category.Description = updated.Description?.Trim() ?? "";

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Catégorie mise à jour avec succès.",
            category = new
            {
                category.Id,
                category.Name,
                category.Description
            }
        });
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var category = await _context.Categories
            .Include(c => c.Services)
            .FirstOrDefaultAsync(c => c.Id == id);

        if (category == null)
            return NotFound(new { message = "Catégorie introuvable." });

        if (category.Services.Any())
        {
            var fallbackCat = await _context.Categories.FirstOrDefaultAsync(c => c.Id != id);
            if (fallbackCat != null)
            {
                foreach (var s in category.Services)
                {
                    s.CategoryId = fallbackCat.Id;
                }
            }
        }

        _context.Categories.Remove(category);
        await _context.SaveChangesAsync();

        return Ok(new { message = "Catégorie supprimée avec succès." });
    }
}