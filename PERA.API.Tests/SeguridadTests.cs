using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using PERA.API.Services;

namespace PERA.API.Tests;

public class ContrasenasTests
{
    [Fact]
    public void Verifica_la_contrasena_correcta_y_rechaza_otra()
    {
        var (hash, sal) = Contrasenas.Crear("Secreta123");

        Assert.True(Contrasenas.Verificar("Secreta123", hash, sal));
        Assert.False(Contrasenas.Verificar("secreta123", hash, sal));
    }

    [Fact]
    public void Cada_hash_usa_una_sal_distinta()
    {
        var a = Contrasenas.Crear("Secreta123");
        var b = Contrasenas.Crear("Secreta123");

        Assert.NotEqual(a.Sal, b.Sal);
        Assert.NotEqual(a.Hash, b.Hash);
    }

    [Fact]
    public void Verifica_el_formato_de_los_usuarios_iniciales()
    {
        // 07-usuarios-iniciales.sql: coordinador@ues.edu.sv / Pera2026 ("hash:sal")
        var partes = "u8Ky9NePsZxFie7AtfjJ0SKxctiW3+fJIKYOXadxJkU=:WunwchcdYHmFBO+JzxfVTw==".Split(':');
        Assert.True(Contrasenas.Verificar("Pera2026", partes[0], partes[1]));
    }
}

public class TokensTests
{
    internal const string Clave = "clave-de-prueba-de-al-menos-32-caracteres!";

    internal static IConfiguration Configuracion(string? clave = Clave, int? minutos = null)
    {
        var valores = new Dictionary<string, string?> { ["Jwt:Clave"] = clave, ["Jwt:Emisor"] = "PERA.API" };
        if (minutos is not null) valores["Jwt:MinutosValidez"] = minutos.ToString();
        return new ConfigurationBuilder().AddInMemoryCollection(valores).Build();
    }

    [Fact]
    public void Crea_un_token_firmado_con_usuario_rol_y_referencia()
    {
        var configuracion = Configuracion();
        var (token, expira) = new Tokens(configuracion).Crear(4, 1, "ESTUDIANTE");

        var principal = new JwtSecurityTokenHandler { MapInboundClaims = false }.ValidateToken(token, new TokenValidationParameters
        {
            ValidIssuer = "PERA.API",
            ValidAudience = "PERA.API",
            IssuerSigningKey = Tokens.Clave(configuracion)
        }, out _);

        Assert.Equal("4", principal.FindFirst(JwtRegisteredClaimNames.Sub)?.Value);
        Assert.Equal("ESTUDIANTE", principal.FindFirst(Tokens.ClaimRol)?.Value);
        Assert.Equal("1", principal.FindFirst(Tokens.ClaimReferencia)?.Value);
        Assert.InRange(expira, DateTime.UtcNow.AddMinutes(29), DateTime.UtcNow.AddMinutes(31));
    }

    [Fact]
    public void La_duracion_se_configura_en_minutos()
        => Assert.Equal(TimeSpan.FromMinutes(5), new Tokens(Configuracion(minutos: 5)).Duracion);

    [Theory]
    [InlineData(null)]
    [InlineData("corta")]
    public void Exige_una_clave_de_al_menos_32_caracteres(string? clave)
        => Assert.Throws<InvalidOperationException>(() => Tokens.Clave(Configuracion(clave)));

    [Fact]
    public void Un_token_firmado_con_otra_clave_no_es_valido()
    {
        var (token, _) = new Tokens(Configuracion()).Crear(4, 1, "ESTUDIANTE");

        Assert.ThrowsAny<SecurityTokenException>(() => new JwtSecurityTokenHandler().ValidateToken(token, new TokenValidationParameters
        {
            ValidIssuer = "PERA.API",
            ValidAudience = "PERA.API",
            IssuerSigningKey = Tokens.Clave(Configuracion("otra-clave-distinta-de-al-menos-32-caracteres"))
        }, out _));
    }

    [Fact]
    public void La_cookie_de_sesion_es_HttpOnly_y_SameSite_Strict()
    {
        var contexto = new DefaultHttpContext();
        Tokens.EscribirCookie(contexto.Response, "abc", DateTime.UtcNow.AddMinutes(30));

        var cookie = contexto.Response.Headers.SetCookie.ToString().ToLowerInvariant();
        Assert.Contains("pera_sesion=abc", cookie);
        Assert.Contains("httponly", cookie);
        Assert.Contains("samesite=strict", cookie);
        Assert.Contains("path=/api", cookie);
    }
}

public class FiltrosTests
{
    private static ActionExecutingContext Contexto(
        IDictionary<string, object?> argumentos, string? sub = null, string? referencia = null, string? valorRuta = null)
    {
        var claims = new List<Claim>();
        if (sub is not null) claims.Add(new Claim(JwtRegisteredClaimNames.Sub, sub));
        if (referencia is not null) claims.Add(new Claim(Tokens.ClaimReferencia, referencia));

        var http = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "prueba")) };
        var ruta = new RouteData();
        if (valorRuta is not null) ruta.Values["idEstudiante"] = valorRuta;

        return new ActionExecutingContext(
            new ActionContext(http, ruta, new ActionDescriptor()),
            new List<IFilterMetadata>(), argumentos, controller: new object());
    }

    [Fact]
    public void PropietarioRuta_permite_consultar_los_datos_propios()
    {
        var contexto = Contexto(new Dictionary<string, object?>(), referencia: "7", valorRuta: "7");
        new PropietarioRutaAttribute("idEstudiante").OnActionExecuting(contexto);
        Assert.Null(contexto.Result);
    }

    [Theory]
    [InlineData("8")]
    [InlineData(null)]
    public void PropietarioRuta_bloquea_los_datos_de_otro_usuario(string? referencia)
    {
        var contexto = Contexto(new Dictionary<string, object?>(), referencia: referencia, valorRuta: "7");
        new PropietarioRutaAttribute("idEstudiante").OnActionExecuting(contexto);
        Assert.Equal(403, Assert.IsType<ObjectResult>(contexto.Result).StatusCode);
    }

    private class SolicitudConCoordinador
    {
        public int IdCoordinador { get; set; }
    }

    [Fact]
    public void CoordinadorDelToken_reemplaza_el_id_enviado_por_el_del_token()
    {
        var solicitud = new SolicitudConCoordinador { IdCoordinador = 99 };
        var contexto = Contexto(new Dictionary<string, object?> { ["s"] = solicitud, ["id"] = 5 }, sub: "1");

        new CoordinadorDelTokenAttribute().OnActionExecuting(contexto);

        Assert.Equal(1, solicitud.IdCoordinador);
    }

    [Fact]
    public void CoordinadorDelToken_no_cambia_nada_sin_usuario()
    {
        var solicitud = new SolicitudConCoordinador { IdCoordinador = 99 };
        new CoordinadorDelTokenAttribute().OnActionExecuting(Contexto(new Dictionary<string, object?> { ["s"] = solicitud }));
        Assert.Equal(99, solicitud.IdCoordinador);
    }
}
