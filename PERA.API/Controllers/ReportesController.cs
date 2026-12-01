using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PERA.API.Data;
using PERA.API.Services;

namespace PERA.API.Controllers;

// Pendiente: restringir estos endpoints al coordinador autenticado.
[ApiController]
[Authorize(Roles = "COORDINADOR")]
[CoordinadorDelToken]
[Route("api/[controller]")]
public class ReportesController : ControllerBase
{
    private readonly ConexionPostgreSQL _conexion;
    public ReportesController(ConexionPostgreSQL conexion) => _conexion = conexion;

    private static string Ciclo(string? ciclo) =>
        string.IsNullOrWhiteSpace(ciclo) || ciclo.Trim().Equals("todos", StringComparison.OrdinalIgnoreCase)
            ? "" : ciclo.Trim();

    private async Task<List<object[]>> Consultar(string sql, string? ciclo = null)
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand(sql, cn);
        if (sql.Contains("@ciclo")) cmd.Parameters.AddWithValue("ciclo", Ciclo(ciclo));
        await using var r = await cmd.ExecuteReaderAsync();
        var filas = new List<object[]>();
        while (await r.ReadAsync())
        {
            var fila = new object[r.FieldCount];
            for (int i = 0; i < fila.Length; i++)
                fila[i] = r.IsDBNull(i) ? "Sin registrar" : r.GetValue(i);
            filas.Add(fila);
        }
        return filas;
    }

    private const string SqlIndicadores = @"
        WITH inc AS (
            SELECT * FROM incorporacion_pera
            WHERE @ciclo = '' OR ciclo = @ciclo
        ), grupos AS (
            SELECT * FROM grupo_pera WHERE activo AND (@ciclo = '' OR ciclo = @ciclo)
        ), asignados AS (
            SELECT DISTINCT i.id_incorporacion FROM inc i
            JOIN asignacion_academica a ON a.id_incorporacion = i.id_incorporacion AND a.activa
            JOIN grupos g ON g.id_grupo = a.id_grupo AND g.ciclo = i.ciclo
            WHERE i.estado = 'INCORPORADO'
        )
        SELECT (SELECT COUNT(*) FROM vw_expedientes_egresados),
               (SELECT COUNT(*) FROM vw_expedientes_egresados WHERE clasificacion = 'CANDIDATO'),
               (SELECT COUNT(*) FROM inc WHERE estado = 'INCORPORADO'),
               (SELECT COUNT(*) FROM inc WHERE estado = 'PENDIENTE'),
               (SELECT COUNT(*) FROM inc WHERE estado = 'NO_ELEGIBLE'),
               (SELECT COUNT(*) FROM grupos),
               (SELECT COUNT(DISTINCT id_tutor) FROM grupos),
               (SELECT COUNT(*) FROM asignados),
               (SELECT COUNT(*) FROM inc WHERE estado = 'INCORPORADO') - (SELECT COUNT(*) FROM asignados),
               (SELECT COUNT(*) FROM aviso a JOIN usuario u ON u.id_usuario = a.id_coordinador WHERE a.publicado AND u.rol = 'COORDINADOR'),
               (SELECT COUNT(*) FROM temario t JOIN grupo_pera g ON g.id_grupo = t.id_grupo
                WHERE t.publicado AND (@ciclo = '' OR g.ciclo = @ciclo))";

    [HttpGet("indicadores")]
    public async Task<IActionResult> Indicadores(string? ciclo = null)
    {
        var f = (await Consultar(SqlIndicadores, ciclo))[0];
        return Ok(new { expedientes = f[0], candidatos = f[1], incorporados = f[2],
            pendientes = f[3], noElegibles = f[4], grupos = f[5], docentes = f[6],
            asignados = f[7], sinGrupo = f[8], avisosPublicados = f[9], temariosPublicados = f[10] });
    }

    [HttpGet("rangos-cum")]
    public async Task<IActionResult> RangosCum()
    {
        var filas = await Consultar(@"
            SELECT r.rango, r.uv, COUNT(e.id_expediente)
            FROM (VALUES ('6.00 - 6.33',16), ('6.34 - 6.66',12), ('6.67 - 6.99',8)) r(rango,uv)
            LEFT JOIN vw_expedientes_egresados e ON e.clasificacion = 'CANDIDATO'
                AND fn_calcular_uv(e.cum) = r.uv
            GROUP BY r.rango, r.uv ORDER BY r.uv DESC");
        return Ok(filas.Select(f => new { rango = f[0], uv = f[1], cantidad = f[2] }));
    }

    private const string SqlGrupos = @"
        SELECT g.numero_grupo, g.ciclo, u.nombre, COUNT(DISTINCT a.id_asignacion)
        FROM grupo_pera g JOIN usuario u ON u.id_usuario = g.id_tutor
        LEFT JOIN vw_asignaciones_academicas a ON a.id_grupo = g.id_grupo AND a.activa
        WHERE g.activo AND (@ciclo = '' OR g.ciclo = @ciclo)
        GROUP BY g.id_grupo, g.numero_grupo, g.ciclo, u.nombre
        ORDER BY g.ciclo, g.numero_grupo";

    [HttpGet("grupos")]
    public async Task<IActionResult> Grupos(string? ciclo = null)
    {
        var filas = await Consultar(SqlGrupos, ciclo);
        return Ok(filas.Select(f => new { numero = f[0], ciclo = f[1], docente = f[2], estudiantes = f[3] }));
    }

    [HttpGet("rendimiento")]
    public async Task<IActionResult> Rendimiento(string? ciclo = null)
    {
        var filas = await Consultar(@"
            SELECT carnet, nombre_estudiante, ciclo, numero_grupo, nombre_tutor,
                   numero_computo, temas, avances, observaciones, calificacion,
                   fn_porcentaje_asistencia(id_asignacion)
            FROM vw_rendimiento_academico
            WHERE @ciclo = '' OR ciclo = @ciclo
            ORDER BY ciclo, numero_grupo, nombre_estudiante, numero_computo", ciclo);
        return Ok(new { titulo = "Reporte de rendimiento academico", encabezados = new[] {
            "Carnet", "Estudiante", "Ciclo", "Grupo", "Tutor", "Computo", "Temas", "Avances",
            "Observaciones", "Calificacion", "Asistencia (%) de la asignacion" }, filas });
    }

    [HttpGet("generar")]
    public async Task<IActionResult> Generar(string tipo = "GENERAL", string? ciclo = null)
    {
        string titulo;
        string[] encabezados;
        List<object[]> filas;
        switch (tipo.Trim().ToUpperInvariant())
        {
            case "CANDIDATOS":
                titulo = "Reporte de candidatos al PERA (global)";
                encabezados = new[] { "Carnet", "Estudiante", "CUM", "UV requeridas" };
                filas = await Consultar(@"SELECT carnet, nombre, cum, fn_calcular_uv(cum)
                    FROM vw_expedientes_egresados WHERE clasificacion = 'CANDIDATO' ORDER BY nombre");
                break;
            case "INCORPORACIONES":
                titulo = "Reporte de incorporaciones";
                encabezados = new[] { "Carnet", "Estudiante", "CUM", "UV requeridas", "Ciclo", "Estado" };
                filas = await Consultar(@"SELECT e.carnet, e.nombre, e.cum, e.uv_requeridas, i.ciclo, i.estado
                    FROM incorporacion_pera i JOIN vw_expedientes_egresados e ON e.id_egresado = i.id_egresado
                    WHERE @ciclo = '' OR i.ciclo = @ciclo ORDER BY i.ciclo, e.nombre", ciclo);
                break;
            case "GRUPOS":
                titulo = "Reporte de grupos y docentes";
                encabezados = new[] { "Grupo", "Ciclo", "Docente", "Estudiantes asignados" };
                filas = await Consultar(SqlGrupos, ciclo);
                break;
            case "COMUNICACIONES":
            case "GENERAL":
                var f = (await Consultar(SqlIndicadores, ciclo))[0];
                var nombres = new[] { "Expedientes registrados (global)", "Candidatos al PERA (global)",
                    "Estudiantes incorporados", "Incorporaciones pendientes", "Estudiantes no elegibles",
                    "Grupos activos", "Docentes asignados", "Estudiantes con grupo", "Estudiantes sin grupo",
                    "Avisos publicados (global)", "Temarios publicados" };
                bool comunicaciones = tipo.Trim().Equals("COMUNICACIONES", StringComparison.OrdinalIgnoreCase);
                titulo = comunicaciones ? "Reporte de comunicaciones" : "Reporte general del PERA";
                encabezados = new[] { "Indicador", "Cantidad" };
                filas = new List<object[]>();
                for (int i = comunicaciones ? 9 : 0; i < nombres.Length; i++)
                    filas.Add(new object[] { nombres[i], f[i] });
                break;
            case "RENDIMIENTO":
                return await Rendimiento(ciclo);
            default:
                return BadRequest(new { mensaje = "Tipo de reporte no valido." });
        }
        return Ok(new { titulo, encabezados, filas });
    }
}
