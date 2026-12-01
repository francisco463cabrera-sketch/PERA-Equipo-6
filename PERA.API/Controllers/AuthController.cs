using System.IdentityModel.Tokens.Jwt;
using Microsoft.AspNetCore.Authorization;
using Npgsql;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using PERA.API.Data;
using PERA.API.Models;
using PERA.API.Services;

namespace PERA.API.Controllers;

// Autenticación y registro (CU-E01, CU-E02)
[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly IWebHostEnvironment _env;
    private readonly ConexionPostgreSQL _conexion;
    private readonly Tokens _tokens;

    public AuthController(IWebHostEnvironment env, ConexionPostgreSQL conexion, Tokens tokens)
    {
        _env = env;
        _conexion = conexion;
        _tokens = tokens;
    }

    // POST api/auth/login
    // El rol lo define el servidor, no el selector del login.
    // idReferencia: id_egresado para estudiantes; id_usuario para docentes y coordinador.
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest solicitud)
    {
        if (string.IsNullOrWhiteSpace(solicitud.Correo) ||
            string.IsNullOrWhiteSpace(solicitud.Contrasena))
        {
            return BadRequest(new { mensaje = "Completa todos los campos." });
        }

        string correo = solicitud.Correo.Trim().ToLowerInvariant();

        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();

        const string sql = @"
            SELECT u.id_usuario, u.nombre, u.correo, u.clave_hash, u.rol, e.id_egresado
            FROM usuario u
            LEFT JOIN egresado e ON u.id_usuario = e.id_usuario
            WHERE u.correo = @correo AND u.activo = TRUE";

        await using var comando = new NpgsqlCommand(sql, conexion);
        comando.Parameters.AddWithValue("correo", correo);
        await using var lector = await comando.ExecuteReaderAsync();

        if (!await lector.ReadAsync() || !ClaveValida(solicitud.Contrasena, lector.GetString(3)))
            return Unauthorized(new { mensaje = "Correo o contraseña incorrectos." });

        int idUsuario = lector.GetInt32(0);
        int idReferencia = lector.IsDBNull(5) ? idUsuario : lector.GetInt32(5);
        string rol = lector.GetString(4);

        // El token va en una cookie HttpOnly; el cuerpo solo lleva datos de perfil
        var (token, expira) = _tokens.Crear(idUsuario, idReferencia, rol);
        Tokens.EscribirCookie(Response, token, expira);

        return Ok(new
        {
            id = idUsuario,
            idReferencia,
            nombre = lector.GetString(1),
            correo = lector.GetString(2),
            rol,
            expira
        });
    }

    // POST api/auth/renovar
    // El frontend la llama mientras el usuario tiene actividad, para que la sesión
    // no venza; si el usuario fue desactivado, la sesión se cierra.
    [HttpPost("renovar")]
    [Authorize]
    public async Task<IActionResult> Renovar()
    {
        if (!int.TryParse(User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value, out var idUsuario) ||
            !int.TryParse(User.FindFirst(Tokens.ClaimReferencia)?.Value, out var idReferencia))
            return Unauthorized();

        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        await using var cmd = new NpgsqlCommand(
            "SELECT rol FROM usuario WHERE id_usuario = @id AND activo", conexion);
        cmd.Parameters.AddWithValue("id", idUsuario);

        if (await cmd.ExecuteScalarAsync() is not string rol)
        {
            Tokens.BorrarCookie(Response);
            return Unauthorized(new { mensaje = "La cuenta ya no está activa." });
        }

        var (token, expira) = _tokens.Crear(idUsuario, idReferencia, rol);
        Tokens.EscribirCookie(Response, token, expira);
        return Ok(new { expira });
    }

    // POST api/auth/salir  (borra la cookie de sesión)
    [HttpPost("salir")]
    public IActionResult Salir()
    {
        Tokens.BorrarCookie(Response);
        return NoContent();
    }

    // clave_hash se guarda como "hash:sal" (PBKDF2, ver Services/Contrasenas.cs)
    private static bool ClaveValida(string contrasena, string claveHash)
    {
        var partes = claveHash.Split(':');
        if (partes.Length != 2) return false;
        try { return Contrasenas.Verificar(contrasena, partes[0], partes[1]); }
        catch (FormatException) { return false; }
    }

    // GET api/auth/correo-disponible?correo=...
    [HttpGet("correo-disponible")]
    public async Task<IActionResult> CorreoDisponible(string? correo)
    {
        if (string.IsNullOrWhiteSpace(correo))
            return BadRequest(new { mensaje = "Indica el correo." });

        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        await using var cmd = new NpgsqlCommand("SELECT 1 FROM usuario WHERE correo = @correo", conexion);
        cmd.Parameters.AddWithValue("correo", correo.Trim().ToLowerInvariant());
        return Ok(new { disponible = await cmd.ExecuteScalarAsync() is null });
    }

    // POST api/auth/registro  (multipart/form-data)
    // Crea usuario, egresado y expediente con sp_registrar_egresado.
    [HttpPost("registro")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<IActionResult> Registro([FromForm] RegistroForm form)
    {
        var errores = new Dictionary<string, string>();

        var nombre = form.Nombre?.Trim() ?? "";
        var carnet = form.Carnet?.Trim().ToUpperInvariant() ?? "";
        var correo = form.Correo?.Trim().ToLowerInvariant() ?? "";
        var telefono = string.IsNullOrWhiteSpace(form.Telefono) ? null : form.Telefono.Trim();
        var contrasena = form.Contrasena ?? "";

        if (nombre.Length < 3 || nombre.Length > 120)
            errores["nombre"] = "Ingresa tu nombre completo.";

        if (!Regex.IsMatch(carnet, @"^[A-Z]{2}\d{5}$"))
            errores["carnet"] = "El carnet debe tener 2 letras y 5 números (ej. CG25010).";

        if (correo.Length > 150 || !Regex.IsMatch(correo, @"^[^\s@]+@[^\s@]+\.[^\s@]+$"))
            errores["correo"] = "Ingresa un correo electrónico válido.";

        if (telefono is not null && !Regex.IsMatch(telefono, @"^[\d\s-]{8,20}$"))
            errores["telefono"] = "Ingresa un teléfono válido.";

        if (contrasena.Length < 8)
            errores["contrasena"] = "La contraseña debe tener al menos 8 caracteres.";

        if (form.RecordPdf is null)
            errores["recordPdf"] = "Adjunta tu récord académico en PDF.";
        else
        {
            var errorArchivo = await ArchivoPdf.ValidarAsync(form.RecordPdf);
            if (errorArchivo is not null) errores["recordPdf"] = errorArchivo;
        }

        if (errores.Count > 0)
            return BadRequest(new { mensaje = "Revisa los datos del formulario.", errores });

        // Analizar el PDF antes de registrar la cuenta.
        decimal? cum;
        RecordAcademico record;
        try
        {
            using var archivo = form.RecordPdf!.OpenReadStream();
            string texto = AnalizadorRecord.ExtraerTexto(archivo);
            string? carnetPdf = AnalizadorRecord.ExtraerCarnet(texto);
            cum = AnalizadorRecord.ExtraerCum(texto);

            if (carnetPdf != carnet)
                return BadRequest(new { mensaje = "El carnet del PDF no coincide con el registrado." });

            if (cum is null)
                return BadRequest(new { mensaje = "No se pudo identificar el CUM en el récord académico." });
            record = AnalizadorRecord.Analizar(texto);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error al analizar PDF: {ex.Message}");
            return BadRequest(new { mensaje = "No se pudo procesar el récord académico." });
        }

        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();

        // Flujo 4b: la cuenta ya existe
        await using (var existe = new NpgsqlCommand(@"
            SELECT
                EXISTS (SELECT 1 FROM usuario WHERE correo = @correo),
                EXISTS (SELECT 1 FROM egresado WHERE carnet = @carnet)", conexion))
        {
            existe.Parameters.AddWithValue("correo", correo);
            existe.Parameters.AddWithValue("carnet", carnet);
            await using var r = await existe.ExecuteReaderAsync();
            await r.ReadAsync();
            if (r.GetBoolean(0)) return Conflict(new { mensaje = "Ese correo ya está registrado.", campo = "correo" });
            if (r.GetBoolean(1)) return Conflict(new { mensaje = "Ese carnet ya está registrado.", campo = "carnet" });
        }

        // Guardar el récord académico (nombre aleatorio .pdf)
        var ruta = await ArchivoPdf.GuardarAsync(form.RecordPdf!, Path.Combine(_env.ContentRootPath, "Uploads", "records"));
        var (hash, sal) = Contrasenas.Crear(contrasena);

        try
        {
            await using var tx = await conexion.BeginTransactionAsync();

            await using (var registrar = new NpgsqlCommand(
                "CALL sp_registrar_egresado(@nombre, @correo, @telefono, @clave, @carnet, @archivo)", conexion, tx))
            {
                registrar.Parameters.AddWithValue("nombre", nombre);
                registrar.Parameters.AddWithValue("correo", correo);
                registrar.Parameters.AddWithValue("telefono", (object?)telefono ?? DBNull.Value);
                registrar.Parameters.AddWithValue("clave", hash + ":" + sal);
                registrar.Parameters.AddWithValue("carnet", carnet);
                registrar.Parameters.AddWithValue("archivo", Path.GetFileName(ruta));
                await registrar.ExecuteNonQueryAsync();
            }

            int idUsuario, idEgresado;
            await using (var buscar = new NpgsqlCommand(@"
                SELECT u.id_usuario, e.id_egresado
                FROM usuario u JOIN egresado e ON e.id_usuario = u.id_usuario
                WHERE u.correo = @correo", conexion, tx))
            {
                buscar.Parameters.AddWithValue("correo", correo);
                await using var r = await buscar.ExecuteReaderAsync();
                await r.ReadAsync();
                idUsuario = r.GetInt32(0);
                idEgresado = r.GetInt32(1);
            }

            // Guardar el CUM dentro de la misma transacción.
            await using (var actualizar = new NpgsqlCommand(@"
                UPDATE expediente
                SET cum = @cum
                WHERE id_egresado = @idEgresado", conexion, tx))
            {
                actualizar.Parameters.AddWithValue("cum", cum.Value);
                actualizar.Parameters.AddWithValue("idEgresado", idEgresado);
                int filas = await actualizar.ExecuteNonQueryAsync();
                if (filas != 1)
                    throw new InvalidOperationException("No se pudo actualizar el expediente.");
            }

            foreach (var materia in record.Materias)
            {
                await using var insertar = new NpgsqlCommand(@"
                    INSERT INTO materia_cursada (id_expediente, codigo, nombre, ciclo, nota, uv)
                    SELECT id_expediente, @codigo, @nombre, @ciclo, @nota, @uv
                    FROM expediente WHERE id_egresado = @egresado", conexion, tx);
                insertar.Parameters.AddWithValue("codigo", materia.Codigo);
                insertar.Parameters.AddWithValue("nombre", materia.Nombre);
                insertar.Parameters.AddWithValue("ciclo", materia.Ciclo);
                insertar.Parameters.AddWithValue("nota", materia.Nota);
                insertar.Parameters.AddWithValue("uv", materia.Uv);
                insertar.Parameters.AddWithValue("egresado", idEgresado);
                if (await insertar.ExecuteNonQueryAsync() != 1)
                    throw new InvalidOperationException("No se pudo guardar una asignatura.");
            }
            await tx.CommitAsync();

            return StatusCode(201, new
            {
                id = idUsuario,
                idReferencia = idEgresado,
                nombre,
                correo,
                rol = "ESTUDIANTE"
            });
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            ArchivoPdf.Eliminar(ruta);
            return Conflict(new { mensaje = "Ese correo o carnet ya está registrado." });
        }
        catch
        {
            ArchivoPdf.Eliminar(ruta);
            throw;
        }
    }
}
