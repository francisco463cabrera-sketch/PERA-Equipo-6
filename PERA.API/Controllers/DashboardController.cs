using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PERA.API.Data;
using PERA.API.Services;

namespace PERA.API.Controllers;

// Pendiente: proteger el acceso mediante autenticacion y rol COORDINADOR.
[ApiController]
[Authorize(Roles = "COORDINADOR")]
[CoordinadorDelToken]
[Route("api/[controller]")]
public class DashboardController : ControllerBase
{
    private readonly ConexionPostgreSQL _conexion;

    public DashboardController(ConexionPostgreSQL conexion)
    {
        _conexion = conexion;
    }

    [HttpGet]
    public async Task<IActionResult> Obtener(CancellationToken cancellationToken)
    {
        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync(cancellationToken);

        // Una misma instantanea para todos los indicadores del panel.
        await using var transaccion = await conexion.BeginTransactionAsync(
            System.Data.IsolationLevel.RepeatableRead, cancellationToken);

        var indicadores = new List<object>();
        const string sqlIndicadores = @"
            SELECT
                (SELECT COUNT(*) FROM egresado),
                (SELECT COUNT(*) FROM vw_expedientes_egresados
                 WHERE clasificacion = 'CANDIDATO'),
                (SELECT COUNT(DISTINCT id_egresado) FROM incorporacion_pera
                 WHERE estado = 'INCORPORADO'),
                (SELECT COUNT(*) FROM grupo_pera WHERE activo = TRUE)";

        await using (var comando = new NpgsqlCommand(sqlIndicadores, conexion, transaccion))
        await using (var lector = await comando.ExecuteReaderAsync(cancellationToken))
        {
            if (await lector.ReadAsync(cancellationToken))
            {
                indicadores.Add(new { titulo = "Estudiantes registrados", cantidad = lector.GetInt64(0), icono = "bi-people" });
                indicadores.Add(new { titulo = "Candidatos al PERA", cantidad = lector.GetInt64(1), icono = "bi-person-lines-fill" });
                indicadores.Add(new { titulo = "Estudiantes incorporados", cantidad = lector.GetInt64(2), icono = "bi-person-check" });
                indicadores.Add(new { titulo = "Grupos activos", cantidad = lector.GetInt64(3), icono = "bi-diagram-3" });
            }
        }

        var rangosCum = new List<object>();
        const string sqlRangos = @"
            SELECT r.rango, r.uv, COUNT(e.id_expediente)
            FROM (VALUES ('6.00 - 6.33', 16),
                         ('6.34 - 6.66', 12),
                         ('6.67 - 6.99', 8)) AS r(rango, uv)
            LEFT JOIN vw_expedientes_egresados e
                ON e.clasificacion = 'CANDIDATO'
                AND fn_calcular_uv(e.cum) = r.uv
            GROUP BY r.rango, r.uv
            ORDER BY r.uv DESC";

        await using (var comando = new NpgsqlCommand(sqlRangos, conexion, transaccion))
        await using (var lector = await comando.ExecuteReaderAsync(cancellationToken))
        {
            while (await lector.ReadAsync(cancellationToken))
                rangosCum.Add(new { rango = lector.GetString(0), uv = lector.GetInt32(1), cantidad = lector.GetInt64(2) });
        }

        // Actividad reciente derivada de fechas almacenadas; no es una auditoria.
        var actividades = new List<object>();
        const string sqlActividades = @"
            SELECT id, titulo, descripcion, fecha, icono
            FROM (
                SELECT 'expediente-' || id_expediente AS id,
                       'Nuevo estudiante registrado' AS titulo,
                       'Se recibio un expediente academico.' AS descripcion,
                       fecha_registro::timestamp AS fecha,
                       'bi-person-plus' AS icono
                FROM expediente
                UNION ALL
                SELECT 'incorporacion-' || id_incorporacion,
                       'Incorporacion confirmada',
                       'Un estudiante fue incorporado al PERA.',
                       fecha_confirmacion::timestamp,
                       'bi-person-check'
                FROM incorporacion_pera
                WHERE estado = 'INCORPORADO' AND fecha_confirmacion IS NOT NULL
                UNION ALL
                SELECT 'aviso-' || id_aviso,
                       'Aviso publicado',
                       titulo,
                       fecha_emision,
                       'bi-megaphone'
                FROM aviso WHERE publicado AND fecha_emision IS NOT NULL
                  AND id_coordinador IN (SELECT id_usuario FROM usuario WHERE rol = 'COORDINADOR')
            ) AS movimientos
            ORDER BY fecha DESC, id DESC
            LIMIT 10";

        await using (var comando = new NpgsqlCommand(sqlActividades, conexion, transaccion))
        await using (var lector = await comando.ExecuteReaderAsync(cancellationToken))
        {
            while (await lector.ReadAsync(cancellationToken))
                actividades.Add(new {
                    id = lector.GetString(0),
                    titulo = lector.GetString(1),
                    descripcion = lector.GetString(2),
                    fecha = lector.GetDateTime(3).ToString("dd/MM/yyyy", System.Globalization.CultureInfo.InvariantCulture),
                    icono = lector.GetString(4)
                });
        }

        await transaccion.CommitAsync(cancellationToken);
        return Ok(new { indicadores, rangosCum, actividades });
    }
}
