using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PERA.API.Data;
using PERA.API.Services;
using PERA.API.Models;
using System.Text.RegularExpressions;

namespace PERA.API.Controllers;

// Pendiente: proteger estas rutas con autenticacion y autorizacion de coordinador.
[ApiController]
[Authorize(Roles = "COORDINADOR")]
[CoordinadorDelToken]
[Route("api/[controller]")]
public class GruposController : ControllerBase
{
    private readonly ConexionPostgreSQL _conexion;
    public GruposController(ConexionPostgreSQL conexion) => _conexion = conexion;

    public class SolicitudGrupo
    {
        public int Numero { get; set; }
        public string? Ciclo { get; set; }
        public int IdDocente { get; set; }
    }

    public class SolicitudAsignacion
    {
        public int IdIncorporacion { get; set; }
    }

    private const string ConsultaGrupos = @"
        SELECT g.id_grupo, g.numero_grupo, g.ciclo, g.id_tutor,
               ARRAY(SELECT a.id_incorporacion FROM asignacion_academica a
                     WHERE a.id_grupo = g.id_grupo AND a.activa
                     ORDER BY a.id_incorporacion)
        FROM grupo_pera g WHERE g.activo";

    private static Grupo LeerGrupo(NpgsqlDataReader r) => new()
    {
        Id = r.GetInt32(0), Numero = r.GetInt32(1), Ciclo = r.GetString(2),
        IdDocente = r.GetInt32(3), Estudiantes = r.GetFieldValue<int[]>(4).ToList()
    };

    [HttpGet]
    public async Task<IActionResult> ObtenerGrupos(string? ciclo = null)
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand(ConsultaGrupos +
            " AND (@ciclo = '' OR g.ciclo = @ciclo) ORDER BY g.ciclo, g.numero_grupo", cn);
        cmd.Parameters.AddWithValue("ciclo", ciclo?.Trim() ?? "");
        var lista = new List<Grupo>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(LeerGrupo(r));
        return Ok(lista);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> ObtenerGrupo(int id)
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand(ConsultaGrupos + " AND g.id_grupo = @id", cn);
        cmd.Parameters.AddWithValue("id", id);
        await using var r = await cmd.ExecuteReaderAsync();
        if (!await r.ReadAsync()) return NotFound(new { mensaje = "Grupo no encontrado." });
        return Ok(LeerGrupo(r));
    }

    [HttpGet("docentes")]
    public async Task<IActionResult> ObtenerDocentes()
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand(@"SELECT id_usuario, nombre, correo
            FROM usuario WHERE rol = 'DOCENTE' AND activo ORDER BY nombre", cn);
        var lista = new List<DocenteTutor>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(new DocenteTutor
        { Id = r.GetInt32(0), Nombre = r.GetString(1), Correo = r.GetString(2) });
        return Ok(lista);
    }

    private static bool DatosValidos(SolicitudGrupo s) => s.Numero > 0 && s.IdDocente > 0 &&
        Regex.IsMatch(s.Ciclo?.Trim() ?? "", @"^(I|II)-[0-9]{4}$");

    private static async Task<bool> TutorValido(NpgsqlConnection cn, NpgsqlTransaction tx, int id)
    {
        await using var cmd = new NpgsqlCommand(@"SELECT id_usuario FROM usuario
            WHERE id_usuario = @id AND rol = 'DOCENTE' AND activo FOR SHARE", cn, tx);
        cmd.Parameters.AddWithValue("id", id);
        return await cmd.ExecuteScalarAsync() != null;
    }

    [HttpPost]
    public async Task<IActionResult> CrearGrupo(SolicitudGrupo s)
    {
        if (!DatosValidos(s)) return BadRequest(new { mensaje = "Numero, ciclo o docente invalido." });
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var tx = await cn.BeginTransactionAsync();
        if (!await TutorValido(cn, tx, s.IdDocente))
            return BadRequest(new { mensaje = "El docente no existe o esta inactivo." });
        try
        {
            await using var cmd = new NpgsqlCommand(@"INSERT INTO grupo_pera
                (numero_grupo, ciclo, id_tutor, activo) VALUES (@numero, @ciclo, @tutor, TRUE)
                RETURNING id_grupo", cn, tx);
            cmd.Parameters.AddWithValue("numero", s.Numero);
            cmd.Parameters.AddWithValue("ciclo", s.Ciclo!.Trim());
            cmd.Parameters.AddWithValue("tutor", s.IdDocente);
            int id = (int)(await cmd.ExecuteScalarAsync())!;
            await tx.CommitAsync();
            return CreatedAtAction(nameof(ObtenerGrupo), new { id }, new Grupo
            { Id = id, Numero = s.Numero, Ciclo = s.Ciclo.Trim(), IdDocente = s.IdDocente });
        }
        catch (PostgresException e) when (e.SqlState == "23505")
        { return Conflict(new { mensaje = "Ya existe un grupo con ese numero y ciclo." }); }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> EditarGrupo(int id, SolicitudGrupo s)
    {
        if (!DatosValidos(s)) return BadRequest(new { mensaje = "Numero, ciclo o docente invalido." });
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var tx = await cn.BeginTransactionAsync();
        if (!await TutorValido(cn, tx, s.IdDocente))
            return BadRequest(new { mensaje = "El docente no existe o esta inactivo." });
        string cicloAnterior; int tutorAnterior;
        await using (var bloqueo = new NpgsqlCommand(@"SELECT ciclo, id_tutor FROM grupo_pera
            WHERE id_grupo = @id AND activo FOR UPDATE", cn, tx))
        {
            bloqueo.Parameters.AddWithValue("id", id);
            await using var r = await bloqueo.ExecuteReaderAsync();
            if (!await r.ReadAsync()) return NotFound(new { mensaje = "Grupo no encontrado." });
            cicloAnterior = r.GetString(0); tutorAnterior = r.GetInt32(1);
        }
        if (cicloAnterior != s.Ciclo!.Trim() || tutorAnterior != s.IdDocente)
        {
            await using var historial = new NpgsqlCommand(@"SELECT EXISTS (
                SELECT 1 FROM asignacion_academica WHERE id_grupo = @id
                UNION ALL SELECT 1 FROM computo WHERE id_grupo = @id
                UNION ALL SELECT 1 FROM temario WHERE id_grupo = @id)", cn, tx);
            historial.Parameters.AddWithValue("id", id);
            if ((bool)(await historial.ExecuteScalarAsync())!)
                return Conflict(new { mensaje = "No se puede cambiar el ciclo o tutor de un grupo con historial." });
        }
        try
        {
            await using var cmd = new NpgsqlCommand(@"UPDATE grupo_pera SET numero_grupo = @numero,
                ciclo = @ciclo, id_tutor = @tutor WHERE id_grupo = @id", cn, tx);
            cmd.Parameters.AddWithValue("numero", s.Numero);
            cmd.Parameters.AddWithValue("ciclo", s.Ciclo.Trim());
            cmd.Parameters.AddWithValue("tutor", s.IdDocente);
            cmd.Parameters.AddWithValue("id", id);
            await cmd.ExecuteNonQueryAsync();
            await tx.CommitAsync();
            return Ok(new { mensaje = "Grupo actualizado." });
        }
        catch (PostgresException e) when (e.SqlState == "23505")
        { return Conflict(new { mensaje = "Ya existe un grupo con ese numero y ciclo." }); }
    }

    // Baja logica: conserva el historial academico.
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> EliminarGrupo(int id)
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var tx = await cn.BeginTransactionAsync();
        await using (var bloqueo = new NpgsqlCommand("SELECT id_grupo FROM grupo_pera WHERE id_grupo = @id AND activo FOR UPDATE", cn, tx))
        {
            bloqueo.Parameters.AddWithValue("id", id);
            if (await bloqueo.ExecuteScalarAsync() == null) return NotFound(new { mensaje = "Grupo no encontrado." });
        }
        await using (var verificar = new NpgsqlCommand("SELECT EXISTS (SELECT 1 FROM asignacion_academica WHERE id_grupo = @id AND activa)", cn, tx))
        {
            verificar.Parameters.AddWithValue("id", id);
            if ((bool)(await verificar.ExecuteScalarAsync())!) return Conflict(new { mensaje = "El grupo tiene estudiantes activos." });
        }
        await using var cmd = new NpgsqlCommand("UPDATE grupo_pera SET activo = FALSE WHERE id_grupo = @id", cn, tx);
        cmd.Parameters.AddWithValue("id", id);
        await cmd.ExecuteNonQueryAsync();
        await tx.CommitAsync();
        return Ok(new { mensaje = "Grupo desactivado." });
    }

    [HttpGet("{id:int}/integrantes")]
    public async Task<IActionResult> ObtenerIntegrantes(int id)
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand(@"SELECT id_asignacion, id_incorporacion,
            id_egresado, nombre_estudiante, carnet, nombre_tutor, ciclo
            FROM vw_asignaciones_academicas WHERE id_grupo = @id AND activa AND grupo_activo
            ORDER BY nombre_estudiante", cn);
        cmd.Parameters.AddWithValue("id", id);
        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(new { idAsignacion = r.GetInt32(0),
            id = r.GetInt32(1), idIncorporacion = r.GetInt32(1), idEgresado = r.GetInt32(2),
            nombre = r.GetString(3), carnet = r.GetString(4), nombreTutor = r.GetString(5), ciclo = r.GetString(6) });
        return Ok(lista);
    }

    [HttpGet("{id:int}/disponibles")]
    public async Task<IActionResult> ObtenerDisponibles(int id)
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand(@"SELECT ip.id_incorporacion, e.id_egresado,
            e.nombre, e.carnet, ip.ciclo, e.uv_requeridas
            FROM incorporacion_pera ip JOIN vw_expedientes_egresados e ON e.id_egresado = ip.id_egresado
            JOIN grupo_pera g ON g.ciclo = ip.ciclo AND g.id_grupo = @id AND g.activo
            WHERE ip.estado = 'INCORPORADO' AND NOT EXISTS
            (SELECT 1 FROM asignacion_academica a WHERE a.id_incorporacion = ip.id_incorporacion AND a.activa)
            ORDER BY e.nombre", cn);
        cmd.Parameters.AddWithValue("id", id);
        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(new { id = r.GetInt32(0), idIncorporacion = r.GetInt32(0),
            idEgresado = r.GetInt32(1), nombre = r.GetString(2), carnet = r.GetString(3), ciclo = r.GetString(4),
            uvRequeridas = r.IsDBNull(5) ? (short?)null : r.GetInt16(5) });
        return Ok(lista);
    }

    [HttpPost("{id:int}/estudiantes")]
    public async Task<IActionResult> AsignarEstudiante(int id, SolicitudAsignacion s)
    {
        if (id <= 0 || s.IdIncorporacion <= 0) return BadRequest(new { mensaje = "Identificadores invalidos." });
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        try
        {
            await using var cmd = new NpgsqlCommand("CALL sp_asignar_estudiante(@incorporacion, @grupo)", cn);
            cmd.Parameters.AddWithValue("incorporacion", s.IdIncorporacion);
            cmd.Parameters.AddWithValue("grupo", id);
            await cmd.ExecuteNonQueryAsync();
            return Ok(new { mensaje = "Estudiante asignado." });
        }
        catch (PostgresException e) when (e.SqlState == "P0001")
        { return BadRequest(new { mensaje = e.MessageText }); }
        catch (PostgresException e) when (e.SqlState == "23505")
        { return Conflict(new { mensaje = "El estudiante ya tiene una asignacion activa." }); }
    }

    [HttpDelete("{id:int}/estudiantes/{idIncorporacion:int}")]
    public async Task<IActionResult> RetirarEstudiante(int id, int idIncorporacion)
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand(@"UPDATE asignacion_academica SET activa = FALSE
            WHERE id_grupo = @grupo AND id_incorporacion = @incorporacion AND activa", cn);
        cmd.Parameters.AddWithValue("grupo", id);
        cmd.Parameters.AddWithValue("incorporacion", idIncorporacion);
        if (await cmd.ExecuteNonQueryAsync() == 0) return NotFound(new { mensaje = "Asignacion activa no encontrada." });
        return Ok(new { mensaje = "Estudiante retirado del grupo." });
    }
}
