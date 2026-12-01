using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PERA.API.Data;
using PERA.API.Models;
using PERA.API.Services;

namespace PERA.API.Controllers;

// Módulo del estudiante (CU-E03 a CU-E10)
// El id del estudiante (id_egresado) llega en la ruta y debe coincidir con el del token.
[ApiController]
[Route("api/estudiantes/{idEstudiante:int}")]
[Authorize(Roles = "ESTUDIANTE")]
[PropietarioRuta("idEstudiante")]
public class EstudiantesController : ControllerBase
{
    private readonly ConexionPostgreSQL _conexion;

    public EstudiantesController(ConexionPostgreSQL conexion) => _conexion = conexion;

    private IActionResult NoExiste() => NotFound(new { mensaje = "El estudiante no existe." });

    private static DateOnly Hoy() => DateOnly.FromDateTime(DateTime.Now);

    private async Task<NpgsqlConnection> Abrir()
    {
        var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        return cn;
    }

    private static async Task<bool> Existe(NpgsqlConnection cn, int idEstudiante)
    {
        await using var cmd = new NpgsqlCommand("SELECT 1 FROM egresado WHERE id_egresado = @id", cn);
        cmd.Parameters.AddWithValue("id", idEstudiante);
        return await cmd.ExecuteScalarAsync() is not null;
    }

    // Asignación activa del estudiante: (id_asignacion, id_grupo, id_tutor)
    private record Asignacion(int Id, int IdGrupo, int IdTutor);

    private static async Task<Asignacion?> AsignacionActiva(NpgsqlConnection cn, int idEstudiante, NpgsqlTransaction? tx = null)
    {
        await using var cmd = new NpgsqlCommand(@"
            SELECT aa.id_asignacion, g.id_grupo, g.id_tutor
            FROM asignacion_academica aa
            JOIN incorporacion_pera ip ON ip.id_incorporacion = aa.id_incorporacion
            JOIN grupo_pera g ON g.id_grupo = aa.id_grupo
            WHERE ip.id_egresado = @id AND aa.activa
            ORDER BY aa.id_asignacion DESC
            LIMIT 1", cn, tx);
        cmd.Parameters.AddWithValue("id", idEstudiante);
        await using var r = await cmd.ExecuteReaderAsync();
        return await r.ReadAsync() ? new Asignacion(r.GetInt32(0), r.GetInt32(1), r.GetInt32(2)) : null;
    }

    // GET api/estudiantes/1/perfil
    [HttpGet("perfil")]
    public async Task<IActionResult> Perfil(int idEstudiante)
    {
        await using var cn = await Abrir();
        await using var cmd = new NpgsqlCommand(@"
            SELECT u.nombre, e.carnet, u.correo, u.telefono, ex.cum
            FROM egresado e
            JOIN usuario u ON u.id_usuario = e.id_usuario
            LEFT JOIN expediente ex ON ex.id_egresado = e.id_egresado
            WHERE e.id_egresado = @id", cn);
        cmd.Parameters.AddWithValue("id", idEstudiante);
        await using var r = await cmd.ExecuteReaderAsync();
        if (!await r.ReadAsync()) return NoExiste();

        return Ok(new
        {
            nombre = r.GetString(0),
            carnet = r.GetString(1),
            correo = r.GetString(2),
            telefono = r.IsDBNull(3) ? null : r.GetString(3),
            cum = r.IsDBNull(4) ? (decimal?)null : r.GetDecimal(4)
        });
    }

    // GET api/estudiantes/1/incorporacion  (la más reciente)
    [HttpGet("incorporacion")]
    public async Task<IActionResult> Incorporacion(int idEstudiante)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idEstudiante)) return NoExiste();

        await using var cmd = new NpgsqlCommand(@"
            SELECT ciclo, estado, to_char(fecha_confirmacion, 'YYYY-MM-DD')
            FROM incorporacion_pera
            WHERE id_egresado = @id
            ORDER BY id_incorporacion DESC
            LIMIT 1", cn);
        cmd.Parameters.AddWithValue("id", idEstudiante);
        await using var r = await cmd.ExecuteReaderAsync();

        if (!await r.ReadAsync())
            return Ok(new { ciclo = "", estado = "PENDIENTE", fechaConfirmacion = (string?)null });

        return Ok(new
        {
            ciclo = r.GetString(0),
            estado = r.GetString(1),
            fechaConfirmacion = r.IsDBNull(2) ? null : r.GetString(2)
        });
    }

    // GET api/estudiantes/1/tutor   (404 = asignación pendiente)
    [HttpGet("tutor")]
    public async Task<IActionResult> Tutor(int idEstudiante)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idEstudiante)) return NoExiste();

        await using var cmd = new NpgsqlCommand(@"
            SELECT t.nombre, t.correo, g.numero_grupo
            FROM asignacion_academica aa
            JOIN incorporacion_pera ip ON ip.id_incorporacion = aa.id_incorporacion
            JOIN grupo_pera g ON g.id_grupo = aa.id_grupo
            JOIN usuario t ON t.id_usuario = g.id_tutor
            WHERE ip.id_egresado = @id AND aa.activa
            ORDER BY aa.id_asignacion DESC
            LIMIT 1", cn);
        cmd.Parameters.AddWithValue("id", idEstudiante);
        await using var r = await cmd.ExecuteReaderAsync();

        if (!await r.ReadAsync())
            return NotFound(new { mensaje = "Aún no tienes un tutor asignado." });

        return Ok(new { nombre = r.GetString(0), correo = r.GetString(1), numeroGrupo = r.GetInt32(2) });
    }

    // ---------- Avisos (CU-E08) ----------

    // GET api/estudiantes/1/avisos
    [HttpGet("avisos")]
    public async Task<IActionResult> Avisos(int idEstudiante)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idEstudiante)) return NoExiste();

        await using var cmd = new NpgsqlCommand(@"
            SELECT a.id_aviso, a.titulo, a.contenido, a.tipo, a.fecha_emision,
                   CASE WHEN r.rol = 'COORDINADOR' THEN 'Coordinación de carrera' ELSE r.nombre END,
                   d.fecha_lectura IS NOT NULL
            FROM aviso a
            JOIN usuario r ON r.id_usuario = a.id_coordinador
            JOIN egresado e ON e.id_egresado = @id
            LEFT JOIN aviso_destinatario d ON d.id_aviso = a.id_aviso AND d.id_usuario = e.id_usuario
            WHERE a.publicado
              AND (d.id_destinatario IS NOT NULL
                   -- Los avisos generales llegan a todos, también a quien se registró después
                   OR (a.tipo = 'GENERAL' AND r.rol = 'COORDINADOR'))
            ORDER BY a.fecha_emision DESC, a.id_aviso DESC", cn);
        cmd.Parameters.AddWithValue("id", idEstudiante);

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            lista.Add(new
            {
                id = r.GetInt32(0),
                titulo = r.GetString(1),
                contenido = r.GetString(2),
                tipo = r.GetString(3),
                fechaEmision = r.GetDateTime(4),
                remitente = r.GetString(5),
                leido = r.GetBoolean(6)
            });
        }
        return Ok(lista);
    }

    // POST api/estudiantes/1/avisos/2/leido
    [HttpPost("avisos/{idAviso:int}/leido")]
    public async Task<IActionResult> MarcarLeido(int idEstudiante, int idAviso)
    {
        await using var cn = await Abrir();
        await using var cmd = new NpgsqlCommand(@"
            INSERT INTO aviso_destinatario (id_aviso, id_usuario, fecha_lectura)
            SELECT a.id_aviso, e.id_usuario, LOCALTIMESTAMP
            FROM aviso a
            JOIN usuario r ON r.id_usuario = a.id_coordinador
            JOIN egresado e ON e.id_egresado = @id
            WHERE a.id_aviso = @aviso AND a.publicado
              AND ((a.tipo = 'GENERAL' AND r.rol = 'COORDINADOR')
                   OR EXISTS (SELECT 1 FROM aviso_destinatario d
                              WHERE d.id_aviso = a.id_aviso AND d.id_usuario = e.id_usuario))
            ON CONFLICT (id_aviso, id_usuario) DO UPDATE
            SET fecha_lectura = COALESCE(aviso_destinatario.fecha_lectura, EXCLUDED.fecha_lectura)", cn);
        cmd.Parameters.AddWithValue("id", idEstudiante);
        cmd.Parameters.AddWithValue("aviso", idAviso);

        return await cmd.ExecuteNonQueryAsync() == 0
            ? NotFound(new { mensaje = "El aviso no existe." })
            : NoContent();
    }

    // ---------- Consultas con el tutor (CU-E04 a CU-E07) ----------

    // GET api/estudiantes/1/disponibilidades  (horarios del tutor de hoy en adelante)
    [HttpGet("disponibilidades")]
    public async Task<IActionResult> Disponibilidades(int idEstudiante)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idEstudiante)) return NoExiste();

        var asignacion = await AsignacionActiva(cn, idEstudiante);
        if (asignacion is null) return Ok(Array.Empty<object>());

        await using var cmd = new NpgsqlCommand(@"
            SELECT d.id_disponibilidad, to_char(d.fecha, 'YYYY-MM-DD'),
                   to_char(d.hora_inicio, 'HH24:MI'), to_char(d.hora_fin, 'HH24:MI'),
                   EXISTS (SELECT 1 FROM consulta_academica c
                           WHERE c.id_disponibilidad = d.id_disponibilidad
                             AND c.estado IN ('AGENDADA', 'REALIZADA'))
            FROM disponibilidad_docente d
            WHERE d.id_tutor = @tutor AND d.habilitado AND d.fecha >= @hoy
            ORDER BY d.fecha, d.hora_inicio", cn);
        cmd.Parameters.AddWithValue("tutor", asignacion.IdTutor);
        cmd.Parameters.AddWithValue("hoy", Hoy());

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            lista.Add(new
            {
                id = r.GetInt32(0),
                fecha = r.GetString(1),
                horaInicio = r.GetString(2),
                horaFin = r.GetString(3),
                reservada = r.GetBoolean(4)
            });
        }
        return Ok(lista);
    }

    private const string ConsultaEstudiante = @"
        SELECT c.id_consulta, c.id_disponibilidad, c.motivo, c.estado,
               to_char(c.fecha_reserva, 'YYYY-MM-DD'), to_char(c.fecha_consulta, 'YYYY-MM-DD'),
               to_char(c.hora_inicio, 'HH24:MI'), to_char(c.hora_fin, 'HH24:MI')
        FROM consulta_academica c
        JOIN asignacion_academica aa ON aa.id_asignacion = c.id_asignacion
        JOIN incorporacion_pera ip ON ip.id_incorporacion = aa.id_incorporacion";

    private static ConsultaEstudianteDto LeerConsulta(NpgsqlDataReader r) => new()
    {
        Id = r.GetInt32(0),
        IdDisponibilidad = r.GetInt32(1),
        Motivo = r.GetString(2),
        Estado = r.GetString(3),
        FechaReserva = r.GetString(4),
        Fecha = r.GetString(5),
        HoraInicio = r.GetString(6),
        HoraFin = r.GetString(7)
    };

    private static async Task<ConsultaEstudianteDto?> BuscarConsulta(NpgsqlConnection cn, int idEstudiante, int idConsulta)
    {
        await using var cmd = new NpgsqlCommand(ConsultaEstudiante +
            " WHERE ip.id_egresado = @id AND c.id_consulta = @consulta", cn);
        cmd.Parameters.AddWithValue("id", idEstudiante);
        cmd.Parameters.AddWithValue("consulta", idConsulta);
        await using var r = await cmd.ExecuteReaderAsync();
        return await r.ReadAsync() ? LeerConsulta(r) : null;
    }

    // GET api/estudiantes/1/consultas
    [HttpGet("consultas")]
    public async Task<IActionResult> Consultas(int idEstudiante)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idEstudiante)) return NoExiste();

        await using var cmd = new NpgsqlCommand(ConsultaEstudiante + @"
            WHERE ip.id_egresado = @id
            ORDER BY c.fecha_consulta DESC, c.hora_inicio DESC", cn);
        cmd.Parameters.AddWithValue("id", idEstudiante);

        var lista = new List<ConsultaEstudianteDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(LeerConsulta(r));
        return Ok(lista);
    }

    // POST api/estudiantes/1/consultas
    [HttpPost("consultas")]
    public async Task<IActionResult> Agendar(int idEstudiante, AgendarConsultaRequest solicitud)
    {
        var motivo = solicitud.Motivo?.Trim() ?? "";
        if (motivo.Length == 0 || motivo.Length > 500)
            return BadRequest(new { mensaje = "Indica el motivo de la consulta (máximo 500 caracteres)." });

        await using var cn = await Abrir();
        if (!await Existe(cn, idEstudiante)) return NoExiste();

        await using var tx = await cn.BeginTransactionAsync();

        var asignacion = await AsignacionActiva(cn, idEstudiante, tx);
        if (asignacion is null)
            return Conflict(new { mensaje = "Aún no tienes un tutor asignado." });

        // Se bloquea el horario para que dos estudiantes no lo tomen a la vez
        DateOnly fecha; TimeOnly inicio, fin;
        await using (var buscar = new NpgsqlCommand(@"
            SELECT fecha, hora_inicio, hora_fin
            FROM disponibilidad_docente
            WHERE id_disponibilidad = @id AND id_tutor = @tutor AND habilitado
            FOR UPDATE", cn, tx))
        {
            buscar.Parameters.AddWithValue("id", solicitud.IdDisponibilidad);
            buscar.Parameters.AddWithValue("tutor", asignacion.IdTutor);
            await using var r = await buscar.ExecuteReaderAsync();
            if (!await r.ReadAsync())
                return NotFound(new { mensaje = "El horario no existe." });
            fecha = r.GetFieldValue<DateOnly>(0);
            inicio = r.GetFieldValue<TimeOnly>(1);
            fin = r.GetFieldValue<TimeOnly>(2);
        }

        if (fecha < Hoy())
            return BadRequest(new { mensaje = "No se puede agendar un horario pasado." });

        await using (var ocupado = new NpgsqlCommand(@"
            SELECT 1 FROM consulta_academica
            WHERE id_disponibilidad = @id AND estado IN ('AGENDADA', 'REALIZADA')", cn, tx))
        {
            ocupado.Parameters.AddWithValue("id", solicitud.IdDisponibilidad);
            // Flujo alterno 5a: el horario ya fue tomado
            if (await ocupado.ExecuteScalarAsync() is not null)
                return Conflict(new { mensaje = "El horario ya no está disponible." });
        }

        int idConsulta;
        try
        {
            await using var insertar = new NpgsqlCommand(@"
                INSERT INTO consulta_academica
                    (id_disponibilidad, id_asignacion, motivo, estado, fecha_reserva,
                     fecha_consulta, hora_inicio, hora_fin)
                VALUES (@disp, @asig, @motivo, 'AGENDADA', @reserva, @fecha, @inicio, @fin)
                RETURNING id_consulta", cn, tx);
            insertar.Parameters.AddWithValue("disp", solicitud.IdDisponibilidad);
            insertar.Parameters.AddWithValue("asig", asignacion.Id);
            insertar.Parameters.AddWithValue("motivo", motivo);
            insertar.Parameters.AddWithValue("reserva", DateTime.Now);
            insertar.Parameters.AddWithValue("fecha", fecha);
            insertar.Parameters.AddWithValue("inicio", inicio);
            insertar.Parameters.AddWithValue("fin", fin);
            idConsulta = (int)(await insertar.ExecuteScalarAsync())!;
            await tx.CommitAsync();
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            return Conflict(new { mensaje = "El horario ya no está disponible." });
        }

        return StatusCode(201, await BuscarConsulta(cn, idEstudiante, idConsulta));
    }

    // PATCH api/estudiantes/1/consultas/2/cancelar  (RI-12: solo AGENDADA; libera el horario)
    [HttpPatch("consultas/{idConsulta:int}/cancelar")]
    public async Task<IActionResult> Cancelar(int idEstudiante, int idConsulta)
    {
        await using var cn = await Abrir();

        var consulta = await BuscarConsulta(cn, idEstudiante, idConsulta);
        if (consulta is null)
            return NotFound(new { mensaje = "La consulta no existe." });

        await using var cmd = new NpgsqlCommand(@"
            UPDATE consulta_academica SET estado = 'CANCELADA'
            WHERE id_consulta = @id AND estado = 'AGENDADA'", cn);
        cmd.Parameters.AddWithValue("id", idConsulta);

        if (await cmd.ExecuteNonQueryAsync() == 0)
            return Conflict(new { mensaje = "Solo se pueden cancelar consultas agendadas." });

        return Ok(await BuscarConsulta(cn, idEstudiante, idConsulta));
    }

    // ---------- Seguimiento académico (CU-E09) ----------

    // GET api/estudiantes/1/computos  (cómputos de su grupo)
    [HttpGet("computos")]
    public async Task<IActionResult> Computos(int idEstudiante)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idEstudiante)) return NoExiste();

        var asignacion = await AsignacionActiva(cn, idEstudiante);
        if (asignacion is null) return Ok(Array.Empty<object>());

        await using var cmd = new NpgsqlCommand(@"
            SELECT id_computo, numero, to_char(fecha_inicio, 'YYYY-MM-DD'), to_char(fecha_fin, 'YYYY-MM-DD')
            FROM computo WHERE id_grupo = @grupo ORDER BY numero", cn);
        cmd.Parameters.AddWithValue("grupo", asignacion.IdGrupo);

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
            lista.Add(new { id = r.GetInt32(0), numero = (int)r.GetInt16(1), fechaInicio = r.GetString(2), fechaFin = r.GetString(3) });
        return Ok(lista);
    }

    // GET api/estudiantes/1/asistencia  (clases con registro de asistencia)
    [HttpGet("asistencia")]
    public async Task<IActionResult> Asistencia(int idEstudiante)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idEstudiante)) return NoExiste();

        var asignacion = await AsignacionActiva(cn, idEstudiante);
        if (asignacion is null) return Ok(Array.Empty<object>());

        await using var cmd = new NpgsqlCommand(@"
            SELECT cl.id_clase, cl.id_computo, to_char(cl.fecha, 'YYYY-MM-DD'),
                   to_char(cl.hora_inicio, 'HH24:MI'), to_char(cl.hora_fin, 'HH24:MI'), a.asistio
            FROM asistencia a
            JOIN clase cl ON cl.id_clase = a.id_clase
            WHERE a.id_asignacion = @asig
            ORDER BY cl.fecha, cl.hora_inicio", cn);
        cmd.Parameters.AddWithValue("asig", asignacion.Id);

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            lista.Add(new
            {
                id = r.GetInt32(0),
                idComputo = r.GetInt32(1),
                fecha = r.GetString(2),
                horaInicio = r.GetString(3),
                horaFin = r.GetString(4),
                asistio = r.GetBoolean(5)
            });
        }
        return Ok(lista);
    }

    // GET api/estudiantes/1/bitacoras
    [HttpGet("bitacoras")]
    public async Task<IActionResult> Bitacoras(int idEstudiante)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idEstudiante)) return NoExiste();

        var asignacion = await AsignacionActiva(cn, idEstudiante);
        if (asignacion is null) return Ok(Array.Empty<object>());

        await using var cmd = new NpgsqlCommand(@"
            SELECT id_computo, temas, avances, observaciones, calificacion
            FROM bitacora_avance WHERE id_asignacion = @asig ORDER BY id_computo", cn);
        cmd.Parameters.AddWithValue("asig", asignacion.Id);

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            lista.Add(new
            {
                idComputo = r.GetInt32(0),
                temas = r.GetString(1),
                avances = r.GetString(2),
                observaciones = r.IsDBNull(3) ? null : r.GetString(3),
                calificacion = r.IsDBNull(4) ? (decimal?)null : r.GetDecimal(4)
            });
        }
        return Ok(lista);
    }

    // GET api/estudiantes/1/temarios  (publicados para su grupo)
    [HttpGet("temarios")]
    public async Task<IActionResult> Temarios(int idEstudiante)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idEstudiante)) return NoExiste();

        var asignacion = await AsignacionActiva(cn, idEstudiante);
        if (asignacion is null) return Ok(Array.Empty<object>());

        return Ok(await TemariosPublicados(cn, asignacion.IdGrupo));
    }

    // Compartido con el módulo del docente
    internal static async Task<List<object>> TemariosPublicados(NpgsqlConnection cn, int idGrupo)
    {
        await using var cmd = new NpgsqlCommand(@"
            SELECT id_temario, titulo, fecha_publicacion
            FROM temario WHERE id_grupo = @grupo AND publicado
            ORDER BY fecha_publicacion DESC", cn);
        cmd.Parameters.AddWithValue("grupo", idGrupo);

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            int id = r.GetInt32(0);
            lista.Add(new
            {
                id,
                titulo = r.GetString(1),
                fechaPublicacion = r.GetDateTime(2),
                urlArchivo = $"/api/temarios/{id}/archivo"
            });
        }
        return lista;
    }
}
