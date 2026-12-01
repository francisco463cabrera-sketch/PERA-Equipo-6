using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.IdentityModel.Tokens;

namespace PERA.API.Services;

// Emisión de tokens JWT al iniciar sesión.
// idReferencia: id_egresado para estudiantes; id_usuario para docentes y coordinador.
// El token dura poco (30 minutos por defecto, RNF-4) y el frontend lo renueva
// mientras el usuario tiene actividad (POST api/auth/renovar).
public class Tokens
{
    public const string ClaimReferencia = "idReferencia";
    public const string ClaimRol = "role";
    public const string Cookie = "pera_sesion";

    private readonly SymmetricSecurityKey _clave;
    private readonly string _emisor;

    public TimeSpan Duracion { get; }

    public Tokens(IConfiguration configuration)
    {
        _clave = Clave(configuration);
        _emisor = configuration["Jwt:Emisor"] ?? "PERA.API";
        Duracion = TimeSpan.FromMinutes(configuration.GetValue("Jwt:MinutosValidez", 30));
    }

    public static SymmetricSecurityKey Clave(IConfiguration configuration)
    {
        var texto = configuration["Jwt:Clave"];
        if (string.IsNullOrWhiteSpace(texto) || Encoding.UTF8.GetByteCount(texto) < 32)
            throw new InvalidOperationException("Configura Jwt:Clave con al menos 32 caracteres.");
        return new SymmetricSecurityKey(Encoding.UTF8.GetBytes(texto));
    }

    public (string Token, DateTime Expira) Crear(int idUsuario, int idReferencia, string rol)
    {
        var expira = DateTime.UtcNow.Add(Duracion);

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, idUsuario.ToString()),
            new Claim(ClaimRol, rol),
            new Claim(ClaimReferencia, idReferencia.ToString())
        };

        var token = new JwtSecurityToken(
            issuer: _emisor,
            audience: _emisor,
            claims: claims,
            expires: expira,
            signingCredentials: new SigningCredentials(_clave, SecurityAlgorithms.HmacSha256));

        return (new JwtSecurityTokenHandler().WriteToken(token), expira);
    }

    // Guarda el token en una cookie HttpOnly: JavaScript no puede leerla (protege ante XSS)
    // y SameSite=Strict impide que otro sitio la envíe (protege ante CSRF).
    public static void EscribirCookie(HttpResponse respuesta, string token, DateTime expira)
        => respuesta.Cookies.Append(Cookie, token, new CookieOptions
        {
            HttpOnly = true,
            SameSite = SameSiteMode.Strict,
            Secure = respuesta.HttpContext.Request.IsHttps,
            Path = "/api",
            Expires = expira
        });

    public static void BorrarCookie(HttpResponse respuesta)
        => respuesta.Cookies.Delete(Cookie, new CookieOptions
        {
            HttpOnly = true,
            SameSite = SameSiteMode.Strict,
            Secure = respuesta.HttpContext.Request.IsHttps,
            Path = "/api"
        });
}

// Solo permite la petición si el id de la ruta es el del usuario del token
// (un estudiante no puede consultar los datos de otro).
[AttributeUsage(AttributeTargets.Class)]
public class PropietarioRutaAttribute : Attribute, IActionFilter
{
    private readonly string _parametro;

    public PropietarioRutaAttribute(string parametro) => _parametro = parametro;

    public void OnActionExecuting(ActionExecutingContext context)
    {
        var enRuta = context.RouteData.Values[_parametro]?.ToString();
        var enToken = context.HttpContext.User.FindFirst(Tokens.ClaimReferencia)?.Value;

        if (enRuta is null || enRuta != enToken)
            context.Result = new ObjectResult(new { mensaje = "No tienes permiso para consultar estos datos." })
            {
                StatusCode = StatusCodes.Status403Forbidden
            };
    }

    public void OnActionExecuted(ActionExecutedContext context) { }
}

// El id del coordinador se toma del token y no del cuerpo de la petición:
// cualquier argumento con una propiedad IdCoordinador recibe el id del usuario autenticado.
[AttributeUsage(AttributeTargets.Class)]
public class CoordinadorDelTokenAttribute : Attribute, IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext context)
    {
        var sub = context.HttpContext.User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
        if (!int.TryParse(sub, out var idUsuario)) return;

        foreach (var argumento in context.ActionArguments.Values)
        {
            var propiedad = argumento?.GetType().GetProperty("IdCoordinador");
            if (propiedad?.PropertyType == typeof(int) && propiedad.CanWrite)
                propiedad.SetValue(argumento, idUsuario);
        }
    }

    public void OnActionExecuted(ActionExecutedContext context) { }
}
