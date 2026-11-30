namespace PERA.API.Models;

// Respuestas que combinan varias tablas (coinciden con models/estudiante.models.ts
// y models/docente.models.ts del frontend)

public class ConsultaEstudianteDto
{
    public int Id { get; set; }
    public int IdDisponibilidad { get; set; }
    public string Motivo { get; set; } = "";
    public string Estado { get; set; } = "";
    public string FechaReserva { get; set; } = "";
    public string Fecha { get; set; } = "";
    public string HoraInicio { get; set; } = "";
    public string HoraFin { get; set; } = "";
}

public class ConsultaDocenteDto
{
    public int Id { get; set; }
    public int IdDisponibilidad { get; set; }
    public int IdEstudiante { get; set; }
    public string NombreEstudiante { get; set; } = "";
    public string Motivo { get; set; } = "";
    public string Estado { get; set; } = "";
    public string Fecha { get; set; } = "";
    public string HoraInicio { get; set; } = "";
    public string HoraFin { get; set; } = "";
}
