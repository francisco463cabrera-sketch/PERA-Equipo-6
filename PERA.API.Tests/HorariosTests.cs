using PERA.API.Services;

namespace PERA.API.Tests;

public class HorariosTests
{
    [Theory]
    [InlineData("2026-11-30", true)]
    [InlineData("2026-02-30", false)]
    [InlineData("30/11/2026", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void TryFecha_acepta_solo_AAAA_MM_DD(string? texto, bool valida)
        => Assert.Equal(valida, Horarios.TryFecha(texto, out _));

    [Theory]
    [InlineData("08:00", true)]
    [InlineData("23:59", true)]
    [InlineData("24:00", false)]
    [InlineData("8:00", false)]
    [InlineData("08:00:00", false)]
    public void TryHora_acepta_solo_HH_mm(string texto, bool valida)
        => Assert.Equal(valida, Horarios.TryHora(texto, out _));

    [Fact]
    public void Validar_devuelve_las_partes_de_un_horario_correcto()
    {
        var error = Horarios.Validar("2026-12-01", "08:00", "10:30", out var dia, out var inicio, out var fin);

        Assert.Null(error);
        Assert.Equal(new DateOnly(2026, 12, 1), dia);
        Assert.Equal(new TimeOnly(8, 0), inicio);
        Assert.Equal(new TimeOnly(10, 30), fin);
    }

    [Theory]
    [InlineData("01-12-2026", "08:00", "10:00", "fecha")]
    [InlineData("2026-12-01", "8", "10:00", "hora")]
    [InlineData("2026-12-01", "10:00", "10:00", "menor")]
    [InlineData("2026-12-01", "11:00", "10:00", "menor")]
    public void Validar_rechaza_horarios_invalidos(string fecha, string inicio, string fin, string mensaje)
    {
        var error = Horarios.Validar(fecha, inicio, fin, out _, out _, out _);
        Assert.NotNull(error);
        Assert.Contains(mensaje, error);
    }
}
