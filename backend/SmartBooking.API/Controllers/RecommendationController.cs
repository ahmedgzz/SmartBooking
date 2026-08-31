using Microsoft.AspNetCore.Mvc;
using SmartBooking.API.Services;

namespace SmartBooking.API.Controllers;

[ApiController]
[Route("api/recommendations")]
public class RecommendationController : ControllerBase
{
    private readonly RecommendationService _service;

    public RecommendationController(
        RecommendationService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<IActionResult> RecommendAll([FromQuery] int? categoryId, [FromQuery] int? zoneId)
    {
        var result = await _service.Recommend(categoryId, zoneId);
        return Ok(result);
    }

    [HttpGet("category/{categoryId}")]
    public async Task<IActionResult> Recommend(int categoryId, [FromQuery] int? zoneId)
    {
        var result = await _service.Recommend(categoryId, zoneId);
        return Ok(result);
    }
}