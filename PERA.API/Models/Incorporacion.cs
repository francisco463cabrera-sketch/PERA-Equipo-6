namespace PERA.API.Models;

// Estados: PENDIENTE | INCORPORADO | NO_ELEGIBLE
public class Incorporacion
{
    // Es el mismo id del estudiante (igual que en el frontend)
    public int Id { get; set; }
    public Estudiante Estudiante { get; set; } = null!;
    public string? Ciclo { get; set; }
    public int UvRequeridas { get; set; }
    public string Estado { get; set; } = "PENDIENTE";
    public bool ExpedienteVerificado { get; set; }
    public bool RequisitosVerificados { get; set; }
    public DateTime? FechaConfirmacion { get; set; }
    public string Observaciones { get; set; } = "";
}
