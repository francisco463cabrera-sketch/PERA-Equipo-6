using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PERA.API.Data;
using PERA.API.Services;

namespace PERA.API.Controllers;

// Prototipo local: falta autenticar y autorizar al coordinador en cada ruta.
[ApiController]
[Authorize(Roles = "COORDINADOR")]
[CoordinadorDelToken]
[Route("api/[controller]")]
public class AvisosController : ControllerBase
{
    private readonly ConexionPostgreSQL _conexion;
    public AvisosController(ConexionPostgreSQL conexion) => _conexion = conexion;

    public class SolicitudAviso
    {
        public int IdCoordinador { get; set; }
        public string? Titulo { get; set; }
        public string? Contenido { get; set; }
        public string? Tipo { get; set; }
        public string? TipoDestinatario { get; set; }
        public int? IdDestinatario { get; set; }
    }

    private const string Consulta = @"
        SELECT a.id_aviso, a.titulo, a.contenido, a.tipo, a.publicado,
               u.nombre, a.fecha_emision, a.id_coordinador,
               ARRAY(SELECT e.id_egresado FROM aviso_destinatario d
                     JOIN egresado e ON e.id_usuario = d.id_usuario
                     WHERE d.id_aviso = a.id_aviso ORDER BY e.id_egresado)
        FROM aviso a JOIN usuario u ON u.id_usuario = a.id_coordinador AND u.rol = 'COORDINADOR'";

    private static object LeerAviso(NpgsqlDataReader r) => new
    {
        id = r.GetInt32(0), titulo = r.GetString(1), contenido = r.GetString(2),
        tipo = r.GetString(3), estado = r.GetBoolean(4) ? "PUBLICADO" : "BORRADOR",
        remitente = r.GetString(5),
        fechaEmision = r.IsDBNull(6) ? (DateTime?)null : r.GetDateTime(6),
        idCoordinador = r.GetInt32(7), destinatarios = r.GetFieldValue<int[]>(8),
        // El esquema no conserva fecha de creacion ni alcance original de avisos dirigidos.
        fechaCreacion = (DateTime?)null,
        tipoDestinatario = r.GetString(3) == "GENERAL" ? "TODOS" : null,
        idDestinatario = (int?)null
    };

    [HttpGet]
    public async Task<IActionResult> ObtenerAvisos(string? estado = null)
    {
        estado = estado?.Trim().ToUpperInvariant() ?? "";
        if (estado != "" && estado != "BORRADOR" && estado != "PUBLICADO")
            return BadRequest(new { mensaje = "Estado invalido." });
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand(Consulta + @"
            WHERE (@estado = '' OR a.publicado = (@estado = 'PUBLICADO'))
            ORDER BY a.id_aviso DESC", cn);
        cmd.Parameters.AddWithValue("estado", estado);
        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(LeerAviso(r));
        return Ok(lista);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> ObtenerAviso(int id)
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand(Consulta + " WHERE a.id_aviso = @id", cn);
        cmd.Parameters.AddWithValue("id", id);
        await using var r = await cmd.ExecuteReaderAsync();
        if (!await r.ReadAsync()) return NotFound(new { mensaje = "Aviso no encontrado." });
        return Ok(LeerAviso(r));
    }

    private static string? Validar(SolicitudAviso s)
    {
        s.Titulo = s.Titulo?.Trim(); s.Contenido = s.Contenido?.Trim();
        s.Tipo = s.Tipo?.Trim().ToUpperInvariant();
        s.TipoDestinatario = s.TipoDestinatario?.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(s.Titulo) || s.Titulo.Length > 120 ||
            string.IsNullOrWhiteSpace(s.Contenido) || s.Contenido.Length > 2000)
            return "Titulo y contenido obligatorios (maximo 120 y 2000 caracteres).";
        if (s.IdCoordinador <= 0) return "Indique el coordinador.";
        if (s.Tipo == "GENERAL" && s.TipoDestinatario == "TODOS" && s.IdDestinatario == null) return null;
        if (s.Tipo == "DIRIGIDO" && (s.TipoDestinatario == "GRUPO" || s.TipoDestinatario == "ESTUDIANTE") && s.IdDestinatario > 0) return null;
        return "Tipo de aviso o destinatario invalido. Los avisos de incorporacion son automaticos.";
    }

    private static async Task<bool> CoordinadorValido(NpgsqlConnection cn, NpgsqlTransaction tx, int id)
    {
        await using var cmd = new NpgsqlCommand("SELECT id_usuario FROM usuario WHERE id_usuario=@id AND rol='COORDINADOR' AND activo FOR SHARE", cn, tx);
        cmd.Parameters.AddWithValue("id", id);
        return await cmd.ExecuteScalarAsync() != null;
    }

    // Los destinatarios se guardan como usuarios; las solicitudes usan id_egresado o id_grupo.
    private static async Task<int> GuardarDestinatarios(NpgsqlConnection cn, NpgsqlTransaction tx, int id, SolicitudAviso s)
    {
        string filtro = s.TipoDestinatario switch
        {
            "TODOS" => "TRUE",
            "ESTUDIANTE" => "e.id_egresado = @destino",
            "GRUPO" => @"EXISTS (SELECT 1 FROM incorporacion_pera i
                       JOIN asignacion_academica aa ON aa.id_incorporacion=i.id_incorporacion
                       JOIN grupo_pera g ON g.id_grupo=aa.id_grupo
                       WHERE i.id_egresado=e.id_egresado AND i.estado='INCORPORADO'
                         AND aa.activa AND g.activo AND g.id_grupo=@destino)",
            _ => "FALSE"
        };
        await using var cmd = new NpgsqlCommand(@"INSERT INTO aviso_destinatario(id_aviso,id_usuario,fecha_lectura)
            SELECT @id,u.id_usuario,NULL FROM egresado e JOIN usuario u ON u.id_usuario=e.id_usuario
            WHERE u.activo AND u.rol='ESTUDIANTE' AND " + filtro +
            " ON CONFLICT (id_aviso,id_usuario) DO NOTHING", cn, tx);
        cmd.Parameters.AddWithValue("id", id);
        cmd.Parameters.AddWithValue("destino", s.IdDestinatario ?? 0);
        return await cmd.ExecuteNonQueryAsync();
    }

    // Bloquea el aviso para impedir editarlo o eliminarlo mientras se publica.
    private static async Task<(bool Publicado, string Tipo)?> Bloquear(NpgsqlConnection cn, NpgsqlTransaction tx, int id)
    {
        await using var cmd = new NpgsqlCommand("SELECT publicado,tipo FROM aviso WHERE id_aviso=@id FOR UPDATE", cn, tx);
        cmd.Parameters.AddWithValue("id", id);
        await using var r = await cmd.ExecuteReaderAsync();
        if (!await r.ReadAsync()) return null;
        return (r.GetBoolean(0), r.GetString(1));
    }

    [HttpPost]
    public async Task<IActionResult> CrearAviso(SolicitudAviso s)
    {
        var error = Validar(s);
        if (error != null) return BadRequest(new { mensaje = error });
        await using var cn = _conexion.ObtenerConexion(); await cn.OpenAsync();
        await using var tx = await cn.BeginTransactionAsync();
        if (!await CoordinadorValido(cn, tx, s.IdCoordinador)) return BadRequest(new { mensaje = "Coordinador invalido." });
        await using var cmd = new NpgsqlCommand(@"INSERT INTO aviso(id_coordinador,titulo,contenido,tipo,fecha_emision,publicado)
            VALUES (@coordinador,@titulo,@contenido,@tipo,NULL,FALSE) RETURNING id_aviso", cn, tx);
        cmd.Parameters.AddWithValue("coordinador", s.IdCoordinador);
        cmd.Parameters.AddWithValue("titulo", s.Titulo!); cmd.Parameters.AddWithValue("contenido", s.Contenido!);
        cmd.Parameters.AddWithValue("tipo", s.Tipo!);
        int id = (int)(await cmd.ExecuteScalarAsync())!;
        int total = await GuardarDestinatarios(cn, tx, id, s);
        if (s.Tipo == "DIRIGIDO" && total == 0) return BadRequest(new { mensaje = "No hay destinatarios activos." });
        await tx.CommitAsync();
        return CreatedAtAction(nameof(ObtenerAviso), new { id }, new { id, mensaje = "Borrador creado." });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> EditarAviso(int id, SolicitudAviso s)
    {
        var error = Validar(s);
        if (error != null) return BadRequest(new { mensaje = error });
        await using var cn = _conexion.ObtenerConexion(); await cn.OpenAsync();
        await using var tx = await cn.BeginTransactionAsync();
        var aviso = await Bloquear(cn, tx, id);
        if (aviso == null) return NotFound();
        if (aviso.Value.Publicado || aviso.Value.Tipo == "INCORPORACION") return Conflict(new { mensaje = "Solo se editan borradores manuales." });
        if (!await CoordinadorValido(cn, tx, s.IdCoordinador)) return BadRequest(new { mensaje = "Coordinador invalido." });
        await using var cmd = new NpgsqlCommand(@"UPDATE aviso SET titulo=@titulo,contenido=@contenido,tipo=@tipo,id_coordinador=@coordinador WHERE id_aviso=@id", cn, tx);
        cmd.Parameters.AddWithValue("id", id); cmd.Parameters.AddWithValue("titulo", s.Titulo!);
        cmd.Parameters.AddWithValue("contenido", s.Contenido!); cmd.Parameters.AddWithValue("tipo", s.Tipo!);
        cmd.Parameters.AddWithValue("coordinador", s.IdCoordinador);
        await cmd.ExecuteNonQueryAsync();
        await BorrarDestinatarios(cn, tx, id);
        int total = await GuardarDestinatarios(cn, tx, id, s);
        if (s.Tipo == "DIRIGIDO" && total == 0) return BadRequest(new { mensaje = "No hay destinatarios activos." });
        await tx.CommitAsync();
        return Ok(new { mensaje = "Borrador actualizado." });
    }

    private static async Task BorrarDestinatarios(NpgsqlConnection cn, NpgsqlTransaction tx, int id)
    {
        await using var cmd = new NpgsqlCommand("DELETE FROM aviso_destinatario WHERE id_aviso=@id", cn, tx);
        cmd.Parameters.AddWithValue("id", id); await cmd.ExecuteNonQueryAsync();
    }

    [HttpPut("{id:int}/publicar")]
    public async Task<IActionResult> PublicarAviso(int id)
    {
        await using var cn = _conexion.ObtenerConexion(); await cn.OpenAsync();
        await using var tx = await cn.BeginTransactionAsync();
        var aviso = await Bloquear(cn, tx, id);
        if (aviso == null) return NotFound();
        if (aviso.Value.Publicado || aviso.Value.Tipo == "INCORPORACION") return Conflict(new { mensaje = "El aviso no es un borrador manual." });
        // Los generales se actualizan al publicar; los dirigidos conservan la seleccion del borrador.
        if (aviso.Value.Tipo == "GENERAL")
        {
            await BorrarDestinatarios(cn, tx, id);
            await GuardarDestinatarios(cn, tx, id, new SolicitudAviso { TipoDestinatario = "TODOS" });
        }
        await using var limpiar = new NpgsqlCommand(@"DELETE FROM aviso_destinatario d USING usuario u
            WHERE d.id_aviso=@id AND d.id_usuario=u.id_usuario AND (NOT u.activo OR u.rol <> 'ESTUDIANTE')", cn, tx);
        limpiar.Parameters.AddWithValue("id", id); await limpiar.ExecuteNonQueryAsync();
        await using var cmd = new NpgsqlCommand(@"UPDATE aviso SET publicado=TRUE,fecha_emision=LOCALTIMESTAMP
            WHERE id_aviso=@id AND EXISTS (SELECT 1 FROM aviso_destinatario WHERE id_aviso=@id)
            AND EXISTS (SELECT 1 FROM usuario WHERE id_usuario=aviso.id_coordinador AND rol='COORDINADOR' AND activo)", cn, tx);
        cmd.Parameters.AddWithValue("id", id);
        if (await cmd.ExecuteNonQueryAsync() == 0) return Conflict(new { mensaje = "Se requieren destinatarios y un coordinador activo." });
        await tx.CommitAsync();
        return Ok(new { mensaje = "Aviso publicado." });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> EliminarAviso(int id)
    {
        await using var cn = _conexion.ObtenerConexion(); await cn.OpenAsync();
        await using var tx = await cn.BeginTransactionAsync();
        var aviso = await Bloquear(cn, tx, id);
        if (aviso == null) return NotFound();
        if (aviso.Value.Publicado || aviso.Value.Tipo == "INCORPORACION") return Conflict(new { mensaje = "Solo se eliminan borradores manuales." });
        await BorrarDestinatarios(cn, tx, id);
        await using var cmd = new NpgsqlCommand("DELETE FROM aviso WHERE id_aviso=@id", cn, tx);
        cmd.Parameters.AddWithValue("id", id); await cmd.ExecuteNonQueryAsync();
        await tx.CommitAsync();
        return Ok(new { mensaje = "Borrador eliminado." });
    }
}
