using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PERA.API.Data;
using PERA.API.Services;

namespace PERA.API.Controllers;

[ApiController]
[Authorize(Roles = "COORDINADOR")]
[CoordinadorDelToken]
[Route("api/[controller]")]
public class IncorporacionesController : ControllerBase
{
    private readonly ConexionPostgreSQL _conexion;

    public IncorporacionesController(ConexionPostgreSQL conexion)
    {
        _conexion = conexion;
    }

    // DTOs exclusivos de este controlador; no modifican los modelos compartidos.
    public class NuevaIncorporacion
    {
        public int IdEgresado { get; set; }
        public string? Ciclo { get; set; }
    }

    public class DecisionIncorporacion
    {
        // Provisional: sustituir por la identidad autenticada al implementar autorizacion.
        public int IdCoordinador { get; set; }
        public bool ExpedienteVerificado { get; set; }
        public bool RequisitosVerificados { get; set; }
    }

    private const string Consulta = @"
        SELECT ip.id_incorporacion, ip.id_egresado, ip.id_coordinador,
               ip.ciclo, ip.estado, ip.fecha_confirmacion,
               ex.id_expediente, ex.nombre, ex.carnet, ex.correo,
               ex.cum, ex.uv_requeridas, ex.clasificacion
        FROM incorporacion_pera ip
        JOIN vw_expedientes_egresados ex ON ex.id_egresado = ip.id_egresado";

    private static object Leer(NpgsqlDataReader r) => new
    {
        id = r.GetInt32(0),
        idIncorporacion = r.GetInt32(0),
        idEgresado = r.GetInt32(1),
        idCoordinador = r.IsDBNull(2) ? (int?)null : r.GetInt32(2),
        ciclo = r.GetString(3),
        estado = r.GetString(4),
        fechaConfirmacion = r.IsDBNull(5) ? (DateOnly?)null : r.GetFieldValue<DateOnly>(5),
        idExpediente = r.GetInt32(6),
        nombre = r.GetString(7),
        carnet = r.GetString(8),
        correo = r.GetString(9),
        cum = r.IsDBNull(10) ? (decimal?)null : r.GetDecimal(10),
        uvRequeridas = r.IsDBNull(11) ? (short?)null : r.GetInt16(11),
        clasificacion = r.GetString(12)
    };

    [HttpGet]
    public async Task<IActionResult> ObtenerIncorporaciones(string? ciclo = null, string? estado = null)
    {
        ciclo = ciclo?.Trim();
        estado = estado?.Trim().ToUpperInvariant();
        if (!string.IsNullOrEmpty(estado) && estado != "PENDIENTE" &&
            estado != "INCORPORADO" && estado != "NO_ELEGIBLE")
            return BadRequest(new { mensaje = "Estado invalido." });

        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        await using var cmd = new NpgsqlCommand(Consulta + @"
            WHERE (@ciclo = '' OR ip.ciclo = @ciclo)
              AND (@estado = '' OR ip.estado = @estado)
            ORDER BY ip.ciclo DESC, ex.nombre, ip.id_incorporacion", conexion);
        cmd.Parameters.AddWithValue("ciclo", ciclo ?? "");
        cmd.Parameters.AddWithValue("estado", estado ?? "");
        var lista = new List<object>();
        await using var lector = await cmd.ExecuteReaderAsync();
        while (await lector.ReadAsync()) lista.Add(Leer(lector));
        return Ok(lista);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> ObtenerIncorporacion(int id)
    {
        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        await using var cmd = new NpgsqlCommand(Consulta + " WHERE ip.id_incorporacion = @id", conexion);
        cmd.Parameters.AddWithValue("id", id);
        await using var lector = await cmd.ExecuteReaderAsync();
        if (!await lector.ReadAsync()) return NotFound(new { mensaje = "Incorporacion no encontrada." });
        return Ok(Leer(lector));
    }

    // Crear la incorporacion pendiente para un candidato y un ciclo concreto.
    [HttpPost]
    public async Task<IActionResult> CrearIncorporacion(NuevaIncorporacion datos)
    {
        string ciclo = datos.Ciclo?.Trim().ToUpperInvariant() ?? "";
        if (datos.IdEgresado <= 0 || ciclo.Length == 0 || ciclo.Length > 12)
            return BadRequest(new { mensaje = "Indica un egresado y un ciclo valido (maximo 12 caracteres)." });

        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        const string sql = @"
            INSERT INTO incorporacion_pera (id_egresado, ciclo, estado)
            SELECT ex.id_egresado, @ciclo, 'PENDIENTE'
            FROM vw_expedientes_egresados ex
            JOIN egresado e ON e.id_egresado = ex.id_egresado
            JOIN usuario u ON u.id_usuario = e.id_usuario
            WHERE ex.id_egresado = @egresado AND ex.clasificacion = 'CANDIDATO'
              AND ex.uv_requeridas > 0 AND u.activo = TRUE AND u.rol = 'ESTUDIANTE'
            RETURNING id_incorporacion";
        await using var cmd = new NpgsqlCommand(sql, conexion);
        cmd.Parameters.AddWithValue("egresado", datos.IdEgresado);
        cmd.Parameters.AddWithValue("ciclo", ciclo);
        try
        {
            var resultado = await cmd.ExecuteScalarAsync();
            if (resultado is not int id)
                return BadRequest(new { mensaje = "El estudiante no tiene un expediente elegible." });
            return CreatedAtAction(nameof(ObtenerIncorporacion), new { id }, new { id, ciclo, estado = "PENDIENTE" });
        }
        catch (PostgresException ex) when (ex.SqlState == "23505")
        {
            return Conflict(new { mensaje = "Ya existe una incorporacion para ese estudiante y ciclo." });
        }
    }

    // El procedimiento confirma la incorporacion y publica un aviso atomicamente.
    [HttpPut("{id:int}/confirmar")]
    public async Task<IActionResult> ConfirmarIncorporacion(int id, DecisionIncorporacion datos)
    {
        if (id <= 0 || datos.IdCoordinador <= 0 || !datos.ExpedienteVerificado || !datos.RequisitosVerificados)
            return BadRequest(new { mensaje = "Verifica el expediente, los requisitos y el coordinador." });

        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        await using var cmd = new NpgsqlCommand("CALL sp_confirmar_incorporacion(@id, @coordinador)", conexion);
        cmd.Parameters.AddWithValue("id", id);
        cmd.Parameters.AddWithValue("coordinador", datos.IdCoordinador);
        try
        {
            await cmd.ExecuteNonQueryAsync();
            return Ok(new { id, estado = "INCORPORADO", mensaje = "Incorporacion confirmada y aviso publicado." });
        }
        catch (PostgresException ex) when (ex.SqlState == "P0001")
        {
            return Conflict(new { mensaje = ex.MessageText });
        }
    }

    // No se almacenan observaciones: la tabla original no tiene esa columna.
    [HttpPut("{id:int}/no-elegible")]
    public async Task<IActionResult> MarcarNoElegible(int id, DecisionIncorporacion datos)
    {
        if (id <= 0 || datos.IdCoordinador <= 0)
            return BadRequest(new { mensaje = "Indica una incorporacion y un coordinador validos." });

        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        const string sql = @"
            UPDATE incorporacion_pera ip
            SET estado = 'NO_ELEGIBLE', id_coordinador = @coordinador
            WHERE ip.id_incorporacion = @id AND ip.estado = 'PENDIENTE'
              AND EXISTS (SELECT 1 FROM usuario u WHERE u.id_usuario = @coordinador
                          AND u.rol = 'COORDINADOR' AND u.activo = TRUE)";
        await using var cmd = new NpgsqlCommand(sql, conexion);
        cmd.Parameters.AddWithValue("id", id);
        cmd.Parameters.AddWithValue("coordinador", datos.IdCoordinador);
        if (await cmd.ExecuteNonQueryAsync() == 0)
            return Conflict(new { mensaje = "Incorporacion no pendiente o coordinador invalido." });
        return Ok(new { id, estado = "NO_ELEGIBLE", mensaje = "Incorporacion marcada como no elegible." });
    }
}
