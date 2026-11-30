namespace PERA.API.Models;

// Tipo: GENERAL | DIRIGIDO | INCORPORACION
// Estado: BORRADOR | PUBLICADO
// TipoDestinatario: TODOS | GRUPO | ESTUDIANTE
public class Aviso
{
    public int Id { get; set; }
    public string Titulo { get; set; } = "";
    public string Contenido { get; set; } = "";
    public string Tipo { get; set; } = "GENERAL";
    public string Estado { get; set; } = "BORRADOR";
    public string TipoDestinatario { get; set; } = "TODOS";
    public int? IdDestinatario { get; set; }
    public List<int> Destinatarios { get; set; } = new();
    public string Remitente { get; set; } = "Coordinación de carrera";
    public DateTime FechaCreacion { get; set; }
    public DateTime? FechaEmision { get; set; }
}

// Marca de lectura de un aviso por un estudiante
public class AvisoLeido
{
    public int IdAviso { get; set; }
    public int IdEstudiante { get; set; }
}
