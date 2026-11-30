using System.Text.Json.Serialization;

namespace PERA.API.Models
{
    public class Usuario
    {
        public int IdUsuario { get; set; }

        public int Id
        {
            get => IdUsuario;
            set => IdUsuario = value;
        }

        public string Nombre { get; set; } = "";

        public string Correo { get; set; } = "";

        public string? Telefono { get; set; }

        public string Rol { get; set; } = "ESTUDIANTE";

        public bool Activo { get; set; }

        public int? IdReferencia { get; set; }

        public DateTime FechaRegistro { get; set; }

        [JsonIgnore]
        public string ContrasenaHash { get; set; } = "";

        [JsonIgnore]
        public string Sal { get; set; } = "";
    }
}