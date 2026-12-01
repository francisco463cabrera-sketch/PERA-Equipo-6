using System.Text;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using PERA.API.Controllers;
using PERA.API.Data;
using PERA.API.Models;
using PERA.API.Services;

namespace PERA.API.Tests;

public class ArchivoPdfTests
{
    internal static IFormFile Archivo(string nombre, byte[] contenido)
        => new FormFile(new MemoryStream(contenido), 0, contenido.Length, "archivo", nombre);

    [Fact]
    public async Task Acepta_un_PDF_valido()
        => Assert.Null(await ArchivoPdf.ValidarAsync(Archivo("record.PDF", Encoding.ASCII.GetBytes("%PDF-1.4 ..."))));

    [Fact]
    public async Task Rechaza_otra_extension()
        => Assert.Contains("PDF", await ArchivoPdf.ValidarAsync(Archivo("record.docx", Encoding.ASCII.GetBytes("%PDF-1.4"))));

    [Fact]
    public async Task Rechaza_un_archivo_vacio()
        => Assert.Contains("vacío", await ArchivoPdf.ValidarAsync(Archivo("record.pdf", Array.Empty<byte>())));

    [Fact]
    public async Task Rechaza_un_archivo_que_no_empieza_con_la_firma_PDF()
        => Assert.Contains("no es un PDF", await ArchivoPdf.ValidarAsync(Archivo("falso.pdf", Encoding.ASCII.GetBytes("hola mundo"))));

    [Fact]
    public async Task Guarda_con_nombre_aleatorio_y_elimina()
    {
        var carpeta = Path.Combine(Path.GetTempPath(), "pera-pruebas-" + Guid.NewGuid().ToString("N"));
        var ruta = await ArchivoPdf.GuardarAsync(Archivo("mi record.pdf", Encoding.ASCII.GetBytes("%PDF-1.4")), carpeta);

        Assert.True(File.Exists(ruta));
        Assert.EndsWith(".pdf", ruta);
        Assert.DoesNotContain("mi record", ruta);

        ArchivoPdf.Eliminar(ruta);
        Assert.False(File.Exists(ruta));
        Directory.Delete(carpeta);
    }
}

// Las validaciones de entrada responden antes de abrir la base de datos,
// así que se prueban sin PostgreSQL.
public class ValidacionControladoresTests
{
    private static ConexionPostgreSQL Conexion() => new(new ConfigurationBuilder()
        .AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = "Host=127.0.0.1;Port=1;Database=x;Username=x;Password=x;Timeout=1"
        }).Build());

    private class Entorno : IWebHostEnvironment
    {
        public string WebRootPath { get; set; } = Path.GetTempPath();
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string ApplicationName { get; set; } = "PERA.API";
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string ContentRootPath { get; set; } = Path.GetTempPath();
        public string EnvironmentName { get; set; } = "Testing";
    }

    private static int? Estado(IActionResult resultado) => (resultado as ObjectResult)?.StatusCode;

    private static AuthController Auth() => new(new Entorno(), Conexion(), new Tokens(TokensTests.Configuracion()));

    [Fact]
    public async Task Login_exige_correo_y_contrasena()
        => Assert.Equal(400, Estado(await Auth().Login(new LoginRequest { Correo = " ", Contrasena = "" })));

    [Fact]
    public async Task Registro_informa_cada_campo_invalido()
    {
        var resultado = await Auth().Registro(new RegistroForm
        {
            Nombre = "A",
            Carnet = "123",
            Correo = "no-es-correo",
            Telefono = "abc",
            Contrasena = "corta",
            RecordPdf = ArchivoPdfTests.Archivo("x.pdf", Encoding.ASCII.GetBytes("hola"))
        });

        var cuerpo = Assert.IsType<BadRequestObjectResult>(resultado).Value!;
        var errores = (Dictionary<string, string>)cuerpo.GetType().GetProperty("errores")!.GetValue(cuerpo)!;
        Assert.Equal(new[] { "carnet", "contrasena", "correo", "nombre", "recordPdf", "telefono" }, errores.Keys.OrderBy(k => k));
    }

    [Fact]
    public async Task Registro_exige_el_record_en_PDF()
    {
        var resultado = await Auth().Registro(new RegistroForm
        {
            Nombre = "Ana López", Carnet = "AL12345", Correo = "al@ues.edu.sv", Contrasena = "Secreta123"
        });
        Assert.Equal(400, Estado(resultado));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Agendar_consulta_exige_motivo(string motivo)
    {
        var resultado = await new EstudiantesController(Conexion())
            .Agendar(1, new AgendarConsultaRequest { IdDisponibilidad = 1, Motivo = motivo });
        Assert.Equal(400, Estado(resultado));
    }

    [Fact]
    public async Task Agendar_consulta_limita_el_motivo_a_500_caracteres()
    {
        var resultado = await new EstudiantesController(Conexion())
            .Agendar(1, new AgendarConsultaRequest { IdDisponibilidad = 1, Motivo = new string('x', 501) });
        Assert.Equal(400, Estado(resultado));
    }

    private static DocentesController Docentes() => new(Conexion())
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
    };

    [Theory]
    [InlineData("2026-13-01", "2026-12-31")]
    [InlineData("2026-12-31", "2026-12-01")]
    public async Task Computo_valida_las_fechas(string inicio, string fin)
        => Assert.Equal(400, Estado(await Docentes().CrearComputo(2, new ComputoRequest { FechaInicio = inicio, FechaFin = fin })));

    [Fact]
    public async Task Clase_valida_el_horario()
        => Assert.Equal(400, Estado(await Docentes().CrearClase(2, new ClaseRequest
        {
            IdComputo = 1, Fecha = "2026-12-01", HoraInicio = "10:00", HoraFin = "09:00"
        })));

    [Fact]
    public async Task Bitacora_exige_temas_y_avances()
        => Assert.Equal(400, Estado(await Docentes().GuardarBitacora(2, new BitacoraRequest
        {
            IdComputo = 1, IdEstudiante = 1, Temas = " ", Avances = "Bien"
        })));

    [Theory]
    [InlineData(-0.5)]
    [InlineData(10.5)]
    public async Task Bitacora_limita_la_calificacion_entre_0_y_10(double calificacion)
        => Assert.Equal(400, Estado(await Docentes().GuardarBitacora(2, new BitacoraRequest
        {
            IdComputo = 1, IdEstudiante = 1, Temas = "T", Avances = "A", Calificacion = (decimal)calificacion
        })));

    [Fact]
    public async Task Disponibilidad_no_acepta_fechas_pasadas()
        => Assert.Equal(400, Estado(await Docentes().AgregarDisponibilidad(2, new DisponibilidadRequest
        {
            Fecha = "2000-01-01", HoraInicio = "09:00", HoraFin = "10:00"
        })));
}
