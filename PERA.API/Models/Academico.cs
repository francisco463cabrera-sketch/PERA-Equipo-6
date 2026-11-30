using System.Text.Json.Serialization;

namespace PERA.API.Models;

// Rol: COORDINADOR | DOCENTE | ESTUDIANTE

public class Computo
{
    public int Id { get; set; }
    public int Numero { get; set; }
    public string FechaInicio { get; set; } = "";   // AAAA-MM-DD
    public string FechaFin { get; set; } = "";
}

public class Clase
{
    public int Id { get; set; }
    public int IdGrupo { get; set; }
    public int IdComputo { get; set; }
    public string Fecha { get; set; } = "";          // AAAA-MM-DD
    public string HoraInicio { get; set; } = "";     // HH:mm
    public string HoraFin { get; set; } = "";
}

public class RegistroAsistencia
{
    public int IdClase { get; set; }
    public int IdEstudiante { get; set; }
    public bool Asistio { get; set; }
}

public class Bitacora
{
    public int IdComputo { get; set; }
    public int IdEstudiante { get; set; }
    public string Temas { get; set; } = "";
    public string Avances { get; set; } = "";
    public string? Observaciones { get; set; }
    public decimal? Calificacion { get; set; }
}

public class Disponibilidad
{
    public int Id { get; set; }
    public int IdDocente { get; set; }
    public string Fecha { get; set; } = "";
    public string HoraInicio { get; set; } = "";
    public string HoraFin { get; set; } = "";
    public bool Reservada { get; set; }
}

// Estado: AGENDADA | CANCELADA | REALIZADA
public class Consulta
{
    public int Id { get; set; }
    public int IdDisponibilidad { get; set; }
    public int IdEstudiante { get; set; }
    public string Motivo { get; set; } = "";
    public string Estado { get; set; } = "AGENDADA";
    public string FechaReserva { get; set; } = "";
}
