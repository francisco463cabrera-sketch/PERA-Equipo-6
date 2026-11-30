using System.Text.Json.Serialization;

namespace PERA.API.Models;

// Estado: BORRADOR | PUBLICADO
public class Temario
{
    public int Id { get; set; }
    public string Titulo { get; set; } = "";
    public string Descripcion { get; set; } = "";
    public string Ciclo { get; set; } = "";
    public string NombreArchivo { get; set; } = "";
    public long Tamano { get; set; }
    public string UrlArchivo { get; set; } = "";
    public string Estado { get; set; } = "BORRADOR";
    public DateTime FechaCreacion { get; set; }
    public DateTime? FechaPublicacion { get; set; }

    // Ruta física del PDF en el servidor (no se envía al frontend)
    [JsonIgnore]
    public string? RutaArchivo { get; set; }
}
