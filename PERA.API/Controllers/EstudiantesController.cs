using Microsoft.AspNetCore.Mvc;
using PERA.API.Data;
using PERA.API.Models;

namespace PERA.API.Controllers;

// Módulo del estudiante (CU-E03 a CU-E08)
// Mientras no exista JWT, el id del estudiante llega en la ruta.
// Con autenticación, se reemplaza por el id que viene en el token.
[ApiController]
[Route("api/estudiantes/{idEstudiante:int}")]
public class EstudiantesController : ControllerBase
{
    private readonly PeraStore _s;

    public EstudiantesController(PeraStore store) => _s = store;

    private Estudiante? Buscar(int id) => _s.Estudiantes.FirstOrDefault(e => e.Id == id);

    private IActionResult NoExiste() => NotFound(new { mensaje = "El estudiante no existe." });

    // GET api/estudiantes/1/perfil
    [HttpGet("perfil")]
    public IActionResult Perfil(int idEstudiante)
    {
        var e = Buscar(idEstudiante);
        if (e is null) return NoExiste();

        return Ok(new { nombre = e.Nombre, carnet = e.Carnet, correo = e.Correo ?? "", telefono = e.Telefono, cum = e.Cum });
    }

    // GET api/estudiantes/1/incorporacion
    [HttpGet("incorporacion")]
    public IActionResult Incorporacion(int idEstudiante)
    {
        if (Buscar(idEstudiante) is null) return NoExiste();

        var inc = _s.Incorporaciones.FirstOrDefault(i => i.Id == idEstudiante);

        return Ok(new
        {
            ciclo = inc?.Ciclo ?? "",
            estado = inc?.Estado ?? "PENDIENTE",
            fechaConfirmacion = inc?.FechaConfirmacion
        });
    }

    // GET api/estudiantes/1/tutor   (404 = asignación pendiente)
    [HttpGet("tutor")]
    public IActionResult Tutor(int idEstudiante)
    {
        if (Buscar(idEstudiante) is null) return NoExiste();

        var grupo = _s.GrupoDeEstudiante(idEstudiante);
        var docente = grupo is null ? null : _s.Docente(grupo.IdDocente);

        if (grupo is null || docente is null)
            return NotFound(new { mensaje = "Aún no tienes un tutor asignado." });

        return Ok(new { nombre = docente.Nombre, correo = docente.Correo, numeroGrupo = grupo.Numero });
    }

    // ---------- Avisos (CU-E08) ----------

    // GET api/estudiantes/1/avisos
    [HttpGet("avisos")]
    public IActionResult Avisos(int idEstudiante)
    {
        if (Buscar(idEstudiante) is null) return NoExiste();

        var avisos = _s.Avisos
            .Where(a => a.Estado == "PUBLICADO" && a.Destinatarios.Contains(idEstudiante))
            .OrderByDescending(a => a.FechaEmision)
            .Select(a => new
            {
                id = a.Id,
                titulo = a.Titulo,
                contenido = a.Contenido,
                tipo = a.Tipo,
                fechaEmision = a.FechaEmision,
                remitente = a.Remitente,
                leido = _s.AvisosLeidos.Any(l => l.IdAviso == a.Id && l.IdEstudiante == idEstudiante)
            });

        return Ok(avisos);
    }

    // POST api/estudiantes/1/avisos/2/leido
    [HttpPost("avisos/{idAviso:int}/leido")]
    public IActionResult MarcarLeido(int idEstudiante, int idAviso)
    {
        var aviso = _s.Avisos.FirstOrDefault(a => a.Id == idAviso && a.Estado == "PUBLICADO");

        if (aviso is null || !aviso.Destinatarios.Contains(idEstudiante))
            return NotFound(new { mensaje = "El aviso no existe." });

        if (!_s.AvisosLeidos.Any(l => l.IdAviso == idAviso && l.IdEstudiante == idEstudiante))
            _s.AvisosLeidos.Add(new AvisoLeido { IdAviso = idAviso, IdEstudiante = idEstudiante });

        return NoContent();
    }

    // ---------- Consultas con el tutor (CU-E04, CU-E06) ----------

    // GET api/estudiantes/1/disponibilidades  (horarios del tutor de hoy en adelante)
    [HttpGet("disponibilidades")]
    public IActionResult Disponibilidades(int idEstudiante)
    {
        if (Buscar(idEstudiante) is null) return NoExiste();

        var grupo = _s.GrupoDeEstudiante(idEstudiante);
        if (grupo is null) return Ok(Array.Empty<Disponibilidad>());

        var hoy = PeraStore.Hoy();

        return Ok(_s.Disponibilidades
            .Where(d => d.IdDocente == grupo.IdDocente && string.CompareOrdinal(d.Fecha, hoy) >= 0)
            .OrderBy(d => d.Fecha).ThenBy(d => d.HoraInicio)
            .Select(d => new { id = d.Id, fecha = d.Fecha, horaInicio = d.HoraInicio, horaFin = d.HoraFin, reservada = d.Reservada }));
    }

    // GET api/estudiantes/1/consultas
    [HttpGet("consultas")]
    public IActionResult Consultas(int idEstudiante)
    {
        if (Buscar(idEstudiante) is null) return NoExiste();

        return Ok(_s.Consultas
            .Where(c => c.IdEstudiante == idEstudiante)
            .Select(c => Proyectar(c))
            .OrderByDescending(c => c.Fecha));
    }

    // POST api/estudiantes/1/consultas
    [HttpPost("consultas")]
    public IActionResult Agendar(int idEstudiante, AgendarConsultaRequest solicitud)
    {
        if (Buscar(idEstudiante) is null) return NoExiste();

        var motivo = solicitud.Motivo.Trim();
        if (motivo.Length == 0 || motivo.Length > 500)
            return BadRequest(new { mensaje = "Indica el motivo de la consulta (máximo 500 caracteres)." });

        var grupo = _s.GrupoDeEstudiante(idEstudiante);
        if (grupo is null)
            return Conflict(new { mensaje = "Aún no tienes un tutor asignado." });

        var horario = _s.Disponibilidades.FirstOrDefault(d => d.Id == solicitud.IdDisponibilidad && d.IdDocente == grupo.IdDocente);
        if (horario is null)
            return NotFound(new { mensaje = "El horario no existe." });

        // Flujo alterno: el horario ya fue tomado
        if (horario.Reservada)
            return Conflict(new { mensaje = "El horario ya no está disponible." });

        if (string.CompareOrdinal(horario.Fecha, PeraStore.Hoy()) < 0)
            return BadRequest(new { mensaje = "No se puede agendar un horario pasado." });

        horario.Reservada = true;

        var consulta = new Consulta
        {
            Id = PeraStore.Siguiente(_s.Consultas, c => c.Id),
            IdDisponibilidad = horario.Id,
            IdEstudiante = idEstudiante,
            Motivo = motivo,
            Estado = "AGENDADA",
            FechaReserva = PeraStore.Hoy()
        };
        _s.Consultas.Add(consulta);

        return StatusCode(201, Proyectar(consulta));
    }

    // PATCH api/estudiantes/1/consultas/2/cancelar  (RI-12: solo AGENDADA)
    [HttpPatch("consultas/{idConsulta:int}/cancelar")]
    public IActionResult Cancelar(int idEstudiante, int idConsulta)
    {
        var consulta = _s.Consultas.FirstOrDefault(c => c.Id == idConsulta && c.IdEstudiante == idEstudiante);
        if (consulta is null)
            return NotFound(new { mensaje = "La consulta no existe." });

        if (consulta.Estado != "AGENDADA")
            return Conflict(new { mensaje = "Solo se pueden cancelar consultas agendadas." });

        consulta.Estado = "CANCELADA";

        var horario = _s.Disponibilidades.FirstOrDefault(d => d.Id == consulta.IdDisponibilidad);
        if (horario is not null) horario.Reservada = false;

        return Ok(Proyectar(consulta));
    }

    // ---------- Seguimiento académico ----------

    // GET api/estudiantes/1/computos
    [HttpGet("computos")]
    public IActionResult Computos(int idEstudiante)
        => Buscar(idEstudiante) is null ? NoExiste() : Ok(_s.Computos.OrderBy(c => c.Numero));

    // GET api/estudiantes/1/asistencia  (clases con registro de asistencia)
    [HttpGet("asistencia")]
    public IActionResult Asistencia(int idEstudiante)
    {
        if (Buscar(idEstudiante) is null) return NoExiste();

        var grupo = _s.GrupoDeEstudiante(idEstudiante);
        if (grupo is null) return Ok(Array.Empty<object>());

        var resultado = _s.Clases
            .Where(c => c.IdGrupo == grupo.Id)
            .Join(_s.Asistencias.Where(a => a.IdEstudiante == idEstudiante),
                  c => c.Id, a => a.IdClase,
                  (c, a) => new
                  {
                      id = c.Id,
                      idComputo = c.IdComputo,
                      fecha = c.Fecha,
                      horaInicio = c.HoraInicio,
                      horaFin = c.HoraFin,
                      asistio = a.Asistio
                  })
            .OrderBy(c => c.fecha);

        return Ok(resultado);
    }

    // GET api/estudiantes/1/bitacoras
    [HttpGet("bitacoras")]
    public IActionResult Bitacoras(int idEstudiante)
        => Buscar(idEstudiante) is null
            ? NoExiste()
            : Ok(_s.Bitacoras.Where(b => b.IdEstudiante == idEstudiante).OrderBy(b => b.IdComputo)
                .Select(b => new { idComputo = b.IdComputo, temas = b.Temas, avances = b.Avances, observaciones = b.Observaciones, calificacion = b.Calificacion }));

    // GET api/estudiantes/1/temarios  (publicados del ciclo del estudiante)
    [HttpGet("temarios")]
    public IActionResult Temarios(int idEstudiante)
    {
        if (Buscar(idEstudiante) is null) return NoExiste();

        var ciclo = _s.Incorporaciones.FirstOrDefault(i => i.Id == idEstudiante)?.Ciclo;

        return Ok(_s.Temarios
            .Where(t => t.Estado == "PUBLICADO" && t.Ciclo == ciclo)
            .OrderByDescending(t => t.FechaPublicacion)
            .Select(t => new { id = t.Id, titulo = t.Titulo, fechaPublicacion = t.FechaPublicacion, urlArchivo = t.UrlArchivo }));
    }

    // Une la consulta con los datos de su horario
    private ConsultaEstudianteDto Proyectar(Consulta c)
    {
        var d = _s.Disponibilidades.First(x => x.Id == c.IdDisponibilidad);

        return new ConsultaEstudianteDto
        {
            Id = c.Id,
            IdDisponibilidad = c.IdDisponibilidad,
            Motivo = c.Motivo,
            Estado = c.Estado,
            FechaReserva = c.FechaReserva,
            Fecha = d.Fecha,
            HoraInicio = d.HoraInicio,
            HoraFin = d.HoraFin
        };
    }
}
