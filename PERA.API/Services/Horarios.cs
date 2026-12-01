using System.Globalization;

namespace PERA.API.Services;

// Conversión y validación de fechas (AAAA-MM-DD) y horas (HH:mm)
// que llegan desde el frontend.
public static class Horarios
{
    public static bool TryFecha(string? texto, out DateOnly fecha)
        => DateOnly.TryParseExact(texto, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out fecha);

    public static bool TryHora(string? texto, out TimeOnly hora)
        => TimeOnly.TryParseExact(texto, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out hora);

    // Valida un horario completo; devuelve el mensaje de error o null
    public static string? Validar(string? fecha, string? horaInicio, string? horaFin,
        out DateOnly dia, out TimeOnly inicio, out TimeOnly fin)
    {
        inicio = default; fin = default;
        if (!TryFecha(fecha, out dia)) return "La fecha debe tener el formato AAAA-MM-DD.";
        if (!TryHora(horaInicio, out inicio) || !TryHora(horaFin, out fin)) return "La hora debe tener el formato HH:mm.";
        if (inicio >= fin) return "La hora de inicio debe ser menor que la de fin.";
        return null;
    }
}
