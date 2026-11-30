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

    public AuthController(PeraStore store, IWebHostEnvironment env)
    {
        _s = store;
        _env = env;
    }

    // POST api/auth/login
    // El rol lo define el servidor, no el selector del login.
    [HttpPost("login")]
    public IActionResult Login(LoginRequest solicitud)
    {
        if (string.IsNullOrWhiteSpace(solicitud.Correo) || string.IsNullOrWhiteSpace(solicitud.Contrasena))
            return BadRequest(new { mensaje = "Completa todos los campos." });

        var correo = solicitud.Correo.Trim().ToLowerInvariant();
        var usuario = _s.Usuarios.FirstOrDefault(u => u.Correo == correo);

        if (usuario is null || !Contrasenas.Verificar(solicitud.Contrasena, usuario.ContrasenaHash, usuario.Sal))
            return Unauthorized(new { mensaje = "Correo o contraseña incorrectos." });

        return Ok(new
        {
            id = usuario.Id,
            idReferencia = usuario.IdReferencia,
            nombre = usuario.Nombre,
            correo = usuario.Correo,
            rol = usuario.Rol
        });
    }

    // GET api/auth/correo-disponible?correo=...
    [HttpGet("correo-disponible")]
    public IActionResult CorreoDisponible([FromQuery] string correo)
    {
        var c = (correo ?? "").Trim().ToLowerInvariant();
        return Ok(new { disponible = !_s.Usuarios.Any(u => u.Correo == c) });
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
