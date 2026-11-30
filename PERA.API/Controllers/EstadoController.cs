
using Microsoft.AspNetCore.Mvc;

namespace PERA.API.Controllers;

[ApiController]

[Route("api/[controller]")]

public class EstadoController : ControllerBase
{
    [HttpGet]

    public IActionResult ObtenerEstado()
    {
        return Ok(new
        {
            sistema = "Sistema de Gestion PERA",

            equipo = 6,

            estado = "API funcionando correctamente",

            baseDatos = "Pendiente de conexion"
        });
    }
}
