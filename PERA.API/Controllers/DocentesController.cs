using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PERA.API.Data;
using PERA.API.Models;
using PERA.API.Services;

namespace PERA.API.Controllers;

// Módulo del docente tutor (grupo, cómputos, asistencia, bitácora y consultas)
// El id del docente (id_usuario) llega en la ruta y debe coincidir con el del token.
// Los estudiantes se identifican con su id_egresado, igual que en el módulo del estudiante.
[ApiController]
[Route("api/docentes/{idDocente:int}")]
[Authorize(Roles = "DOCENTE")]
[PropietarioRuta("idDocente")]
public class DocentesController : ControllerBase
{
    private readonly ConexionPostgreSQL _conexion;

    public DocentesController(ConexionPostgreSQL conexion) => _conexion = conexion;

    private IActionResult NoExiste() => NotFound(new { mensaje = "El docente no existe." });

    private static DateOnly Hoy() => DateOnly.FromDateTime(DateTime.Now);

    private async Task<NpgsqlConnection> Abrir()
    {
        var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        return cn;
    }

    private static async Task<bool> Existe(NpgsqlConnection cn, int idDocente)
    {
        await using var cmd = new NpgsqlCommand(
            "SELECT 1 FROM usuario WHERE id_usuario = @id AND rol = 'DOCENTE' AND activo", cn);
        cmd.Parameters.AddWithValue("id", idDocente);
        return await cmd.ExecuteScalarAsync() is not null;
    }

    // Grupo con el que trabaja el docente: el indicado en ?idGrupo= (si es suyo)
    // o, si no se indica, uno del ciclo más reciente (de preferencia con estudiantes).
    private record GrupoActual(int Id, int Numero, string Ciclo);

    private int GrupoSolicitado =>
        int.TryParse(Request.Query["idGrupo"], out var id) ? id : 0;

    private async Task<GrupoActual?> Grupo(NpgsqlConnection cn, int idDocente, NpgsqlTransaction? tx = null)
    {
        await using var cmd = new NpgsqlCommand(@"
            SELECT id_grupo, numero_grupo, ciclo
            FROM grupo_pera
            WHERE id_tutor = @id AND activo AND (@grupo = 0 OR id_grupo = @grupo)
            -- Por defecto: el ciclo más reciente y, dentro de él, un grupo con estudiantes
            ORDER BY split_part(ciclo, '-', 2) DESC, split_part(ciclo, '-', 1) DESC,
                     EXISTS (SELECT 1 FROM asignacion_academica aa
                             WHERE aa.id_grupo = grupo_pera.id_grupo AND aa.activa) DESC,
                     id_grupo DESC
            LIMIT 1", cn, tx);
        cmd.Parameters.AddWithValue("id", idDocente);
        cmd.Parameters.AddWithValue("grupo", GrupoSolicitado);
        await using var r = await cmd.ExecuteReaderAsync();
        return await r.ReadAsync() ? new GrupoActual(r.GetInt32(0), r.GetInt32(1), r.GetString(2)) : null;
    }

    // GET api/docentes/2/perfil
    [HttpGet("perfil")]
    public async Task<IActionResult> Perfil(int idDocente)
    {
        await using var cn = await Abrir();

        string nombre, correo; string? telefono;
        await using (var cmd = new NpgsqlCommand(@"
            SELECT nombre, correo, telefono FROM usuario
            WHERE id_usuario = @id AND rol = 'DOCENTE' AND activo", cn))
        {
            cmd.Parameters.AddWithValue("id", idDocente);
            await using var r = await cmd.ExecuteReaderAsync();
            if (!await r.ReadAsync()) return NoExiste();
            nombre = r.GetString(0);
            correo = r.GetString(1);
            telefono = r.IsDBNull(2) ? null : r.GetString(2);
        }

        var grupo = await Grupo(cn, idDocente);

        return Ok(new
        {
            nombre,
            correo,
            telefono,
            idGrupo = grupo?.Id ?? 0,
            numeroGrupo = grupo?.Numero ?? 0,
            ciclo = grupo?.Ciclo ?? ""
        });
    }

    // GET api/docentes/2/grupos  (grupos activos del docente, del ciclo más reciente al más antiguo)
    [HttpGet("grupos")]
    public async Task<IActionResult> Grupos(int idDocente)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        await using var cmd = new NpgsqlCommand(@"
            SELECT g.id_grupo, g.numero_grupo, g.ciclo,
                   (SELECT COUNT(*) FROM asignacion_academica aa
                    WHERE aa.id_grupo = g.id_grupo AND aa.activa)
            FROM grupo_pera g
            WHERE g.id_tutor = @id AND g.activo
            ORDER BY split_part(g.ciclo, '-', 2) DESC, split_part(g.ciclo, '-', 1) DESC, g.numero_grupo", cn);
        cmd.Parameters.AddWithValue("id", idDocente);

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            lista.Add(new
            {
                id = r.GetInt32(0),
                numero = r.GetInt32(1),
                ciclo = r.GetString(2),
                estudiantes = r.GetInt64(3)
            });
        }
        return Ok(lista);
    }

    // GET api/docentes/2/estudiantes  (asignados al grupo)
    [HttpGet("estudiantes")]
    public async Task<IActionResult> Estudiantes(int idDocente)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        var grupo = await Grupo(cn, idDocente);
        if (grupo is null) return Ok(Array.Empty<object>());

        await using var cmd = new NpgsqlCommand(@"
            SELECT e.id_egresado, u.nombre, e.carnet, u.correo, u.telefono, ex.cum, ex.uv_requeridas
            FROM asignacion_academica aa
            JOIN incorporacion_pera ip ON ip.id_incorporacion = aa.id_incorporacion
            JOIN egresado e ON e.id_egresado = ip.id_egresado
            JOIN usuario u ON u.id_usuario = e.id_usuario
            LEFT JOIN expediente ex ON ex.id_egresado = e.id_egresado
            WHERE aa.id_grupo = @grupo AND aa.activa
            ORDER BY u.nombre", cn);
        cmd.Parameters.AddWithValue("grupo", grupo.Id);

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            lista.Add(new
            {
                id = r.GetInt32(0),
                nombre = r.GetString(1),
                carnet = r.GetString(2),
                correo = r.GetString(3),
                telefono = r.IsDBNull(4) ? null : r.GetString(4),
                cum = r.IsDBNull(5) ? (decimal?)null : r.GetDecimal(5),
                uv = r.IsDBNull(6) ? (short?)null : r.GetInt16(6)
            });
        }
        return Ok(lista);
    }

    // GET api/docentes/2/temarios  (publicados para su grupo)
    [HttpGet("temarios")]
    public async Task<IActionResult> Temarios(int idDocente)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        var grupo = await Grupo(cn, idDocente);
        if (grupo is null) return Ok(Array.Empty<object>());

        return Ok(await EstudiantesController.TemariosPublicados(cn, grupo.Id));
    }

    // ---------- Cómputos ----------

    private static object LeerComputo(NpgsqlDataReader r) => new
    {
        id = r.GetInt32(0),
        numero = (int)r.GetInt16(1),
        fechaInicio = r.GetString(2),
        fechaFin = r.GetString(3)
    };

    // GET api/docentes/2/computos
    [HttpGet("computos")]
    public async Task<IActionResult> Computos(int idDocente)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        var grupo = await Grupo(cn, idDocente);
        if (grupo is null) return Ok(Array.Empty<object>());

        await using var cmd = new NpgsqlCommand(@"
            SELECT id_computo, numero, to_char(fecha_inicio, 'YYYY-MM-DD'), to_char(fecha_fin, 'YYYY-MM-DD')
            FROM computo WHERE id_grupo = @grupo ORDER BY numero", cn);
        cmd.Parameters.AddWithValue("grupo", grupo.Id);

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(LeerComputo(r));
        return Ok(lista);
    }

    // POST api/docentes/2/computos  (el número es el siguiente del grupo)
    [HttpPost("computos")]
    public async Task<IActionResult> CrearComputo(int idDocente, ComputoRequest solicitud)
    {
        if (!Horarios.TryFecha(solicitud.FechaInicio, out var inicio) || !Horarios.TryFecha(solicitud.FechaFin, out var fin))
            return BadRequest(new { mensaje = "Las fechas deben tener el formato AAAA-MM-DD." });

        if (fin < inicio)
            return BadRequest(new { mensaje = "La fecha de fin debe ser posterior a la de inicio." });

        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        await using var tx = await cn.BeginTransactionAsync();

        var grupo = await Grupo(cn, idDocente, tx);
        if (grupo is null)
            return Conflict(new { mensaje = "No tienes un grupo asignado." });

        // Se bloquea el grupo para numerar los cómputos sin duplicados
        await using (var bloqueo = new NpgsqlCommand("SELECT 1 FROM grupo_pera WHERE id_grupo = @g FOR NO KEY UPDATE", cn, tx))
        {
            bloqueo.Parameters.AddWithValue("g", grupo.Id);
            await bloqueo.ExecuteScalarAsync();
        }

        await using (var cruce = new NpgsqlCommand(@"
            SELECT 1 FROM computo
            WHERE id_grupo = @g AND fecha_inicio <= @fin AND @inicio <= fecha_fin", cn, tx))
        {
            cruce.Parameters.AddWithValue("g", grupo.Id);
            cruce.Parameters.AddWithValue("inicio", inicio);
            cruce.Parameters.AddWithValue("fin", fin);
            if (await cruce.ExecuteScalarAsync() is not null)
                return Conflict(new { mensaje = "El período se cruza con otro cómputo del grupo." });
        }

        await using var cmd = new NpgsqlCommand(@"
            INSERT INTO computo (id_grupo, numero, fecha_inicio, fecha_fin)
            VALUES (@g, (SELECT COALESCE(MAX(numero), 0) + 1 FROM computo WHERE id_grupo = @g), @inicio, @fin)
            RETURNING id_computo, numero, to_char(fecha_inicio, 'YYYY-MM-DD'), to_char(fecha_fin, 'YYYY-MM-DD')", cn, tx);
        cmd.Parameters.AddWithValue("g", grupo.Id);
        cmd.Parameters.AddWithValue("inicio", inicio);
        cmd.Parameters.AddWithValue("fin", fin);

        object computo;
        await using (var r = await cmd.ExecuteReaderAsync())
        {
            await r.ReadAsync();
            computo = LeerComputo(r);
        }
        await tx.CommitAsync();

        return StatusCode(201, computo);
    }

    // ---------- Clases y asistencia (RF-12) ----------

    private static object LeerClase(NpgsqlDataReader r) => new
    {
        id = r.GetInt32(0),
        idComputo = r.GetInt32(1),
        fecha = r.GetString(2),
        horaInicio = r.GetString(3),
        horaFin = r.GetString(4)
    };

    private const string ConsultaClase = @"
        SELECT cl.id_clase, cl.id_computo, to_char(cl.fecha, 'YYYY-MM-DD'),
               to_char(cl.hora_inicio, 'HH24:MI'), to_char(cl.hora_fin, 'HH24:MI')
        FROM clase cl JOIN computo co ON co.id_computo = cl.id_computo";

    // GET api/docentes/2/clases
    [HttpGet("clases")]
    public async Task<IActionResult> Clases(int idDocente)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        var grupo = await Grupo(cn, idDocente);
        if (grupo is null) return Ok(Array.Empty<object>());

        await using var cmd = new NpgsqlCommand(ConsultaClase + @"
            WHERE co.id_grupo = @grupo ORDER BY cl.fecha, cl.hora_inicio", cn);
        cmd.Parameters.AddWithValue("grupo", grupo.Id);

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(LeerClase(r));
        return Ok(lista);
    }

    // POST api/docentes/2/clases
    [HttpPost("clases")]
    public async Task<IActionResult> CrearClase(int idDocente, ClaseRequest solicitud)
    {
        var error = Horarios.Validar(solicitud.Fecha, solicitud.HoraInicio, solicitud.HoraFin,
            out var fecha, out var inicio, out var fin);
        if (error is not null) return BadRequest(new { mensaje = error });

        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        await using var tx = await cn.BeginTransactionAsync();

        var grupo = await Grupo(cn, idDocente, tx);
        if (grupo is null)
            return Conflict(new { mensaje = "No tienes un grupo asignado." });

        await using (var computo = new NpgsqlCommand(@"
            SELECT fecha_inicio, fecha_fin FROM computo
            WHERE id_computo = @id AND id_grupo = @g FOR SHARE", cn, tx))
        {
            computo.Parameters.AddWithValue("id", solicitud.IdComputo);
            computo.Parameters.AddWithValue("g", grupo.Id);
            await using var r = await computo.ExecuteReaderAsync();
            if (!await r.ReadAsync())
                return BadRequest(new { mensaje = "El cómputo no existe." });
            if (fecha < r.GetFieldValue<DateOnly>(0) || fecha > r.GetFieldValue<DateOnly>(1))
                return BadRequest(new { mensaje = "La fecha debe estar dentro del período del cómputo." });
        }

        // Una clase no puede cruzarse con otra del mismo día
        await using (var cruce = new NpgsqlCommand(@"
            SELECT 1 FROM clase cl JOIN computo co ON co.id_computo = cl.id_computo
            WHERE co.id_grupo = @g AND cl.fecha = @fecha
              AND cl.hora_inicio < @fin AND @inicio < cl.hora_fin", cn, tx))
        {
            cruce.Parameters.AddWithValue("g", grupo.Id);
            cruce.Parameters.AddWithValue("fecha", fecha);
            cruce.Parameters.AddWithValue("inicio", inicio);
            cruce.Parameters.AddWithValue("fin", fin);
            if (await cruce.ExecuteScalarAsync() is not null)
                return Conflict(new { mensaje = "La clase se cruza con otra del mismo día." });
        }

        await using var cmd = new NpgsqlCommand(@"
            INSERT INTO clase (id_computo, fecha, hora_inicio, hora_fin)
            VALUES (@computo, @fecha, @inicio, @fin)
            RETURNING id_clase, id_computo, to_char(fecha, 'YYYY-MM-DD'),
                      to_char(hora_inicio, 'HH24:MI'), to_char(hora_fin, 'HH24:MI')", cn, tx);
        cmd.Parameters.AddWithValue("computo", solicitud.IdComputo);
        cmd.Parameters.AddWithValue("fecha", fecha);
        cmd.Parameters.AddWithValue("inicio", inicio);
        cmd.Parameters.AddWithValue("fin", fin);

        object clase;
        await using (var r = await cmd.ExecuteReaderAsync())
        {
            await r.ReadAsync();
            clase = LeerClase(r);
        }
        await tx.CommitAsync();

        return StatusCode(201, clase);
    }

    private const string ConsultaAsistencia = @"
        SELECT a.id_clase, ip.id_egresado, a.asistio
        FROM asistencia a
        JOIN clase cl ON cl.id_clase = a.id_clase
        JOIN computo co ON co.id_computo = cl.id_computo
        JOIN asignacion_academica aa ON aa.id_asignacion = a.id_asignacion
        JOIN incorporacion_pera ip ON ip.id_incorporacion = aa.id_incorporacion";

    private static async Task<List<object>> LeerAsistencias(NpgsqlCommand cmd)
    {
        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
            lista.Add(new { idClase = r.GetInt32(0), idEstudiante = r.GetInt32(1), asistio = r.GetBoolean(2) });
        return lista;
    }

    // GET api/docentes/2/asistencias  (todos los registros de las clases del grupo)
    [HttpGet("asistencias")]
    public async Task<IActionResult> Asistencias(int idDocente)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        var grupo = await Grupo(cn, idDocente);
        if (grupo is null) return Ok(Array.Empty<object>());

        await using var cmd = new NpgsqlCommand(ConsultaAsistencia + " WHERE co.id_grupo = @grupo", cn);
        cmd.Parameters.AddWithValue("grupo", grupo.Id);
        return Ok(await LeerAsistencias(cmd));
    }

    // PUT api/docentes/2/clases/5/asistencia  (una fila por estudiante del grupo; los que no vienen quedan ausentes)
    [HttpPut("clases/{idClase:int}/asistencia")]
    public async Task<IActionResult> GuardarAsistencia(int idDocente, int idClase, AsistenciaRequest solicitud)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        await using var tx = await cn.BeginTransactionAsync();

        var grupo = await Grupo(cn, idDocente, tx);
        await using (var clase = new NpgsqlCommand(@"
            SELECT 1 FROM clase cl JOIN computo co ON co.id_computo = cl.id_computo
            WHERE cl.id_clase = @clase AND co.id_grupo = @g", cn, tx))
        {
            clase.Parameters.AddWithValue("clase", idClase);
            clase.Parameters.AddWithValue("g", grupo?.Id ?? 0);
            if (grupo is null || await clase.ExecuteScalarAsync() is null)
                return NotFound(new { mensaje = "La clase no existe." });
        }

        var presentes = (solicitud.Presentes ?? new())
            .Where(p => p.Asistio)
            .Select(p => p.IdEstudiante)
            .Distinct()
            .ToArray();

        await using (var cmd = new NpgsqlCommand(@"
            INSERT INTO asistencia (id_clase, id_asignacion, asistio)
            SELECT @clase, aa.id_asignacion, ip.id_egresado = ANY(@presentes)
            FROM asignacion_academica aa
            JOIN incorporacion_pera ip ON ip.id_incorporacion = aa.id_incorporacion
            WHERE aa.id_grupo = @g AND aa.activa
            ON CONFLICT (id_clase, id_asignacion) DO UPDATE SET asistio = EXCLUDED.asistio", cn, tx))
        {
            cmd.Parameters.AddWithValue("clase", idClase);
            cmd.Parameters.AddWithValue("presentes", presentes);
            cmd.Parameters.AddWithValue("g", grupo!.Id);
            await cmd.ExecuteNonQueryAsync();
        }
        await tx.CommitAsync();

        await using var leer = new NpgsqlCommand(ConsultaAsistencia + " WHERE a.id_clase = @clase", cn);
        leer.Parameters.AddWithValue("clase", idClase);
        return Ok(await LeerAsistencias(leer));
    }

    // ---------- Bitácora (RF-13) ----------

    private const string ConsultaBitacora = @"
        SELECT b.id_computo, ip.id_egresado, b.temas, b.avances, b.observaciones, b.calificacion
        FROM bitacora_avance b
        JOIN computo co ON co.id_computo = b.id_computo
        JOIN asignacion_academica aa ON aa.id_asignacion = b.id_asignacion
        JOIN incorporacion_pera ip ON ip.id_incorporacion = aa.id_incorporacion";

    private static object LeerBitacora(NpgsqlDataReader r) => new
    {
        idComputo = r.GetInt32(0),
        idEstudiante = r.GetInt32(1),
        temas = r.GetString(2),
        avances = r.GetString(3),
        observaciones = r.IsDBNull(4) ? null : r.GetString(4),
        calificacion = r.IsDBNull(5) ? (decimal?)null : r.GetDecimal(5)
    };

    // GET api/docentes/2/bitacoras
    [HttpGet("bitacoras")]
    public async Task<IActionResult> Bitacoras(int idDocente)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        var grupo = await Grupo(cn, idDocente);
        if (grupo is null) return Ok(Array.Empty<object>());

        await using var cmd = new NpgsqlCommand(ConsultaBitacora + " WHERE co.id_grupo = @grupo AND aa.id_grupo = @grupo", cn);
        cmd.Parameters.AddWithValue("grupo", grupo.Id);

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(LeerBitacora(r));
        return Ok(lista);
    }

    // PUT api/docentes/2/bitacoras  (crea o actualiza)
    [HttpPut("bitacoras")]
    public async Task<IActionResult> GuardarBitacora(int idDocente, BitacoraRequest solicitud)
    {
        if (string.IsNullOrWhiteSpace(solicitud.Temas) || string.IsNullOrWhiteSpace(solicitud.Avances))
            return BadRequest(new { mensaje = "Los temas y los avances son obligatorios." });

        if (solicitud.Calificacion is < 0m or > 10m)
            return BadRequest(new { mensaje = "La calificación debe estar entre 0 y 10." });

        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        var grupo = await Grupo(cn, idDocente);
        if (grupo is null)
            return NotFound(new { mensaje = "El estudiante no pertenece a tu grupo." });

        int idAsignacion;
        await using (var asignacion = new NpgsqlCommand(@"
            SELECT aa.id_asignacion
            FROM asignacion_academica aa
            JOIN incorporacion_pera ip ON ip.id_incorporacion = aa.id_incorporacion
            WHERE aa.id_grupo = @g AND aa.activa AND ip.id_egresado = @estudiante", cn))
        {
            asignacion.Parameters.AddWithValue("g", grupo.Id);
            asignacion.Parameters.AddWithValue("estudiante", solicitud.IdEstudiante);
            if (await asignacion.ExecuteScalarAsync() is not int id)
                return NotFound(new { mensaje = "El estudiante no pertenece a tu grupo." });
            idAsignacion = id;
        }

        await using (var computo = new NpgsqlCommand(
            "SELECT 1 FROM computo WHERE id_computo = @id AND id_grupo = @g", cn))
        {
            computo.Parameters.AddWithValue("id", solicitud.IdComputo);
            computo.Parameters.AddWithValue("g", grupo.Id);
            if (await computo.ExecuteScalarAsync() is null)
                return BadRequest(new { mensaje = "El cómputo no existe." });
        }

        await using (var cmd = new NpgsqlCommand(@"
            INSERT INTO bitacora_avance
                (id_asignacion, id_computo, temas, avances, observaciones, calificacion, fecha_registro)
            VALUES (@asig, @computo, @temas, @avances, @obs, @calif, LOCALTIMESTAMP)
            ON CONFLICT (id_asignacion, id_computo) DO UPDATE SET
                temas = EXCLUDED.temas, avances = EXCLUDED.avances,
                observaciones = EXCLUDED.observaciones, calificacion = EXCLUDED.calificacion,
                fecha_registro = EXCLUDED.fecha_registro", cn))
        {
            cmd.Parameters.AddWithValue("asig", idAsignacion);
            cmd.Parameters.AddWithValue("computo", solicitud.IdComputo);
            cmd.Parameters.AddWithValue("temas", solicitud.Temas.Trim());
            cmd.Parameters.AddWithValue("avances", solicitud.Avances.Trim());
            cmd.Parameters.AddWithValue("obs", string.IsNullOrWhiteSpace(solicitud.Observaciones)
                ? DBNull.Value : solicitud.Observaciones.Trim());
            cmd.Parameters.AddWithValue("calif", solicitud.Calificacion is null ? DBNull.Value : solicitud.Calificacion.Value);
            await cmd.ExecuteNonQueryAsync();
        }

        await using var leer = new NpgsqlCommand(ConsultaBitacora +
            " WHERE b.id_asignacion = @asig AND b.id_computo = @computo", cn);
        leer.Parameters.AddWithValue("asig", idAsignacion);
        leer.Parameters.AddWithValue("computo", solicitud.IdComputo);
        await using var r = await leer.ExecuteReaderAsync();
        await r.ReadAsync();
        return Ok(LeerBitacora(r));
    }

    // ---------- Disponibilidades (RF-18) ----------

    // Un horario está reservado si tiene una consulta agendada o realizada
    private const string ConsultaDisponibilidad = @"
        SELECT d.id_disponibilidad, to_char(d.fecha, 'YYYY-MM-DD'),
               to_char(d.hora_inicio, 'HH24:MI'), to_char(d.hora_fin, 'HH24:MI'),
               EXISTS (SELECT 1 FROM consulta_academica c
                       WHERE c.id_disponibilidad = d.id_disponibilidad
                         AND c.estado IN ('AGENDADA', 'REALIZADA'))
        FROM disponibilidad_docente d";

    private static object LeerDisponibilidad(NpgsqlDataReader r) => new
    {
        id = r.GetInt32(0),
        fecha = r.GetString(1),
        horaInicio = r.GetString(2),
        horaFin = r.GetString(3),
        reservada = r.GetBoolean(4)
    };

    private static async Task<object?> BuscarDisponibilidad(NpgsqlConnection cn, int idDocente, int id)
    {
        await using var cmd = new NpgsqlCommand(ConsultaDisponibilidad +
            " WHERE d.id_disponibilidad = @id AND d.id_tutor = @docente AND d.habilitado", cn);
        cmd.Parameters.AddWithValue("id", id);
        cmd.Parameters.AddWithValue("docente", idDocente);
        await using var r = await cmd.ExecuteReaderAsync();
        return await r.ReadAsync() ? LeerDisponibilidad(r) : null;
    }

    // Estado del horario: null = no existe; true = reservado
    private static async Task<bool?> Reservada(NpgsqlConnection cn, NpgsqlTransaction tx, int idDocente, int id)
    {
        await using var cmd = new NpgsqlCommand(@"
            SELECT EXISTS (SELECT 1 FROM consulta_academica c
                           WHERE c.id_disponibilidad = d.id_disponibilidad
                             AND c.estado IN ('AGENDADA', 'REALIZADA'))
            FROM disponibilidad_docente d
            WHERE d.id_disponibilidad = @id AND d.id_tutor = @docente AND d.habilitado
            FOR UPDATE OF d", cn, tx);
        cmd.Parameters.AddWithValue("id", id);
        cmd.Parameters.AddWithValue("docente", idDocente);
        return await cmd.ExecuteScalarAsync() as bool?;
    }

    private static async Task<bool> HayCruce(NpgsqlConnection cn, NpgsqlTransaction tx, int idDocente, int idIgnorar,
        DateOnly fecha, TimeOnly inicio, TimeOnly fin)
    {
        await using var cmd = new NpgsqlCommand(@"
            SELECT 1 FROM disponibilidad_docente
            WHERE id_tutor = @docente AND habilitado AND id_disponibilidad <> @ignorar
              AND fecha = @fecha AND hora_inicio < @fin AND @inicio < hora_fin", cn, tx);
        cmd.Parameters.AddWithValue("docente", idDocente);
        cmd.Parameters.AddWithValue("ignorar", idIgnorar);
        cmd.Parameters.AddWithValue("fecha", fecha);
        cmd.Parameters.AddWithValue("inicio", inicio);
        cmd.Parameters.AddWithValue("fin", fin);
        return await cmd.ExecuteScalarAsync() is not null;
    }

    // Se bloquea al docente para que dos solicitudes simultáneas no publiquen horarios cruzados
    private static async Task BloquearDocente(NpgsqlConnection cn, NpgsqlTransaction tx, int idDocente)
    {
        await using var cmd = new NpgsqlCommand("SELECT 1 FROM usuario WHERE id_usuario = @id FOR NO KEY UPDATE", cn, tx);
        cmd.Parameters.AddWithValue("id", idDocente);
        await cmd.ExecuteScalarAsync();
    }

    // GET api/docentes/2/disponibilidades
    [HttpGet("disponibilidades")]
    public async Task<IActionResult> Disponibilidades(int idDocente)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        await using var cmd = new NpgsqlCommand(ConsultaDisponibilidad + @"
            WHERE d.id_tutor = @docente AND d.habilitado
            ORDER BY d.fecha, d.hora_inicio", cn);
        cmd.Parameters.AddWithValue("docente", idDocente);

        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(LeerDisponibilidad(r));
        return Ok(lista);
    }

    // POST api/docentes/2/disponibilidades
    [HttpPost("disponibilidades")]
    public async Task<IActionResult> AgregarDisponibilidad(int idDocente, DisponibilidadRequest solicitud)
    {
        var error = Horarios.Validar(solicitud.Fecha, solicitud.HoraInicio, solicitud.HoraFin,
            out var fecha, out var inicio, out var fin);
        if (error is not null) return BadRequest(new { mensaje = error });

        if (fecha < Hoy())
            return BadRequest(new { mensaje = "La fecha no puede ser anterior a hoy." });

        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        await using var tx = await cn.BeginTransactionAsync();
        await BloquearDocente(cn, tx, idDocente);

        if (await HayCruce(cn, tx, idDocente, 0, fecha, inicio, fin))
            return Conflict(new { mensaje = "El horario se cruza con otro ya publicado." });

        int id;
        await using (var cmd = new NpgsqlCommand(@"
            INSERT INTO disponibilidad_docente (id_tutor, fecha, hora_inicio, hora_fin, habilitado)
            VALUES (@docente, @fecha, @inicio, @fin, TRUE)
            RETURNING id_disponibilidad", cn, tx))
        {
            cmd.Parameters.AddWithValue("docente", idDocente);
            cmd.Parameters.AddWithValue("fecha", fecha);
            cmd.Parameters.AddWithValue("inicio", inicio);
            cmd.Parameters.AddWithValue("fin", fin);
            id = (int)(await cmd.ExecuteScalarAsync())!;
        }
        await tx.CommitAsync();

        return StatusCode(201, await BuscarDisponibilidad(cn, idDocente, id));
    }

    // PUT api/docentes/2/disponibilidades/3  (RF-18: solo horarios libres)
    [HttpPut("disponibilidades/{id:int}")]
    public async Task<IActionResult> ModificarDisponibilidad(int idDocente, int id, DisponibilidadRequest solicitud)
    {
        var error = Horarios.Validar(solicitud.Fecha, solicitud.HoraInicio, solicitud.HoraFin,
            out var fecha, out var inicio, out var fin);
        if (error is not null) return BadRequest(new { mensaje = error });

        if (fecha < Hoy())
            return BadRequest(new { mensaje = "La fecha no puede ser anterior a hoy." });

        await using var cn = await Abrir();
        await using var tx = await cn.BeginTransactionAsync();
        await BloquearDocente(cn, tx, idDocente);

        var reservada = await Reservada(cn, tx, idDocente, id);
        if (reservada is null) return NotFound(new { mensaje = "El horario no existe." });
        if (reservada.Value) return Conflict(new { mensaje = "No se puede modificar un horario reservado." });

        // El cruce se revisa contra los demás horarios, no contra sí mismo
        if (await HayCruce(cn, tx, idDocente, id, fecha, inicio, fin))
            return Conflict(new { mensaje = "El horario se cruza con otro ya publicado." });

        await using (var cmd = new NpgsqlCommand(@"
            UPDATE disponibilidad_docente
            SET fecha = @fecha, hora_inicio = @inicio, hora_fin = @fin
            WHERE id_disponibilidad = @id", cn, tx))
        {
            cmd.Parameters.AddWithValue("fecha", fecha);
            cmd.Parameters.AddWithValue("inicio", inicio);
            cmd.Parameters.AddWithValue("fin", fin);
            cmd.Parameters.AddWithValue("id", id);
            await cmd.ExecuteNonQueryAsync();
        }
        await tx.CommitAsync();

        return Ok(await BuscarDisponibilidad(cn, idDocente, id));
    }

    // DELETE api/docentes/2/disponibilidades/3  (solo si nadie lo reservó)
    // Si conserva consultas canceladas, se deshabilita para no perder el historial.
    [HttpDelete("disponibilidades/{id:int}")]
    public async Task<IActionResult> EliminarDisponibilidad(int idDocente, int id)
    {
        await using var cn = await Abrir();
        await using var tx = await cn.BeginTransactionAsync();

        var reservada = await Reservada(cn, tx, idDocente, id);
        if (reservada is null) return NotFound(new { mensaje = "El horario no existe." });
        if (reservada.Value) return Conflict(new { mensaje = "No se puede retirar un horario reservado." });

        await using (var cmd = new NpgsqlCommand(@"
            DELETE FROM disponibilidad_docente d
            WHERE d.id_disponibilidad = @id
              AND NOT EXISTS (SELECT 1 FROM consulta_academica c WHERE c.id_disponibilidad = d.id_disponibilidad)", cn, tx))
        {
            cmd.Parameters.AddWithValue("id", id);
            if (await cmd.ExecuteNonQueryAsync() == 0)
            {
                await using var deshabilitar = new NpgsqlCommand(
                    "UPDATE disponibilidad_docente SET habilitado = FALSE WHERE id_disponibilidad = @id", cn, tx);
                deshabilitar.Parameters.AddWithValue("id", id);
                await deshabilitar.ExecuteNonQueryAsync();
            }
        }
        await tx.CommitAsync();

        return NoContent();
    }

    // ---------- Consultas (RF-19) ----------

    private const string ConsultaDocente = @"
        SELECT c.id_consulta, c.id_disponibilidad, ip.id_egresado, u.nombre, c.motivo, c.estado,
               to_char(c.fecha_consulta, 'YYYY-MM-DD'),
               to_char(c.hora_inicio, 'HH24:MI'), to_char(c.hora_fin, 'HH24:MI'), u.id_usuario
        FROM consulta_academica c
        JOIN disponibilidad_docente d ON d.id_disponibilidad = c.id_disponibilidad
        JOIN asignacion_academica aa ON aa.id_asignacion = c.id_asignacion
        JOIN incorporacion_pera ip ON ip.id_incorporacion = aa.id_incorporacion
        JOIN egresado e ON e.id_egresado = ip.id_egresado
        JOIN usuario u ON u.id_usuario = e.id_usuario";

    private static ConsultaDocenteDto LeerConsulta(NpgsqlDataReader r) => new()
    {
        Id = r.GetInt32(0),
        IdDisponibilidad = r.GetInt32(1),
        IdEstudiante = r.GetInt32(2),
        NombreEstudiante = r.GetString(3),
        Motivo = r.GetString(4),
        Estado = r.GetString(5),
        Fecha = r.GetString(6),
        HoraInicio = r.GetString(7),
        HoraFin = r.GetString(8)
    };

    private static async Task<(ConsultaDocenteDto Consulta, int IdUsuario)?> BuscarConsulta(
        NpgsqlConnection cn, int idDocente, int idConsulta, NpgsqlTransaction? tx = null)
    {
        await using var cmd = new NpgsqlCommand(ConsultaDocente +
            " WHERE d.id_tutor = @docente AND c.id_consulta = @id", cn, tx);
        cmd.Parameters.AddWithValue("docente", idDocente);
        cmd.Parameters.AddWithValue("id", idConsulta);
        await using var r = await cmd.ExecuteReaderAsync();
        return await r.ReadAsync() ? (LeerConsulta(r), r.GetInt32(9)) : null;
    }

    // GET api/docentes/2/consultas
    [HttpGet("consultas")]
    public async Task<IActionResult> Consultas(int idDocente)
    {
        await using var cn = await Abrir();
        if (!await Existe(cn, idDocente)) return NoExiste();

        await using var cmd = new NpgsqlCommand(ConsultaDocente + @"
            WHERE d.id_tutor = @docente
            ORDER BY c.fecha_consulta DESC, c.hora_inicio DESC", cn);
        cmd.Parameters.AddWithValue("docente", idDocente);

        var lista = new List<ConsultaDocenteDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(LeerConsulta(r));
        return Ok(lista);
    }

    private static async Task<bool> CambiarEstado(NpgsqlConnection cn, NpgsqlTransaction? tx, int idConsulta, string estado)
    {
        await using var cmd = new NpgsqlCommand(@"
            UPDATE consulta_academica SET estado = @estado
            WHERE id_consulta = @id AND estado = 'AGENDADA'", cn, tx);
        cmd.Parameters.AddWithValue("estado", estado);
        cmd.Parameters.AddWithValue("id", idConsulta);
        return await cmd.ExecuteNonQueryAsync() > 0;
    }

    // PATCH api/docentes/2/consultas/2/realizada
    [HttpPatch("consultas/{idConsulta:int}/realizada")]
    public async Task<IActionResult> MarcarRealizada(int idDocente, int idConsulta)
    {
        await using var cn = await Abrir();

        if (await BuscarConsulta(cn, idDocente, idConsulta) is null)
            return NotFound(new { mensaje = "La consulta no existe." });

        if (!await CambiarEstado(cn, null, idConsulta, "REALIZADA"))
            return Conflict(new { mensaje = "Solo se pueden marcar consultas agendadas." });

        return Ok((await BuscarConsulta(cn, idDocente, idConsulta))!.Value.Consulta);
    }

    // PATCH api/docentes/2/consultas/2/cancelar  (RI-12: libera el horario y avisa al estudiante)
    [HttpPatch("consultas/{idConsulta:int}/cancelar")]
    public async Task<IActionResult> CancelarConsulta(int idDocente, int idConsulta)
    {
        await using var cn = await Abrir();
        await using var tx = await cn.BeginTransactionAsync();

        var encontrada = await BuscarConsulta(cn, idDocente, idConsulta, tx);
        if (encontrada is null)
            return NotFound(new { mensaje = "La consulta no existe." });

        if (!await CambiarEstado(cn, tx, idConsulta, "CANCELADA"))
            return Conflict(new { mensaje = "Solo se pueden cancelar consultas agendadas." });

        var (consulta, idUsuarioEstudiante) = encontrada.Value;

        // Aviso dirigido al estudiante; el remitente es el docente
        int idAviso;
        await using (var aviso = new NpgsqlCommand(@"
            INSERT INTO aviso (id_coordinador, titulo, contenido, tipo, fecha_emision, publicado)
            VALUES (@docente, 'Consulta cancelada por tu tutor', @contenido, 'DIRIGIDO', LOCALTIMESTAMP, TRUE)
            RETURNING id_aviso", cn, tx))
        {
            aviso.Parameters.AddWithValue("docente", idDocente);
            aviso.Parameters.AddWithValue("contenido",
                $"Tu tutor canceló la consulta del {consulta.Fecha} de {consulta.HoraInicio} a {consulta.HoraFin}. " +
                "Puedes reservar otro horario disponible.");
            idAviso = (int)(await aviso.ExecuteScalarAsync())!;
        }

        await using (var destinatario = new NpgsqlCommand(@"
            INSERT INTO aviso_destinatario (id_aviso, id_usuario, fecha_lectura)
            VALUES (@aviso, @usuario, NULL)", cn, tx))
        {
            destinatario.Parameters.AddWithValue("aviso", idAviso);
            destinatario.Parameters.AddWithValue("usuario", idUsuarioEstudiante);
            await destinatario.ExecuteNonQueryAsync();
        }

        await tx.CommitAsync();

        consulta.Estado = "CANCELADA";
        return Ok(consulta);
    }
}
