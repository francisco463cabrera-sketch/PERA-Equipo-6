using Microsoft.AspNetCore.Http;

namespace PERA.API.Models;

// Cuerpos de las peticiones del módulo académico y de autenticación

public class LoginRequest
{
    public string Correo { get; set; } = "";
    public string Contrasena { get; set; } = "";
    // El rol lo define el servidor; se acepta por compatibilidad con el login actual
    public string? Rol { get; set; }
}

public class RegistroForm
{
    public string Nombre { get; set; } = "";
    public string Carnet { get; set; } = "";
    public string Correo { get; set; } = "";
    public string? Telefono { get; set; }
    public string Contrasena { get; set; } = "";
    public IFormFile? RecordPdf { get; set; }
}

public class ClaseRequest
{
    public int IdComputo { get; set; }
    public string Fecha { get; set; } = "";
    public string HoraInicio { get; set; } = "";
    public string HoraFin { get; set; } = "";
}

public class PresenciaRequest
{
    public int IdEstudiante { get; set; }
    public bool Asistio { get; set; }
}

public class AsistenciaRequest
{
    public List<PresenciaRequest> Presentes { get; set; } = new();
}

public class BitacoraRequest
{
    public int IdComputo { get; set; }
    public int IdEstudiante { get; set; }
    public string Temas { get; set; } = "";
    public string Avances { get; set; } = "";
    public string? Observaciones { get; set; }
    public decimal? Calificacion { get; set; }
}

public class DisponibilidadRequest
{
    public string Fecha { get; set; } = "";
    public string HoraInicio { get; set; } = "";
    public string HoraFin { get; set; } = "";
}

public class AgendarConsultaRequest
{
    public int IdDisponibilidad { get; set; }
    public string Motivo { get; set; } = "";
}

public class ComputoRequest
{
    public string FechaInicio { get; set; } = "";
    public string FechaFin { get; set; } = "";
}
