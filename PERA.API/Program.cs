using System.Security.Cryptography;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using PERA.API.Data;
using PERA.API.Services;

var builder = WebApplication.CreateBuilder(args);

// Controladores. Las validaciones se hacen a mano en cada controlador
// (mensajes en español), por eso se desactiva el [Required] implícito.
builder.Services.AddControllers(opciones =>
{
    opciones.SuppressImplicitRequiredAttributeForNonNullableReferenceTypes = true;
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddSingleton<ConexionPostgreSQL>();

// Clave de firma de los tokens: se define con la variable de entorno Jwt__Clave
// (o con dotnet user-secrets). Solo en desarrollo, si no existe, se genera una
// al iniciar; las sesiones abiertas se pierden al reiniciar la API.
if (string.IsNullOrWhiteSpace(builder.Configuration["Jwt:Clave"]))
{
    if (!builder.Environment.IsDevelopment())
        throw new InvalidOperationException("Configura la variable de entorno Jwt__Clave (mínimo 32 caracteres).");

    builder.Configuration["Jwt:Clave"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
}

builder.Services.AddSingleton<Tokens>();

// Autenticación con JWT. El token viaja en una cookie HttpOnly (no la puede leer
// JavaScript); también se acepta el encabezado Authorization: Bearer (Swagger, pruebas).
var emisor = builder.Configuration["Jwt:Emisor"] ?? "PERA.API";
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opciones =>
    {
        opciones.MapInboundClaims = false;
        opciones.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = emisor,
            ValidAudience = emisor,
            IssuerSigningKey = Tokens.Clave(builder.Configuration),
            RoleClaimType = Tokens.ClaimRol,
            ClockSkew = TimeSpan.FromSeconds(30)
        };
        opciones.Events = new JwtBearerEvents
        {
            OnMessageReceived = contexto =>
            {
                if (string.IsNullOrEmpty(contexto.Token) &&
                    contexto.Request.Cookies.TryGetValue(Tokens.Cookie, out var token))
                {
                    contexto.Token = token;
                }
                return Task.CompletedTask;
            }
        };
    });
builder.Services.AddAuthorization();

// Permite que el frontend de Angular llame a la API enviando la cookie de sesión
var origenes = builder.Configuration.GetSection("Cors:Origenes").Get<string[]>()
    ?? new[] { "http://localhost:4200", "https://localhost:4200" };
builder.Services.AddCors(opciones =>
{
    opciones.AddDefaultPolicy(politica =>
        politica.WithOrigins(origenes)
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials());
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    // En producción solo se atiende por HTTPS
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.UseCors();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
