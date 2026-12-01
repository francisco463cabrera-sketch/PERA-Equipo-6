using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PERA.API.Data;
using PERA.API.Services;

namespace PERA.API.Controllers;

// Prototipo local: pendiente autenticar y autorizar cada operacion.
[ApiController]
[Authorize(Roles = "COORDINADOR")]
[CoordinadorDelToken]
[Route("api/[controller]")]
public class TemariosController : ControllerBase
{
    private readonly ConexionPostgreSQL _conexion;
    private readonly string _carpeta;

    public TemariosController(ConexionPostgreSQL conexion, IWebHostEnvironment env)
    {
        _conexion = conexion;
        _carpeta = Path.Combine(env.ContentRootPath, "Uploads", "temarios");
    }

    public class SolicitudTemario
    {
        public int IdGrupo { get; set; }
        public int IdCoordinador { get; set; }
        public string? Titulo { get; set; }
        public IFormFile? Archivo { get; set; }
    }

    private const string Consulta = @"
        SELECT t.id_temario, t.titulo, t.id_grupo, g.numero_grupo,
               g.ciclo, t.id_coordinador, t.archivo_pdf,
               t.publicado, t.fecha_publicacion
        FROM temario t JOIN grupo_pera g ON g.id_grupo = t.id_grupo";

    private string? RutaSegura(string nombre)
    {
        if (string.IsNullOrWhiteSpace(nombre) || nombre != Path.GetFileName(nombre)
            || nombre.Contains('\\') || !nombre.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            return null;
        return Path.Combine(_carpeta, nombre);
    }

    private object Leer(NpgsqlDataReader r)
    {
        int id = r.GetInt32(0);
        string nombre = r.GetString(6);
        string? ruta = RutaSegura(nombre);
        return new
        {
            id, titulo = r.GetString(1), idGrupo = r.GetInt32(2),
            numeroGrupo = r.GetInt32(3), ciclo = r.GetString(4),
            idCoordinador = r.GetInt32(5), nombreArchivo = nombre,
            tamano = ruta != null && System.IO.File.Exists(ruta) ? new FileInfo(ruta).Length : (long?)null,
            estado = r.GetBoolean(7) ? "PUBLICADO" : "BORRADOR",
            fechaPublicacion = r.IsDBNull(8) ? (DateTime?)null : r.GetDateTime(8),
            descripcion = (string?)null, fechaCreacion = (DateTime?)null,
            urlArchivo = $"/api/temarios/{id}/archivo"
        };
    }

    [HttpGet]
    public async Task<IActionResult> Listar(int? idGrupo = null, string? ciclo = null, string? estado = null)
    {
        estado = estado?.Trim().ToUpperInvariant() ?? "";
        if (estado != "" && estado != "BORRADOR" && estado != "PUBLICADO")
            return BadRequest(new { mensaje = "Estado invalido." });
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand(Consulta + @"
            WHERE (@grupo = 0 OR t.id_grupo = @grupo)
              AND (@ciclo = '' OR g.ciclo = @ciclo)
              AND (@estado = '' OR t.publicado = (@estado = 'PUBLICADO'))
            ORDER BY t.id_temario DESC", cn);
        cmd.Parameters.AddWithValue("grupo", idGrupo ?? 0);
        cmd.Parameters.AddWithValue("ciclo", ciclo?.Trim() ?? "");
        cmd.Parameters.AddWithValue("estado", estado);
        var lista = new List<object>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) lista.Add(Leer(r));
        return Ok(lista);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Obtener(int id)
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand(Consulta + " WHERE t.id_temario = @id", cn);
        cmd.Parameters.AddWithValue("id", id);
        await using var r = await cmd.ExecuteReaderAsync();
        return await r.ReadAsync() ? Ok(Leer(r)) : NotFound(new { mensaje = "Temario no encontrado." });
    }

    private static async Task<bool> ReferenciasValidas(NpgsqlConnection cn, NpgsqlTransaction tx, SolicitudTemario s)
    {
        await using var cmd = new NpgsqlCommand(@"SELECT EXISTS(
            SELECT 1 FROM grupo_pera WHERE id_grupo = @grupo AND activo)
            AND EXISTS(SELECT 1 FROM usuario WHERE id_usuario = @coordinador
                AND rol = 'COORDINADOR' AND activo)", cn, tx);
        cmd.Parameters.AddWithValue("grupo", s.IdGrupo);
        cmd.Parameters.AddWithValue("coordinador", s.IdCoordinador);
        return (bool)(await cmd.ExecuteScalarAsync())!;
    }

    private static async Task<string?> Validar(SolicitudTemario s, bool obligatorio)
    {
        s.Titulo = s.Titulo?.Trim();
        if (string.IsNullOrWhiteSpace(s.Titulo) || s.Titulo.Length > 180)
            return "El titulo es obligatorio y admite hasta 180 caracteres.";
        if (s.IdGrupo <= 0 || s.IdCoordinador <= 0) return "Indique grupo y coordinador.";
        if (s.Archivo == null) return obligatorio ? "Debe seleccionar un PDF." : null;
        return await ArchivoPdf.ValidarAsync(s.Archivo);
    }

    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<IActionResult> Crear([FromForm] SolicitudTemario s)
    {
        string? error = await Validar(s, true);
        if (error != null) return BadRequest(new { mensaje = error });
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var tx = await cn.BeginTransactionAsync();
        if (!await ReferenciasValidas(cn, tx, s)) return BadRequest(new { mensaje = "Grupo o coordinador invalido o inactivo." });
        string? ruta = null;
        try
        {
            ruta = await ArchivoPdf.GuardarAsync(s.Archivo!, _carpeta);
            await using var cmd = new NpgsqlCommand(@"INSERT INTO temario
                (id_grupo,id_coordinador,titulo,archivo_pdf,publicado,fecha_publicacion)
                VALUES (@grupo,@coordinador,@titulo,@archivo,FALSE,NULL) RETURNING id_temario", cn, tx);
            cmd.Parameters.AddWithValue("grupo", s.IdGrupo);
            cmd.Parameters.AddWithValue("coordinador", s.IdCoordinador);
            cmd.Parameters.AddWithValue("titulo", s.Titulo!);
            cmd.Parameters.AddWithValue("archivo", Path.GetFileName(ruta));
            int id = (int)(await cmd.ExecuteScalarAsync())!;
            await tx.CommitAsync();
            return CreatedAtAction(nameof(Obtener), new { id }, new { id, mensaje = "Temario creado." });
        }
        catch { BorrarSeguro(ruta); throw; }
    }

    private static void BorrarSeguro(string? ruta)
    {
        try { ArchivoPdf.Eliminar(ruta); }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
    }

    [HttpPut("{id:int}")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<IActionResult> Editar(int id, [FromForm] SolicitudTemario s)
    {
        string? error = await Validar(s, false);
        if (error != null) return BadRequest(new { mensaje = error });
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var tx = await cn.BeginTransactionAsync();
        string anterior;
        await using (var buscar = new NpgsqlCommand("SELECT archivo_pdf, publicado FROM temario WHERE id_temario=@id FOR UPDATE", cn, tx))
        {
            buscar.Parameters.AddWithValue("id", id);
            await using var r = await buscar.ExecuteReaderAsync();
            if (!await r.ReadAsync()) return NotFound(new { mensaje = "Temario no encontrado." });
            if (r.GetBoolean(1)) return Conflict(new { mensaje = "El temario ya esta publicado." });
            anterior = r.GetString(0);
        }
        if (!await ReferenciasValidas(cn, tx, s)) return BadRequest(new { mensaje = "Grupo o coordinador invalido o inactivo." });
        string? nuevaRuta = null;
        try
        {
            if (s.Archivo != null) nuevaRuta = await ArchivoPdf.GuardarAsync(s.Archivo, _carpeta);
            await using var cmd = new NpgsqlCommand(@"UPDATE temario SET id_grupo=@grupo,
                id_coordinador=@coordinador,titulo=@titulo,archivo_pdf=@archivo WHERE id_temario=@id", cn, tx);
            cmd.Parameters.AddWithValue("grupo", s.IdGrupo);
            cmd.Parameters.AddWithValue("coordinador", s.IdCoordinador);
            cmd.Parameters.AddWithValue("titulo", s.Titulo!);
            cmd.Parameters.AddWithValue("archivo", nuevaRuta == null ? anterior : Path.GetFileName(nuevaRuta));
            cmd.Parameters.AddWithValue("id", id);
            await cmd.ExecuteNonQueryAsync();
            await tx.CommitAsync();
        }
        catch { BorrarSeguro(nuevaRuta); throw; }
        if (nuevaRuta != null) BorrarSeguro(RutaSegura(anterior));
        return Ok(new { mensaje = "Temario actualizado." });
    }

    [HttpPut("{id:int}/publicar")]
    public async Task<IActionResult> Publicar(int id)
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var tx = await cn.BeginTransactionAsync();
        string nombre;
        await using (var buscar = new NpgsqlCommand(@"SELECT t.archivo_pdf,t.publicado,g.activo,u.activo,u.rol
            FROM temario t JOIN grupo_pera g ON g.id_grupo=t.id_grupo
            JOIN usuario u ON u.id_usuario=t.id_coordinador WHERE t.id_temario=@id FOR UPDATE OF t", cn, tx))
        {
            buscar.Parameters.AddWithValue("id", id);
            await using var r = await buscar.ExecuteReaderAsync();
            if (!await r.ReadAsync()) return NotFound(new { mensaje = "Temario no encontrado." });
            if (r.GetBoolean(1)) return Conflict(new { mensaje = "El temario ya esta publicado." });
            if (!r.GetBoolean(2) || !r.GetBoolean(3) || r.GetString(4) != "COORDINADOR")
                return Conflict(new { mensaje = "Grupo o coordinador no valido." });
            nombre = r.GetString(0);
        }
        string? ruta = RutaSegura(nombre);
        if (ruta == null || !System.IO.File.Exists(ruta)) return Conflict(new { mensaje = "No se encuentra el PDF." });
        await using var cmd = new NpgsqlCommand("UPDATE temario SET publicado=TRUE,fecha_publicacion=LOCALTIMESTAMP WHERE id_temario=@id", cn, tx);
        cmd.Parameters.AddWithValue("id", id);
        await cmd.ExecuteNonQueryAsync();
        await tx.CommitAsync();
        return Ok(new { mensaje = "Temario publicado." });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id)
    {
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand("DELETE FROM temario WHERE id_temario=@id AND publicado=FALSE RETURNING archivo_pdf", cn);
        cmd.Parameters.AddWithValue("id", id);
        var nombre = await cmd.ExecuteScalarAsync() as string;
        if (nombre == null) return Conflict(new { mensaje = "Temario inexistente o publicado." });
        BorrarSeguro(RutaSegura(nombre));
        return NoContent();
    }

    // El coordinador ve cualquier temario; el docente y el estudiante, solo los publicados de su grupo.
    [HttpGet("{id:int}/archivo")]
    [AllowAnonymous]
    public async Task<IActionResult> ObtenerArchivo(int id, bool descargar = false)
    {
        if (User.Identity?.IsAuthenticated != true) return Unauthorized();
        int.TryParse(User.FindFirst(Tokens.ClaimReferencia)?.Value, out int referencia);
        string filtro = User.IsInRole("COORDINADOR") ? "TRUE"
            : User.IsInRole("DOCENTE") ? @"t.publicado AND EXISTS (SELECT 1 FROM grupo_pera g
                WHERE g.id_grupo = t.id_grupo AND g.id_tutor = @ref)"
            : User.IsInRole("ESTUDIANTE") ? @"t.publicado AND EXISTS (SELECT 1 FROM asignacion_academica aa
                JOIN incorporacion_pera ip ON ip.id_incorporacion = aa.id_incorporacion
                WHERE aa.id_grupo = t.id_grupo AND aa.activa AND ip.id_egresado = @ref)"
            : "FALSE";
        await using var cn = _conexion.ObtenerConexion();
        await cn.OpenAsync();
        await using var cmd = new NpgsqlCommand("SELECT t.archivo_pdf FROM temario t WHERE t.id_temario=@id AND " + filtro, cn);
        cmd.Parameters.AddWithValue("id", id);
        cmd.Parameters.AddWithValue("ref", referencia);
        string? nombre = await cmd.ExecuteScalarAsync() as string;
        string? ruta = nombre == null ? null : RutaSegura(nombre);
        if (ruta == null || !System.IO.File.Exists(ruta)) return NotFound(new { mensaje = "PDF no encontrado." });
        return descargar ? PhysicalFile(ruta, "application/pdf", nombre!) : PhysicalFile(ruta, "application/pdf", enableRangeProcessing: true);
    }
}
