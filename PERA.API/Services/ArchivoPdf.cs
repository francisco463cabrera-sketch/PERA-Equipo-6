using System.Text;

namespace PERA.API.Services;

// Validación y guardado de archivos PDF (récord académico y temarios)
public static class ArchivoPdf
{
    public const long TamanoMaximo = 10 * 1024 * 1024; // 10 MB

    // Devuelve el mensaje de error o null si el archivo es válido
    public static async Task<string?> ValidarAsync(IFormFile archivo)
    {
        if (!archivo.FileName.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            return "Solo se permiten archivos PDF.";

        if (archivo.Length == 0)
            return "El archivo está vacío.";

        if (archivo.Length > TamanoMaximo)
            return "El archivo supera los 10 MB permitidos.";

        // Los PDF comienzan con la firma "%PDF-"
        var cabecera = new byte[5];
        using var flujo = archivo.OpenReadStream();
        var leidos = await flujo.ReadAsync(cabecera, 0, cabecera.Length);

        if (leidos < 5 || Encoding.ASCII.GetString(cabecera) != "%PDF-")
            return "El archivo seleccionado no es un PDF.";

        return null;
    }

    // Guarda el PDF con un nombre aleatorio y devuelve la ruta física
    public static async Task<string> GuardarAsync(IFormFile archivo, string carpeta)
    {
        Directory.CreateDirectory(carpeta);
        var ruta = Path.Combine(carpeta, Guid.NewGuid().ToString("N") + ".pdf");

        await using var destino = System.IO.File.Create(ruta);
        await archivo.CopyToAsync(destino);

        return ruta;
    }

    public static void Eliminar(string? ruta)
    {
        if (!string.IsNullOrEmpty(ruta) && System.IO.File.Exists(ruta))
            System.IO.File.Delete(ruta);
    }
}
