using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PERA.API.Data;
using PERA.API.Services;
using PERA.API.Models;

namespace PERA.API.Controllers;

[ApiController]
[Authorize(Roles = "COORDINADOR")]
[CoordinadorDelToken]
[Route("api/[controller]")]
public class ExpedientesController : ControllerBase
{
    private readonly ConexionPostgreSQL _conexion;
    private readonly IWebHostEnvironment _env;

    public ExpedientesController(ConexionPostgreSQL conexion, IWebHostEnvironment env)
    {
        _conexion = conexion;
        _env = env;
    }

    // La vista reúne los datos personales y académicos.
    private const string Consulta = @"
        SELECT id_expediente, id_egresado, carnet, nombre, correo,
               cum, uv_requeridas, fecha_registro, clasificacion
        FROM vw_expedientes_egresados";

    private static object LeerExpediente(NpgsqlDataReader lector) => new
    {
        idExpediente = lector.GetInt32(0),
        idEgresado = lector.GetInt32(1),
        carnet = lector.GetString(2),
        nombre = lector.GetString(3),
        correo = lector.GetString(4),
        cum = lector.IsDBNull(5) ? (decimal?)null : lector.GetDecimal(5),
        uvRequeridas = lector.IsDBNull(6) ? (short?)null : lector.GetInt16(6),
        fechaRegistro = lector.GetFieldValue<DateOnly>(7),
        clasificacion = lector.GetString(8)
    };

    [HttpGet]
    public async Task<IActionResult> ObtenerExpedientes()
    {
        var expedientes = new List<object>();
        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        await using var comando = new NpgsqlCommand(Consulta + " ORDER BY nombre, id_expediente", conexion);
        await using var lector = await comando.ExecuteReaderAsync();
        while (await lector.ReadAsync())
            expedientes.Add(LeerExpediente(lector));
        return Ok(expedientes);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> ObtenerExpediente(int id)
    {
        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        object expediente;
        string carnet;
        await using (var comando = new NpgsqlCommand(Consulta + " WHERE id_expediente = @id", conexion))
        {
            comando.Parameters.AddWithValue("id", id);
            await using var lector = await comando.ExecuteReaderAsync();
            if (!await lector.ReadAsync())
                return NotFound(new { mensaje = "Expediente no encontrado" });
            expediente = LeerExpediente(lector);
            carnet = lector.GetString(2);
        }

        var materias = new List<MateriaCursada>();
        const string sql = @"SELECT id_cursada, id_expediente, codigo, nombre, ciclo, nota, uv
            FROM materia_cursada WHERE id_expediente = @id ORDER BY ciclo, codigo";
        await using var comandoMaterias = new NpgsqlCommand(sql, conexion);
        comandoMaterias.Parameters.AddWithValue("id", id);
        await using var lectorMaterias = await comandoMaterias.ExecuteReaderAsync();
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
        await lectorMaterias.DisposeAsync();
        RecordAcademico? resumen = null;
        string? advertencia = null;
        await using (var cmd = new NpgsqlCommand("SELECT archivo_record FROM expediente WHERE id_expediente = @id", conexion))
        {
            cmd.Parameters.AddWithValue("id", id);
            if (await cmd.ExecuteScalarAsync() is string referencia)
            {
                var nombre = Path.GetFileName(referencia.Replace('\\', '/'));
                var ruta = Path.Combine(_env.ContentRootPath, "Uploads", "records", nombre);
                if (!System.IO.File.Exists(ruta)) ruta = Path.Combine(_env.ContentRootPath, "Archivos", "Records", nombre);
                try
                {
                    if (!nombre.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase) || !System.IO.File.Exists(ruta))
                        throw new InvalidDataException("PDF no disponible.");
                    using var archivo = System.IO.File.OpenRead(ruta);
                    var texto = AnalizadorRecord.ExtraerTexto(archivo);
                    if (AnalizadorRecord.ExtraerCarnet(texto) != carnet)
                        throw new InvalidDataException("El carnet del PDF no coincide con el expediente.");
                    resumen = AnalizadorRecord.Analizar(texto);
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"Expediente {id}: {ex.Message}");
                    advertencia = "No se pudo verificar el historial del PDF. Revisa el documento original y el carnet.";
                }
            }
        }
        return Ok(new { expediente, materias = resumen?.Materias ?? materias, resumen, advertencia });
    }

    // PostgreSQL calcula las UV mediante el trigger trg_actualizar_uv.
    [HttpPut("{id:int}/evaluar")]
    public async Task<IActionResult> EvaluarExpediente(int id, EvaluacionPera datos)
    {
        decimal cum = datos.Cum;
        if (cum < 0 || cum > 10 || decimal.Round(cum, 2) != cum)
            return BadRequest(new { mensaje = "El CUM debe estar entre 0 y 10 y tener como máximo dos decimales" });

        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        const string sql = @"UPDATE expediente SET cum = @cum
            WHERE id_expediente = @id
            RETURNING cum, uv_requeridas, fn_evaluar_cum(cum)";
        await using var comando = new NpgsqlCommand(sql, conexion);
        comando.Parameters.AddWithValue("cum", cum);
        comando.Parameters.AddWithValue("id", id);
        await using var lector = await comando.ExecuteReaderAsync();
        if (!await lector.ReadAsync())
            return NotFound(new { mensaje = "Expediente no encontrado" });
        return Ok(new
        {
            mensaje = "Expediente evaluado correctamente",
            idExpediente = id,
            cum = lector.GetDecimal(0),
            uvRequeridas = lector.IsDBNull(1) ? (short?)null : lector.GetInt16(1),
            clasificacion = lector.GetString(2)
        });
    }

    [HttpGet("candidatos")]
    public async Task<IActionResult> ObtenerCandidatos(int? uv)
    {
        if (uv.HasValue && uv != 8 && uv != 12 && uv != 16)
            return BadRequest(new { mensaje = "Las UV deben ser 8, 12 o 16" });
        var candidatos = new List<object>();
        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        string sql = @"SELECT v.id_expediente, v.id_egresado, v.carnet, v.nombre,
            v.correo, v.cum, v.uv_requeridas, v.fecha_registro, v.clasificacion
            FROM vw_expedientes_egresados v
            INNER JOIN egresado e ON e.id_egresado = v.id_egresado
            INNER JOIN usuario u ON u.id_usuario = e.id_usuario
            WHERE v.cum BETWEEN 6.00 AND 6.99 AND v.clasificacion = 'CANDIDATO'
            AND u.activo = TRUE AND u.rol = 'ESTUDIANTE'";
        if (uv.HasValue) sql += " AND v.uv_requeridas = @uv";
        sql += " ORDER BY v.cum, v.nombre";
        await using var comando = new NpgsqlCommand(sql, conexion);
        if (uv.HasValue) comando.Parameters.AddWithValue("uv", (short)uv.Value);
        await using var lector = await comando.ExecuteReaderAsync();
        while (await lector.ReadAsync()) candidatos.Add(LeerExpediente(lector));
        return Ok(candidatos);
    }

    [HttpGet("{id:int}/record")]
    public Task<IActionResult> ObtenerRecord(int id) => ServirRecord(id, false);

    [HttpGet("{id:int}/record/descargar")]
    public Task<IActionResult> DescargarRecord(int id) => ServirRecord(id, true);

    private async Task<IActionResult> ServirRecord(int id, bool descargar)
    {
        await using var conexion = _conexion.ObtenerConexion();
        await conexion.OpenAsync();
        await using var comando = new NpgsqlCommand(
            "SELECT archivo_record FROM expediente WHERE id_expediente = @id", conexion);
        comando.Parameters.AddWithValue("id", id);
        var resultado = await comando.ExecuteScalarAsync();
        if (resultado is not string referencia || string.IsNullOrWhiteSpace(referencia))
            return NotFound(new { mensaje = "Récord académico no encontrado" });

        // Solo se utiliza el nombre del archivo, nunca una ruta externa recibida de la BD.
        string nombre = Path.GetFileName(referencia.Replace('\\', '/'));
        if (string.IsNullOrWhiteSpace(nombre) || !nombre.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            return NotFound(new { mensaje = "Referencia de PDF inválida" });
        string ruta = Path.Combine(_env.ContentRootPath, "Uploads", "records", nombre);
        // Compatibilidad con documentos guardados antes de unificar las carpetas.
        if (!System.IO.File.Exists(ruta))
            ruta = Path.Combine(_env.ContentRootPath, "Archivos", "Records", nombre);
        if (!System.IO.File.Exists(ruta))
            return NotFound(new { mensaje = "El archivo PDF no existe" });
        if (descargar) return PhysicalFile(ruta, "application/pdf", nombre);
        return PhysicalFile(ruta, "application/pdf");
    }
}
