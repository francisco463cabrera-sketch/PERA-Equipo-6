namespace PERA.API.Models;

// Modelo de expediente del coordinador
public class Expediente
{
    public int IdExpediente { get; set; }
    public int IdEgresado { get; set; }
    public decimal? Cum { get; set; }
    public short? UvRequeridas { get; set; }
    public string ArchivoRecord { get; set; } = "";
    public DateOnly FechaRegistro { get; set; }
}

// Asignatura cursada
public class Materia
{
    public string Ciclo { get; set; } = "";
    public string Codigo { get; set; } = "";
    public string Nombre { get; set; } = "";
    public int Matricula { get; set; }
    public int Uv { get; set; }
    public decimal Um { get; set; }
    public string Tipo { get; set; } = "NM";
    public decimal Nota { get; set; }
    public string Estado { get; set; } = "";
}

// Expediente académico de un estudiante
public class Estudiante
{
    public int Id { get; set; }
    public string Carnet { get; set; } = "";
    public string Nombre { get; set; } = "";
    public string? Correo { get; set; }
    public string? Telefono { get; set; }
    public string Carrera { get; set; } = "";
    public string Estado { get; set; } = "";
    public int Plan { get; set; }
    public string Modalidad { get; set; } = "";
    public decimal? Cum { get; set; }
    public decimal Promedio { get; set; }
    public int Avance { get; set; }
    public int Cursadas { get; set; }
    public int Aprobadas { get; set; }
    public int Reprobadas { get; set; }
    public int Uv { get; set; }
    public decimal Um { get; set; }
    public string Archivo { get; set; } = "";
    public List<Materia> Materias { get; set; } = new();
}