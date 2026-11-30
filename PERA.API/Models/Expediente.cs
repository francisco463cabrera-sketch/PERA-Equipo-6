namespace PERA.API.Models;

// Asignatura cursada (frontend: models/expediente.ts -> Materia)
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
    public string Estado { get; set; } = "";   // AP | RP
}

// Expediente académico de un estudiante (frontend: models/expediente.ts -> Estudiante)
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
