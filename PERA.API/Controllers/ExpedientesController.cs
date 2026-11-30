using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PERA.API.Data;
using PERA.API.Models;

namespace PERA.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ExpedientesController : ControllerBase
    {
        private readonly ConexionPostgreSQL _conexion;

        public ExpedientesController(ConexionPostgreSQL conexion)
        {
            _conexion = conexion;
        }

        // Consultar todos los expedientes

        [HttpGet]
        public async Task<IActionResult> ObtenerExpedientes()
        {
            var expedientes = new List<object>();

            await using var conexion = _conexion.ObtenerConexion();

            await conexion.OpenAsync();

            string sql = @"
                SELECT
                    ex.id_expediente,
                    e.id_egresado,
                    e.carnet,
                    u.nombre,
                    u.correo,
                    ex.cum,
                    ex.uv_requeridas,
                    ex.fecha_registro
                FROM expediente ex
                INNER JOIN egresado e
                    ON ex.id_egresado = e.id_egresado
                INNER JOIN usuario u
                    ON e.id_usuario = u.id_usuario
                ORDER BY u.nombre";

            await using var comando = new NpgsqlCommand(sql, conexion);

            await using var lector = await comando.ExecuteReaderAsync();

            while (await lector.ReadAsync())
            {
                expedientes.Add(new
                {
                    idExpediente = lector.GetInt32(0),
                    idEgresado = lector.GetInt32(1),
                    carnet = lector.GetString(2),
                    nombre = lector.GetString(3),
                    correo = lector.GetString(4),

                    cum = lector.IsDBNull(5)
                        ? (decimal?)null
                        : lector.GetDecimal(5),

                    uvRequeridas = lector.IsDBNull(6)
                        ? (short?)null
                        : lector.GetInt16(6),

                    fechaRegistro = lector.GetFieldValue<DateOnly>(7)
                });
            }

            return Ok(expedientes);
        }

        // Consultar un expediente especifico

        [HttpGet("{id:int}")]
        public async Task<IActionResult> ObtenerExpediente(int id)
        {
            await using var conexion = _conexion.ObtenerConexion();

            await conexion.OpenAsync();

            string sql = @"
                SELECT
                    ex.id_expediente,
                    e.id_egresado,
                    e.carnet,
                    u.nombre,
                    u.correo,
                    ex.cum,
                    ex.uv_requeridas,
                    ex.fecha_registro
                FROM expediente ex
                INNER JOIN egresado e
                    ON ex.id_egresado = e.id_egresado
                INNER JOIN usuario u
                    ON e.id_usuario = u.id_usuario
                WHERE ex.id_expediente = @id";

            object expediente;

            await using (var comando = new NpgsqlCommand(sql, conexion))
            {
                comando.Parameters.AddWithValue("id", id);

                await using var lector = await comando.ExecuteReaderAsync();

                if (!await lector.ReadAsync())
                {
                    return NotFound(new
                    {
                        mensaje = "Expediente no encontrado"
                    });
                }

                expediente = new
                {
                    idExpediente = lector.GetInt32(0),
                    idEgresado = lector.GetInt32(1),
                    carnet = lector.GetString(2),
                    nombre = lector.GetString(3),
                    correo = lector.GetString(4),

                    cum = lector.IsDBNull(5)
                        ? (decimal?)null
                        : lector.GetDecimal(5),

                    uvRequeridas = lector.IsDBNull(6)
                        ? (short?)null
                        : lector.GetInt16(6),

                    fechaRegistro = lector.GetFieldValue<DateOnly>(7)
                };
            }

            // Consultar las materias del expediente

            var materias = new List<MateriaCursada>();

            string sqlMaterias = @"
                SELECT
                    id_cursada,
                    id_expediente,
                    codigo,
                    nombre,
                    ciclo,
                    nota,
                    uv
                FROM materia_cursada
                WHERE id_expediente = @id
                ORDER BY ciclo, codigo";

            await using var comandoMaterias =
                new NpgsqlCommand(sqlMaterias, conexion);

            comandoMaterias.Parameters.AddWithValue("id", id);

            await using var lectorMaterias =
                await comandoMaterias.ExecuteReaderAsync();

            while (await lectorMaterias.ReadAsync())
            {
                materias.Add(new MateriaCursada
                {
                    IdCursada = lectorMaterias.GetInt32(0),
                    IdExpediente = lectorMaterias.GetInt32(1),
                    Codigo = lectorMaterias.GetString(2),
                    Nombre = lectorMaterias.GetString(3),
                    Ciclo = lectorMaterias.GetString(4),
                    Nota = lectorMaterias.GetDecimal(5),
                    Uv = lectorMaterias.GetInt16(6)
                });
            }

            return Ok(new
            {
                expediente,
                materias
            });
        }



        
// Evaluar elegibilidad para el PERA

[HttpPut("{id:int}/evaluar")]
public async Task<IActionResult> EvaluarExpediente(
    int id, EvaluacionPera datos)
{
    decimal cum = datos.Cum;

    // Validar el CUM

    if (cum < 0 || cum > 10 ||
        decimal.Round(cum, 2) != cum)
    {
        return BadRequest(new
        {
            mensaje = "El CUM debe estar entre 0 y 10 y tener como maximo dos decimales"
        });
    }

    short? uvRequeridas = null;

    string clasificacion;

    // Clasificar segun el CUM

    if (cum < 6.00m)
    {
        clasificacion = "NO ELEGIBLE";
    }
    else if (cum <= 6.33m)
    {
        uvRequeridas = 16;
        clasificacion = "CANDIDATO";
    }
    else if (cum <= 6.66m)
    {
        uvRequeridas = 12;
        clasificacion = "CANDIDATO";
    }
    else if (cum <= 6.99m)
    {
        uvRequeridas = 8;
        clasificacion = "CANDIDATO";
    }
    else
    {
        clasificacion = "NO REQUIERE PERA";
    }

    // Conectar con PostgreSQL

    await using var conexion = _conexion.ObtenerConexion();

    await conexion.OpenAsync();

    // Actualizar el expediente

    string sql = @"
        UPDATE expediente
        SET cum = @cum,
            uv_requeridas = @uv
        WHERE id_expediente = @id";

    await using var comando =
        new NpgsqlCommand(sql, conexion);

    comando.Parameters.AddWithValue("cum", cum);

    comando.Parameters.Add(
        "uv", NpgsqlTypes.NpgsqlDbType.Smallint
    ).Value = (object?)uvRequeridas ?? DBNull.Value;

    comando.Parameters.AddWithValue("id", id);

    int filas = await comando.ExecuteNonQueryAsync();

    if (filas == 0)
    {
        return NotFound(new
        {
            mensaje = "Expediente no encontrado"
        });
    }

    return Ok(new
    {
        mensaje = "Expediente evaluado correctamente",
        idExpediente = id,
        cum,
        uvRequeridas,
        clasificacion
    });
}


// Consultar candidatos al PERA

[HttpGet("candidatos")]
public async Task<IActionResult> ObtenerCandidatos(int? uv)
{
    // Validar el filtro de unidades valorativas

    if (uv.HasValue && uv != 8 && uv != 12 && uv != 16)
    {
        return BadRequest(new
        {
            mensaje = "Las UV deben ser 8, 12 o 16"
        });
    }

    var candidatos = new List<object>();

    await using var conexion = _conexion.ObtenerConexion();

    await conexion.OpenAsync();

    string sql = @"
        SELECT
            ex.id_expediente,
            e.id_egresado,
            e.carnet,
            u.nombre,
            u.correo,
            ex.cum,
            ex.uv_requeridas
        FROM expediente ex
        INNER JOIN egresado e
            ON ex.id_egresado = e.id_egresado
        INNER JOIN usuario u
            ON e.id_usuario = u.id_usuario
        WHERE ex.cum BETWEEN 6.00 AND 6.99
          AND u.activo = true
          AND u.rol = 'ESTUDIANTE'";

    // Aplicar filtro cuando se indiquen las UV

    if (uv.HasValue)
    {
        sql += " AND ex.uv_requeridas = @uv";
    }

    sql += " ORDER BY ex.cum ASC, u.nombre ASC";

    await using var comando =
        new NpgsqlCommand(sql, conexion);

    if (uv.HasValue)
    {
        comando.Parameters.AddWithValue("uv", uv.Value);
    }

    await using var lector =
        await comando.ExecuteReaderAsync();

    while (await lector.ReadAsync())
    {
        candidatos.Add(new
        {
            idExpediente = lector.GetInt32(0),
            idEgresado = lector.GetInt32(1),
            carnet = lector.GetString(2),
            nombre = lector.GetString(3),
            correo = lector.GetString(4),
            cum = lector.GetDecimal(5),

            uvRequeridas = lector.IsDBNull(6)
                ? (short?)null
                : lector.GetInt16(6),

            clasificacion = "CANDIDATO"
        });
    }

    return Ok(candidatos);
}

// Consultar record academico en PDF

[HttpGet("{id:int}/record")]
public async Task<IActionResult> ObtenerRecord(int id)
{
    await using var conexion = _conexion.ObtenerConexion();

    await conexion.OpenAsync();

    string sql = @"
        SELECT archivo_record
        FROM expediente
        WHERE id_expediente = @id";

    await using var comando =
        new NpgsqlCommand(sql, conexion);

    comando.Parameters.AddWithValue("id", id);

    var resultado = await comando.ExecuteScalarAsync();

    if (resultado == null || resultado == DBNull.Value)
    {
        return NotFound(new
        {
            mensaje = "Record academico no encontrado"
        });
    }

    string nombreArchivo = Path.GetFileName(
        resultado.ToString()!
    );

    string ruta = Path.Combine(
        Directory.GetCurrentDirectory(),
        "Archivos",
        "Records",
        nombreArchivo
    );

    if (!System.IO.File.Exists(ruta))
    {
        return NotFound(new
        {
            mensaje = "El archivo PDF no existe"
        });
    }

    return PhysicalFile(ruta, "application/pdf");
}

// Descargar record academico en PDF

[HttpGet("{id:int}/record/descargar")]
public async Task<IActionResult> DescargarRecord(int id)
{
    await using var conexion = _conexion.ObtenerConexion();

    await conexion.OpenAsync();

    string sql = @"
        SELECT archivo_record
        FROM expediente
        WHERE id_expediente = @id";

    await using var comando =
        new NpgsqlCommand(sql, conexion);

    comando.Parameters.AddWithValue("id", id);

    var resultado = await comando.ExecuteScalarAsync();

    if (resultado == null || resultado == DBNull.Value)
    {
        return NotFound(new
        {
            mensaje = "Record academico no encontrado"
        });
    }

    string nombreArchivo = Path.GetFileName(
        resultado.ToString()!
    );

    string ruta = Path.Combine(
        Directory.GetCurrentDirectory(),
        "Archivos",
        "Records",
        nombreArchivo
    );

    if (!System.IO.File.Exists(ruta))
    {
        return NotFound(new
        {
            mensaje = "El archivo PDF no existe"
        });
    }

    return PhysicalFile(
        ruta,
        "application/pdf",
        nombreArchivo
    );
}

    }
}
