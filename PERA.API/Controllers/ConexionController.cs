using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PERA.API.Data;

namespace PERA.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ConexionController : ControllerBase
    {
        private readonly ConexionPostgreSQL _conexion;

        public ConexionController(ConexionPostgreSQL conexion)
        {
            _conexion = conexion;
        }

        [HttpGet]
        public async Task<IActionResult> ProbarConexion()
        {
            try
            {
                // Obtener conexion
                await using var conexion = _conexion.ObtenerConexion();

                // Abrir conexion
                await conexion.OpenAsync();

                // Consulta SQL de prueba
                string sql = "SELECT current_database()";

                await using var comando = new NpgsqlCommand(sql, conexion);

                var resultado = await comando.ExecuteScalarAsync();

                return Ok(new
                {
                    estado = "Conectado",
                    motor = "PostgreSQL",
                    baseDatos = resultado
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);

                return StatusCode(500, new
                {
                    estado = "Error",
                    mensaje = "No se pudo conectar a PostgreSQL"
                });
            }
        }
    }
}