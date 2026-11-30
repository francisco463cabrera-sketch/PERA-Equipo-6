namespace PERA.API.Models
{
    public class MateriaCursada
    {
        public int IdCursada { get; set; }

        public int IdExpediente { get; set; }

        public string Codigo { get; set; } = "";

        public string Nombre { get; set; } = "";

        public string Ciclo { get; set; } = "";

        public decimal Nota { get; set; }

        public short Uv { get; set; }
    }
}