using Microsoft.AspNetCore.Mvc;
using PERA.API.Data;
using PERA.API.Models;

namespace PERA.API.Controllers;

// Módulo del docente tutor (grupo, asistencia, bitácora y consultas)
// Mientras no exista JWT, el id del docente llega en la ruta.
[ApiController]
[Route("api/docentes/{idDocente:int}")]
public class DocentesController : ControllerBase
{
    private readonly PeraStore _s;

    public DocentesController(PeraStore store) => _s = store;

    private IActionResult NoExiste() => NotFound(new { mensaje = "El docente no existe." });

    // GET api/docentes/1/perfil
    [HttpGet("perfil")]
    public IActionResult Perfil(int idDocente)
    {
        var docente = _s.Docente(idDocente);
        if (docente is null) return NoExiste();

        var grupo = _s.GrupoDeDocente(idDocente);
        var usuario = _s.Usuarios.FirstOrDefault(u => u.Rol == "DOCENTE" && u.IdReferencia == idDocente);

        return Ok(new
        {
            nombre = docente.Nombre,
            correo = docente.Correo,
            telefono = usuario?.Telefono,
            numeroGrupo = grupo?.Numero ?? 0,
            ciclo = grupo?.Ciclo ?? ""
        });
    }

    // GET api/docentes/1/estudiantes
    [HttpGet("estudiantes")]
    public IActionResult Estudiantes(int idDocente)
    {
        if (_s.Docente(idDocente) is null) return NoExiste();

        var grupo = _s.GrupoDeDocente(idDocente);
        if (grupo is null) return Ok(Array.Empty<object>());

        return Ok(_s.Integrantes(grupo.Id)
            .OrderBy(i => i.Estudiante.Nombre)
            .Select(i => new
            {
                id = i.Id,
                nombre = i.Estudiante.Nombre,
                carnet = i.Estudiante.Carnet,
                correo = i.Estudiante.Correo ?? "",
                telefono = i.Estudiante.Telefono,
                cum = i.Estudiante.Cum,
                uv = i.UvRequeridas
            }));
    }

    // GET api/docentes/1/computos
    [HttpGet("computos")]
    public IActionResult Computos(int idDocente)
        => _s.Docente(idDocente) is null ? NoExiste() : Ok(_s.Computos.OrderBy(c => c.Numero));

    // GET api/docentes/1/temarios  (publicados del ciclo del grupo)
    [HttpGet("temarios")]
    public IActionResult Temarios(int idDocente)
    {
        if (_s.Docente(idDocente) is null) return NoExiste();

        var ciclo = _s.GrupoDeDocente(idDocente)?.Ciclo;

        return Ok(_s.Temarios
            .Where(t => t.Estado == "PUBLICADO" && t.Ciclo == ciclo)
            .OrderByDescending(t => t.FechaPublicacion)
            .Select(t => new { id = t.Id, titulo = t.Titulo, fechaPublicacion = t.FechaPublicacion, urlArchivo = t.UrlArchivo }));
    }

    // ---------- Clases y asistencia ----------

    // GET api/docentes/1/clases
    [HttpGet("clases")]
    public IActionResult Clases(int idDocente)
    {
        if (_s.Docente(idDocente) is null) return NoExiste();

        var grupo = _s.GrupoDeDocente(idDocente);
        if (grupo is null) return Ok(Array.Empty<Clase>());

        return Ok(_s.Clases.Where(c => c.IdGrupo == grupo.Id).OrderBy(c => c.Fecha).ThenBy(c => c.HoraInicio));
    }

    // POST api/docentes/1/clases
    [HttpPost("clases")]
    public IActionResult CrearClase(int idDocente, ClaseRequest solicitud)
    {
        if (_s.Docente(idDocente) is null) return NoExiste();

        var grupo = _s.GrupoDeDocente(idDocente);
        if (grupo is null)
            return Conflict(new { mensaje = "No tienes un grupo asignado." });

        if (!_s.Computos.Any(c => c.Id == solicitud.IdComputo))
            return BadRequest(new { mensaje = "El cómputo no existe." });

        var error = ValidarHorario(solicitud.Fecha, solicitud.HoraInicio, solicitud.HoraFin);
        if (error is not null) return BadRequest(new { mensaje = error });

        // Una clase no puede cruzarse con otra del mismo día
        var hayCruce = _s.Clases.Any(c =>
            c.IdGrupo == grupo.Id && c.Fecha == solicitud.Fecha &&
            PeraStore.SeCruzan(c.HoraInicio, c.HoraFin, solicitud.HoraInicio, solicitud.HoraFin));

        if (hayCruce)
            return Conflict(new { mensaje = "La clase se cruza con otra del mismo día." });

        var clase = new Clase
        {
            Id = PeraStore.Siguiente(_s.Clases, c => c.Id),
            IdGrupo = grupo.Id,
            IdComputo = solicitud.IdComputo,
            Fecha = solicitud.Fecha,
            HoraInicio = solicitud.HoraInicio,
            HoraFin = solicitud.HoraFin
        };
        _s.Clases.Add(clase);

        return StatusCode(201, clase);
    }

    // GET api/docentes/1/asistencias  (todos los registros de las clases del grupo)
    [HttpGet("asistencias")]
    public IActionResult Asistencias(int idDocente)
    {
        if (_s.Docente(idDocente) is null) return NoExiste();

        var grupo = _s.GrupoDeDocente(idDocente);
        if (grupo is null) return Ok(Array.Empty<RegistroAsistencia>());

        var ids = _s.Clases.Where(c => c.IdGrupo == grupo.Id).Select(c => c.Id).ToList();
        return Ok(_s.Asistencias.Where(a => ids.Contains(a.IdClase)));
    }

    // PUT api/docentes/1/clases/5/asistencia  (reemplaza la asistencia anterior)
    [HttpPut("clases/{idClase:int}/asistencia")]
    public IActionResult GuardarAsistencia(int idDocente, int idClase, AsistenciaRequest solicitud)
    {
        if (_s.Docente(idDocente) is null) return NoExiste();

        var grupo = _s.GrupoDeDocente(idDocente);
        var clase = _s.Clases.FirstOrDefault(c => c.Id == idClase && grupo != null && c.IdGrupo == grupo.Id);
        if (grupo is null || clase is null)
            return NotFound(new { mensaje = "La clase no existe." });

        var integrantes = _s.Integrantes(grupo.Id).Select(i => i.Id).ToList();

        // Una fila por estudiante del grupo; si no viene en la solicitud, se registra como ausente
        var nuevos = integrantes.Select(idEstudiante => new RegistroAsistencia
        {
            IdClase = idClase,
            IdEstudiante = idEstudiante,
            Asistio = solicitud.Presentes.Any(p => p.IdEstudiante == idEstudiante && p.Asistio)
        }).ToList();

        _s.Asistencias.RemoveAll(a => a.IdClase == idClase);
        _s.Asistencias.AddRange(nuevos);

        return Ok(nuevos);
    }

    // ---------- Bitácora ----------

    // GET api/docentes/1/bitacoras
    [HttpGet("bitacoras")]
    public IActionResult Bitacoras(int idDocente)
    {
        if (_s.Docente(idDocente) is null) return NoExiste();

        var grupo = _s.GrupoDeDocente(idDocente);
        if (grupo is null) return Ok(Array.Empty<Bitacora>());

        var estudiantes = _s.Integrantes(grupo.Id).Select(i => i.Id).ToList();
        return Ok(_s.Bitacoras.Where(b => estudiantes.Contains(b.IdEstudiante)));
    }

    // PUT api/docentes/1/bitacoras  (crea o actualiza)
    [HttpPut("bitacoras")]
    public IActionResult GuardarBitacora(int idDocente, BitacoraRequest solicitud)
    {
        if (_s.Docente(idDocente) is null) return NoExiste();

        var grupo = _s.GrupoDeDocente(idDocente);
        if (grupo is null || !_s.Integrantes(grupo.Id).Any(i => i.Id == solicitud.IdEstudiante))
            return NotFound(new { mensaje = "El estudiante no pertenece a tu grupo." });

        if (!_s.Computos.Any(c => c.Id == solicitud.IdComputo))
            return BadRequest(new { mensaje = "El cómputo no existe." });

        if (string.IsNullOrWhiteSpace(solicitud.Temas) || string.IsNullOrWhiteSpace(solicitud.Avances))
            return BadRequest(new { mensaje = "Los temas y los avances son obligatorios." });

        if (solicitud.Calificacion is < 0m or > 10m)
            return BadRequest(new { mensaje = "La calificación debe estar entre 0 y 10." });

        var bitacora = _s.Bitacoras.FirstOrDefault(b =>
            b.IdComputo == solicitud.IdComputo && b.IdEstudiante == solicitud.IdEstudiante);

        if (bitacora is null)
        {
            bitacora = new Bitacora { IdComputo = solicitud.IdComputo, IdEstudiante = solicitud.IdEstudiante };
            _s.Bitacoras.Add(bitacora);
        }

        bitacora.Temas = solicitud.Temas.Trim();
        bitacora.Avances = solicitud.Avances.Trim();
        bitacora.Observaciones = string.IsNullOrWhiteSpace(solicitud.Observaciones) ? null : solicitud.Observaciones.Trim();
        bitacora.Calificacion = solicitud.Calificacion;

        return Ok(bitacora);
    }

    // ---------- Disponibilidades y consultas ----------

    // GET api/docentes/1/disponibilidades
    [HttpGet("disponibilidades")]
    public IActionResult Disponibilidades(int idDocente)
        => _s.Docente(idDocente) is null
            ? NoExiste()
            : Ok(_s.Disponibilidades.Where(d => d.IdDocente == idDocente)
                .OrderBy(d => d.Fecha).ThenBy(d => d.HoraInicio)
                .Select(d => new { id = d.Id, fecha = d.Fecha, horaInicio = d.HoraInicio, horaFin = d.HoraFin, reservada = d.Reservada }));

    // POST api/docentes/1/disponibilidades
    [HttpPost("disponibilidades")]
    public IActionResult AgregarDisponibilidad(int idDocente, DisponibilidadRequest solicitud)
    {
        if (_s.Docente(idDocente) is null) return NoExiste();

        var error = ValidarHorario(solicitud.Fecha, solicitud.HoraInicio, solicitud.HoraFin);
        if (error is not null) return BadRequest(new { mensaje = error });

        if (HayCruce(idDocente, null, solicitud))
            return Conflict(new { mensaje = "El horario se cruza con otro ya publicado." });

        var horario = new Disponibilidad
        {
            Id = PeraStore.Siguiente(_s.Disponibilidades, d => d.Id),
            IdDocente = idDocente,
            Fecha = solicitud.Fecha,
            HoraInicio = solicitud.HoraInicio,
            HoraFin = solicitud.HoraFin
        };
        _s.Disponibilidades.Add(horario);

        return StatusCode(201, new { id = horario.Id, fecha = horario.Fecha, horaInicio = horario.HoraInicio, horaFin = horario.HoraFin, reservada = horario.Reservada });
    }

    // PUT api/docentes/1/disponibilidades/3  (RF-18: solo horarios libres)
    [HttpPut("disponibilidades/{id:int}")]
    public IActionResult ModificarDisponibilidad(int idDocente, int id, DisponibilidadRequest solicitud)
    {
        var horario = _s.Disponibilidades.FirstOrDefault(d => d.Id == id && d.IdDocente == idDocente);
        if (horario is null) return NotFound(new { mensaje = "El horario no existe." });

        if (horario.Reservada)
            return Conflict(new { mensaje = "No se puede modificar un horario reservado." });

        var error = ValidarHorario(solicitud.Fecha, solicitud.HoraInicio, solicitud.HoraFin);
        if (error is not null) return BadRequest(new { mensaje = error });

        // El cruce se revisa contra los demás horarios, no contra sí mismo
        if (HayCruce(idDocente, id, solicitud))
            return Conflict(new { mensaje = "El horario se cruza con otro ya publicado." });

        horario.Fecha = solicitud.Fecha;
        horario.HoraInicio = solicitud.HoraInicio;
        horario.HoraFin = solicitud.HoraFin;

        return Ok(new { id = horario.Id, fecha = horario.Fecha, horaInicio = horario.HoraInicio, horaFin = horario.HoraFin, reservada = horario.Reservada });
    }

    // DELETE api/docentes/1/disponibilidades/3  (solo si nadie lo reservó)
    [HttpDelete("disponibilidades/{id:int}")]
    public IActionResult EliminarDisponibilidad(int idDocente, int id)
    {
        var horario = _s.Disponibilidades.FirstOrDefault(d => d.Id == id && d.IdDocente == idDocente);
        if (horario is null) return NotFound(new { mensaje = "El horario no existe." });

        if (horario.Reservada)
            return Conflict(new { mensaje = "No se puede retirar un horario reservado." });

        _s.Disponibilidades.Remove(horario);
        return NoContent();
    }

    // GET api/docentes/1/consultas
    [HttpGet("consultas")]
    public IActionResult Consultas(int idDocente)
    {
        if (_s.Docente(idDocente) is null) return NoExiste();

        var consultas = _s.Consultas
            .Join(_s.Disponibilidades.Where(d => d.IdDocente == idDocente),
                  c => c.IdDisponibilidad, d => d.Id,
                  (c, d) => new ConsultaDocenteDto
                  {
                      Id = c.Id,
                      IdDisponibilidad = c.IdDisponibilidad,
                      IdEstudiante = c.IdEstudiante,
                      NombreEstudiante = _s.Estudiantes.FirstOrDefault(e => e.Id == c.IdEstudiante)?.Nombre ?? "",
                      Motivo = c.Motivo,
                      Estado = c.Estado,
                      Fecha = d.Fecha,
                      HoraInicio = d.HoraInicio,
                      HoraFin = d.HoraFin
                  })
            .OrderByDescending(c => c.Fecha).ThenByDescending(c => c.HoraInicio);

        return Ok(consultas);
    }

    // PATCH api/docentes/1/consultas/2/realizada
    [HttpPatch("consultas/{idConsulta:int}/realizada")]
    public IActionResult MarcarRealizada(int idDocente, int idConsulta)
    {
        var consulta = BuscarConsulta(idDocente, idConsulta);
        if (consulta is null) return NotFound(new { mensaje = "La consulta no existe." });

        if (consulta.Estado != "AGENDADA")
            return Conflict(new { mensaje = "Solo se pueden marcar consultas agendadas." });

        consulta.Estado = "REALIZADA";
        return Ok(consulta);
    }

    // PATCH api/docentes/1/consultas/2/cancelar  (RI-12: libera el horario)
    [HttpPatch("consultas/{idConsulta:int}/cancelar")]
    public IActionResult CancelarConsulta(int idDocente, int idConsulta)
    {
        var consulta = BuscarConsulta(idDocente, idConsulta);
        if (consulta is null) return NotFound(new { mensaje = "La consulta no existe." });

        if (consulta.Estado != "AGENDADA")
            return Conflict(new { mensaje = "Solo se pueden cancelar consultas agendadas." });

        consulta.Estado = "CANCELADA";

        var horario = _s.Disponibilidades.FirstOrDefault(d => d.Id == consulta.IdDisponibilidad);
        if (horario is not null) horario.Reservada = false;

        // Se avisa al estudiante
        _s.Avisos.Add(new Aviso
        {
            Id = PeraStore.Siguiente(_s.Avisos, a => a.Id),
            Titulo = "Consulta cancelada por tu tutor",
            Contenido = "Tu tutor canceló la consulta agendada. Puedes reservar otro horario disponible.",
            Tipo = "DIRIGIDO",
            Estado = "PUBLICADO",
            TipoDestinatario = "ESTUDIANTE",
            IdDestinatario = consulta.IdEstudiante,
            Destinatarios = new List<int> { consulta.IdEstudiante },
            Remitente = _s.Docente(idDocente)?.Nombre ?? "Docente tutor",
            FechaCreacion = DateTime.Now,
            FechaEmision = DateTime.Now
        });

        return Ok(consulta);
    }

    // ---------- Utilidades ----------

    private Consulta? BuscarConsulta(int idDocente, int idConsulta)
        => _s.Consultas.FirstOrDefault(c =>
            c.Id == idConsulta &&
            _s.Disponibilidades.Any(d => d.Id == c.IdDisponibilidad && d.IdDocente == idDocente));

    private bool HayCruce(int idDocente, int? idIgnorar, DisponibilidadRequest s)
        => _s.Disponibilidades.Any(d =>
            d.IdDocente == idDocente && d.Id != idIgnorar && d.Fecha == s.Fecha &&
            PeraStore.SeCruzan(d.HoraInicio, d.HoraFin, s.HoraInicio, s.HoraFin));

    private static string? ValidarHorario(string fecha, string horaInicio, string horaFin)
    {
        if (!PeraStore.FechaValida(fecha)) return "La fecha debe tener el formato AAAA-MM-DD.";
        if (!PeraStore.HoraValida(horaInicio) || !PeraStore.HoraValida(horaFin)) return "La hora debe tener el formato HH:mm.";
        if (string.CompareOrdinal(horaInicio, horaFin) >= 0) return "La hora de inicio debe ser menor que la de fin.";
        return null;
    }
}
