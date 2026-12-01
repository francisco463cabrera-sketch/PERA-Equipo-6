using PERA.API.Data;

var builder = WebApplication.CreateBuilder(args);

// Controladores. Las validaciones se hacen a mano en cada controlador
// (mensajes en español), por eso se desactiva el [Required] implícito.
builder.Services.AddControllers(opciones =>
{
    opciones.SuppressImplicitRequiredAttributeForNonNullableReferenceTypes = true;
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Datos en memoria con datos de prueba.
// Al conectar PostgreSQL (EF Core), este servicio se reemplaza por el DbContext.
builder.Services.AddSingleton<PeraStore>();
builder.Services.AddSingleton<ConexionPostgreSQL>();

// Permite que el frontend de Angular (ng serve) llame a la API
builder.Services.AddCors(opciones =>
{
    opciones.AddDefaultPolicy(politica =>
        politica.WithOrigins("http://localhost:4200")
                .AllowAnyHeader()
                .AllowAnyMethod());
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseCors();

app.UseAuthorization();

app.MapControllers();

app.Run();
