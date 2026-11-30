namespace PERA.API.Models
{
    public class Expediente
    {
        public int IdExpediente { get; set; }

        public int IdEgresado { get; set; }

        public decimal? Cum { get; set; }

        public short? UvRequeridas { get; set; }

        public string ArchivoRecord { get; set; } = "";

        public DateOnly FechaRegistro { get; set; }
    }
}
