namespace PERA.API.Models
{
    public class RecordAcademico
    {
        public string Carnet { get; set; } = "";
        public string? Carrera { get; set; }
        public int? Plan { get; set; }
        public string? Modalidad { get; set; }
        public string? EstadoAcademico { get; set; }
        public List<MateriaCursada> Materias { get; set; } = new();
        public decimal Cum { get; set; }
        public decimal Promedio { get; set; }
        public decimal Avance { get; set; }

        public int Cursadas { get; set; }
        public int Aprobadas { get; set; }
        public int Reprobadas { get; set; }
        public int Retiradas { get; set; }

        public int UV { get; set; }
        public decimal UM { get; set; }
    }
}