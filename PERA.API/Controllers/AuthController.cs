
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
   private readonly PeraStore _s;
private readonly IWebHostEnvironment _env;
private readonly ConexionPostgreSQL _conexion;

public AuthController(
    PeraStore store,
    IWebHostEnvironment env,
    ConexionPostgreSQL conexion)
{
    _s = store;
    _env = env;
    _conexion = conexion;
}
    // POST api/auth/login
    // El rol lo define el servidor, no el selector del login.
   
[HttpPost("login")]
public async Task<IActionResult> Login(LoginRequest solicitud)
{
    if (string.IsNullOrWhiteSpace(solicitud.Correo) ||
        string.IsNullOrWhiteSpace(solicitud.Contrasena))
    {
        return BadRequest(new
        {
            mensaje = "Completa todos los campos."
        });
    }

    string correo = solicitud.Correo.Trim().ToLowerInvariant();

    using var conexion = _conexion.ObtenerConexion();

    await conexion.OpenAsync();

    string sql = @"
        SELECT
            u.id_usuario,
            u.nombre,
            u.correo,
            u.clave_hash,
            u.rol,
            e.id_egresado
        FROM usuario u
        LEFT JOIN egresado e
            ON u.id_usuario = e.id_usuario
        WHERE u.correo = @correo
        AND u.activo = TRUE";

    using var comando = new NpgsqlCommand(sql, conexion);

    comando.Parameters.AddWithValue("correo", correo);

    using var lector = await comando.ExecuteReaderAsync();

    if (!await lector.ReadAsync())
    {
        return Unauthorized(new
        {
            mensaje = "Correo o contraseña incorrectos."
        });
    }

    string claveHash = lector.GetString(3);

    string[] partes = claveHash.Split(':');

    if (partes.Length != 2)
    {
        return Unauthorized(new
        {
            mensaje = "Credenciales incorrectas."
        });
    }

    bool contrasenaValida;

    try
    {
        contrasenaValida = Contrasenas.Verificar(
            solicitud.Contrasena,
            partes[0],
            partes[1]
        );
    }
    catch (FormatException)
    {
        contrasenaValida = false;
    }

    if (!contrasenaValida)
    {
        return Unauthorized(new
        {
            mensaje = "Correo o contraseña incorrectos."
        });
    }

    int idUsuario = lector.GetInt32(0);

    int? idReferencia = lector.IsDBNull(5)
        ? idUsuario
        : lector.GetInt32(5);

    return Ok(new
    {
        id = idUsuario,
        idReferencia = idReferencia,
        nombre = lector.GetString(1),
        correo = lector.GetString(2),
        rol = lector.GetString(4)
    });
}


    // POST api/auth/registro  (multipart/form-data)
    [HttpPost("registro")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> Registro([FromForm] RegistroForm form)
    {
        var errores = new Dictionary<string, string>();

        if (form.Nombre.Trim().Length < 3)
            errores["nombre"] = "Ingresa tu nombre completo.";

        if (!Regex.IsMatch(form.Carnet.Trim(), @"^[A-Za-z]{2}\d{5}$"))
            errores["carnet"] = "El carnet debe tener 2 letras y 5 números (ej. CG25010).";

        if (!Regex.IsMatch(form.Correo.Trim(), @"^[^\s@]+@[^\s@]+\.[^\s@]+$"))
            errores["correo"] = "Ingresa un correo electrónico válido.";

        if (!string.IsNullOrWhiteSpace(form.Telefono) && !Regex.IsMatch(form.Telefono.Trim(), @"^[\d\s-]{8,20}$"))
            errores["telefono"] = "Ingresa un teléfono válido.";

        if (form.Contrasena.Length < 8)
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

        var correo = form.Correo.Trim().ToLowerInvariant();
        var carnet = form.Carnet.Trim().ToUpperInvariant();

        if (_s.Usuarios.Any(u => u.Correo == correo))
            return Conflict(new { mensaje = "Ese correo ya está registrado." });

        if (_s.Estudiantes.Any(e => e.Carnet == carnet))
            return Conflict(new { mensaje = "Ese carnet ya está registrado." });

        // Guardar el récord académico
        var ruta = await ArchivoPdf.GuardarAsync(form.RecordPdf!, Path.Combine(_env.ContentRootPath, "Uploads", "records"));

        // Expediente inicial: el CUM y el avance se completan cuando la coordinación revisa el récord
        var estudiante = new Estudiante
        {
            Id = PeraStore.Siguiente(_s.Estudiantes, e => e.Id),
            Carnet = carnet,
            Nombre = form.Nombre.Trim(),
            Correo = correo,
            Telefono = string.IsNullOrWhiteSpace(form.Telefono) ? null : form.Telefono.Trim(),
            Carrera = "Ingeniería de Sistemas Informáticos",
            Estado = "En revisión",
            Modalidad = "Presencial",
            Archivo = Path.GetFileName(ruta)
        };
        _s.Estudiantes.Add(estudiante);

        var usuario = _s.AgregarUsuario(estudiante.Nombre, correo, estudiante.Telefono, "ESTUDIANTE", estudiante.Id, form.Contrasena);

        return StatusCode(201, new
        {
            id = usuario.Id,
            idReferencia = estudiante.Id,
            nombre = usuario.Nombre,
            correo = usuario.Correo,
            rol = usuario.Rol
        });
    }
}
