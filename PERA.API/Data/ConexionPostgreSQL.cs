using Npgsql;

namespace PERA.API.Data
{
    public class ConexionPostgreSQL
    {
        private readonly string _cadenaConexion;

        public ConexionPostgreSQL(IConfiguration configuration)
        {
            _cadenaConexion = configuration
                .GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException(
                    "No se encontró la cadena de conexión.");
        }

        public NpgsqlConnection ObtenerConexion()
        {
            return new NpgsqlConnection(_cadenaConexion);
        }
    }
}