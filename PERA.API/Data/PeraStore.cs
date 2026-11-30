using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using PERA.API.Models;
using PERA.API.Services;

namespace PERA.API.Data;

// Almacén de datos EN MEMORIA con datos de prueba.
//
// Sirve para que todos los controladores funcionen ya, sin base de datos.
// El integrante 3 (conexión API-PostgreSQL) puede reemplazar cada lista por un
// DbSet de EF Core: los nombres de las listas coinciden con los de las tablas.
// Las reglas del negocio (RI-03, candidatos, grupos) viven aquí y son estáticas
// o de instancia, para que los controladores no las repitan.
public class PeraStore
{
    public const string ContrasenaDemo = "Pera2026!";

    public static readonly Regex CicloRegex = new(@"^(I|II)-\d{4}$");

    public List<Estudiante> Estudiantes { get; } = new();
    public List<Incorporacion> Incorporaciones { get; } = new();
    public List<DocenteTutor> Docentes { get; } = new();
    public List<Grupo> Grupos { get; } = new();
    public List<Aviso> Avisos { get; } = new();
    public List<AvisoLeido> AvisosLeidos { get; } = new();
    public List<Temario> Temarios { get; } = new();
    public List<Usuario> Usuarios { get; } = new();
    public List<Computo> Computos { get; } = new();
    public List<Clase> Clases { get; } = new();
    public List<RegistroAsistencia> Asistencias { get; } = new();
    public List<Bitacora> Bitacoras { get; } = new();
    public List<Disponibilidad> Disponibilidades { get; } = new();
    public List<Consulta> Consultas { get; } = new();

    public PeraStore()
    {
        Cargar();
    }

    // ---------- Utilidades ----------

    public static int Siguiente<T>(IEnumerable<T> lista, Func<T, int> id)
        => lista.Any() ? lista.Max(id) + 1 : 1;

    public static string Fecha(int dias)
        => DateTime.Today.AddDays(dias).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    public static string Hoy() => Fecha(0);

    // Para ordenar ciclos: I-2026 < II-2026 < I-2027
    public static int OrdenCiclo(string ciclo)
    {
        var partes = ciclo.Split('-');
        if (partes.Length != 2 || !int.TryParse(partes[1], out var anio)) return 0;
        return anio * 10 + (partes[0] == "II" ? 2 : 1);
    }

    public static string Normalizar(string texto)
    {
        var descompuesto = texto.ToLowerInvariant().Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        foreach (var c in descompuesto)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                sb.Append(c);
        }
        return sb.ToString().Trim();
    }

    // Dos rangos HH:mm se cruzan
    public static bool SeCruzan(string inicioA, string finA, string inicioB, string finB)
        => string.CompareOrdinal(inicioA, finB) < 0 && string.CompareOrdinal(inicioB, finA) < 0;

    public static bool FechaValida(string fecha)
        => DateTime.TryParseExact(fecha, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

    public static bool HoraValida(string hora)
        => DateTime.TryParseExact(hora, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

    // ---------- Reglas de expedientes (RI-03) ----------

    // UV requeridas según el CUM (null = no aplica al PERA)
    public static int? CalcularUV(decimal? cum)
    {
        if (cum is null || cum < 6m || cum >= 7m) return null;
        if (cum < 6.34m) return 16;
        if (cum < 6.67m) return 12;
        return 8;
    }

    public static bool EsCandidato(Estudiante e)
        => CalcularUV(e.Cum) is not null && e.Avance == 100;

    public static string Clasificar(decimal cum, int avance = 100)
    {
        if (CalcularUV(cum) is not null && avance == 100) return "Candidato";
        if (cum >= 7m && cum <= 10m) return "No candidato";
        return "Requiere revisión";
    }

    // Crea una incorporación PENDIENTE por cada candidato que aún no la tenga
    public void SincronizarIncorporaciones()
    {
        foreach (var e in Estudiantes.Where(EsCandidato).ToList())
        {
            if (Incorporaciones.Any(i => i.Id == e.Id)) continue;

            var uv = CalcularUV(e.Cum);
            if (uv is null) continue;

            Incorporaciones.Add(new Incorporacion
            {
                Id = e.Id,
                Estudiante = e,
                UvRequeridas = uv.Value,
                Estado = "PENDIENTE"
            });
        }
    }

    // ---------- Reglas de grupos ----------

    public List<Incorporacion> Incorporados()
        => Incorporaciones.Where(i => i.Estado == "INCORPORADO").ToList();

    public List<Incorporacion> Integrantes(int idGrupo)
    {
        var grupo = Grupos.FirstOrDefault(g => g.Id == idGrupo);
        if (grupo is null) return new();
        return Incorporados().Where(i => grupo.Estudiantes.Contains(i.Id)).ToList();
    }

    // Incorporados que no están en ningún grupo de su ciclo
    public List<Incorporacion> SinGrupo()
        => Incorporados()
            .Where(i => !Grupos.Any(g => g.Ciclo == i.Ciclo && g.Estudiantes.Contains(i.Id)))
            .ToList();

    public List<Incorporacion> Disponibles(int idGrupo)
    {
        var grupo = Grupos.FirstOrDefault(g => g.Id == idGrupo);
        if (grupo is null) return new();
        return SinGrupo().Where(i => i.Ciclo == grupo.Ciclo).ToList();
    }

    public DocenteTutor? Docente(int id) => Docentes.FirstOrDefault(d => d.Id == id);

    public Grupo? GrupoDeEstudiante(int idEstudiante)
        => Grupos.Where(g => g.Estudiantes.Contains(idEstudiante))
                 .OrderByDescending(g => OrdenCiclo(g.Ciclo))
                 .FirstOrDefault();

    public Grupo? GrupoDeDocente(int idDocente)
        => Grupos.Where(g => g.IdDocente == idDocente)
                 .OrderByDescending(g => OrdenCiclo(g.Ciclo))
                 .FirstOrDefault();

    // Ids de estudiantes que reciben un aviso
    public List<int> Destinatarios(string tipo, int? id)
    {
        if (tipo == "TODOS")
            return Estudiantes.Select(e => e.Id).ToList();

        if (tipo == "GRUPO" && id is not null)
            return Integrantes(id.Value).Select(i => i.Id).ToList();

        if (tipo == "ESTUDIANTE" && id is not null)
            return Estudiantes.Any(e => e.Id == id) ? new List<int> { id.Value } : new();

        return new();
    }

    // ---------- Datos de prueba ----------

    private void Cargar()
    {
        // Expedientes: 1-5 son los estudiantes del grupo 2; 6 y 7 vienen del módulo del coordinador
        Estudiantes.Add(NuevoEstudiante(1, "LP20001", "María Fernanda López", 6.45m, "lp20001@ues.edu.sv", "7000-0000"));
        Estudiantes.Add(NuevoEstudiante(2, "RV20015", "Carlos Andrés Rivas", 6.10m, "rv20015@ues.edu.sv", "7111-2233"));
        Estudiantes.Add(NuevoEstudiante(3, "HR20023", "Ana Lucía Hernández", 6.80m, "hr20023@ues.edu.sv", null));
        Estudiantes.Add(NuevoEstudiante(4, "RM20008", "José Miguel Ramos", 6.25m, "rm20008@ues.edu.sv", "7222-3344"));
        Estudiantes.Add(NuevoEstudiante(5, "CC20031", "Daniela Sofía Cruz", 6.55m, "cc20031@ues.edu.sv", "7333-4455"));

        var luis = NuevoEstudiante(6, "PS14032", "Luis Antonio Pérez Sánchez", 6.67m, null, null);
        luis.Promedio = 6.5m; luis.Cursadas = 53; luis.Aprobadas = 48; luis.Reprobadas = 5; luis.Um = 1280.8m;
        luis.Archivo = "2014-2020_Reprobado_PERA.pdf";
        luis.Materias.AddRange(new[]
        {
            M("I-2014", "MTE115", "Métodos Experimentales", 1, 30.4m, 7.6m, "AP"),
            M("I-2014", "MAT115", "Matemática I", 1, 17.2m, 4.3m, "RP"),
            M("I-2014", "IAI115", "Introducción a la Informática", 1, 28.0m, 7.0m, "AP"),
            M("I-2014", "PSI115", "Psicología Social", 1, 24.0m, 6.0m, "AP"),
            M("II-2014", "PRN115", "Programación I", 1, 20.8m, 5.2m, "RP"),
            M("I-2015", "MAT115", "Matemática I", 2, 26.0m, 6.5m, "AP"),
            M("II-2015", "PRN115", "Programación I", 2, 24.0m, 6.0m, "AP")
        });
        Estudiantes.Add(luis);

        var garcia = NuevoEstudiante(7, "GH14025", "María Fernanda García Hernández", 7.85m, null, null);
        garcia.Estado = "Egresado"; garcia.Promedio = 7.7m; garcia.Cursadas = 50; garcia.Aprobadas = 48;
        garcia.Reprobadas = 2; garcia.Um = 1507.2m; garcia.Archivo = "2014-2019_Aprobado.pdf";
        garcia.Materias.AddRange(new[]
        {
            M("I-2014", "MTE115", "Métodos Experimentales", 1, 28.0m, 7.0m, "AP"),
            M("I-2014", "MAT115", "Matemática I", 1, 29.2m, 7.3m, "AP"),
            M("I-2014", "IAI115", "Introducción a la Informática", 1, 26.8m, 6.7m, "AP"),
            M("II-2014", "MAT215", "Matemática II", 1, 18.4m, 4.6m, "RP"),
            M("II-2015", "MAT215", "Matemática II", 2, 28.4m, 7.1m, "AP"),
            M("II-2015", "ESD115", "Estructuras de Datos", 1, 18.8m, 4.7m, "RP")
        });
        Estudiantes.Add(garcia);

        // Incorporaciones: los 5 primeros ya incorporados en II-2026, Luis pendiente
        SincronizarIncorporaciones();
        foreach (var inc in Incorporaciones.Where(i => i.Id <= 5))
        {
            inc.Ciclo = "II-2026";
            inc.Estado = "INCORPORADO";
            inc.ExpedienteVerificado = true;
            inc.RequisitosVerificados = true;
            inc.FechaConfirmacion = DateTime.Now.AddDays(-20);
        }

        // Docentes y grupos (el grupo 2 es el de Carlos Martínez, como en el módulo del docente)
        Docentes.Add(new DocenteTutor { Id = 1, Nombre = "Ing. Carlos Martínez", Correo = "carlos.martinez@ues.edu.sv" });
        Docentes.Add(new DocenteTutor { Id = 2, Nombre = "Ing. Ana Hernández", Correo = "ana.hernandez@ues.edu.sv" });
        Docentes.Add(new DocenteTutor { Id = 3, Nombre = "Ing. José Ramírez", Correo = "jose.ramirez@ues.edu.sv" });

        Grupos.Add(new Grupo { Id = 1, Numero = 1, Ciclo = "II-2026", IdDocente = 2 });
        Grupos.Add(new Grupo { Id = 2, Numero = 2, Ciclo = "II-2026", IdDocente = 1, Estudiantes = new List<int> { 1, 2, 3, 4, 5 } });

        // Avisos
        var todos = Estudiantes.Select(e => e.Id).ToList();
        Avisos.Add(new Aviso
        {
            Id = 1, Titulo = "Inicio de actividades PERA",
            Contenido = "Se informa a los estudiantes sobre el inicio de las actividades académicas del programa PERA.",
            Tipo = "GENERAL", Estado = "PUBLICADO", TipoDestinatario = "TODOS", Destinatarios = todos,
            FechaCreacion = DateTime.Now.AddDays(-30), FechaEmision = DateTime.Now.AddDays(-30)
        });
        Avisos.Add(new Aviso
        {
            Id = 2, Titulo = "Entrega de documentación",
            Contenido = "Se solicita a los estudiantes revisar que sus expedientes académicos estén completos.",
            Tipo = "GENERAL", Estado = "PUBLICADO", TipoDestinatario = "TODOS", Destinatarios = todos.ToList(),
            FechaCreacion = DateTime.Now.AddDays(-25), FechaEmision = DateTime.Now.AddDays(-25)
        });
        Avisos.Add(new Aviso
        {
            Id = 3, Titulo = "Reunión informativa",
            Contenido = "Se realizará una reunión informativa sobre el desarrollo del programa PERA.",
            Tipo = "GENERAL", Estado = "BORRADOR", TipoDestinatario = "TODOS",
            FechaCreacion = DateTime.Now.AddDays(-1)
        });
        Avisos.Add(new Aviso
        {
            Id = 4, Titulo = "Inicio del segundo cómputo",
            Contenido = "El segundo cómputo inicia la próxima semana. Se recomienda repasar los temas del primer cómputo.",
            Tipo = "DIRIGIDO", Estado = "PUBLICADO", TipoDestinatario = "GRUPO", IdDestinatario = 2,
            Destinatarios = new List<int> { 1, 2, 3, 4, 5 },
            FechaCreacion = DateTime.Now.AddDays(-6), FechaEmision = DateTime.Now.AddDays(-6)
        });
        Avisos.Add(new Aviso
        {
            Id = 5, Titulo = "Incorporación confirmada al PERA",
            Contenido = "La coordinación confirmó tu incorporación al PERA en el ciclo II-2026. Revisa tu tutor asignado y los horarios de consulta disponibles.",
            Tipo = "INCORPORACION", Estado = "PUBLICADO", TipoDestinatario = "ESTUDIANTE", IdDestinatario = 1,
            Destinatarios = new List<int> { 1 },
            FechaCreacion = DateTime.Now.AddDays(-20), FechaEmision = DateTime.Now.AddDays(-20)
        });
        AvisosLeidos.Add(new AvisoLeido { IdAviso = 1, IdEstudiante = 1 });

        // Temarios publicados
        Temarios.Add(new Temario
        {
            Id = 1, Titulo = "Temario general del PERA, ciclo II-2026", Descripcion = "", Ciclo = "II-2026",
            NombreArchivo = "temario-general.pdf", Tamano = 0, UrlArchivo = "/api/temarios/1/archivo",
            Estado = "PUBLICADO", FechaCreacion = DateTime.Now.AddDays(-26), FechaPublicacion = DateTime.Now.AddDays(-25)
        });
        Temarios.Add(new Temario
        {
            Id = 2, Titulo = "Guía de ejercicios, primer cómputo", Descripcion = "", Ciclo = "II-2026",
            NombreArchivo = "guia-computo-1.pdf", Tamano = 0, UrlArchivo = "/api/temarios/2/archivo",
            Estado = "PUBLICADO", FechaCreacion = DateTime.Now.AddDays(-41), FechaPublicacion = DateTime.Now.AddDays(-40)
        });

        // Cómputos, clases y asistencia del grupo 2
        Computos.Add(new Computo { Id = 1, Numero = 1, FechaInicio = Fecha(-45), FechaFin = Fecha(-8) });
        Computos.Add(new Computo { Id = 2, Numero = 2, FechaInicio = Fecha(-7), FechaFin = Fecha(30) });

        Clases.Add(new Clase { Id = 1, IdGrupo = 2, IdComputo = 1, Fecha = Fecha(-42), HoraInicio = "08:00", HoraFin = "10:00" });
        Clases.Add(new Clase { Id = 2, IdGrupo = 2, IdComputo = 1, Fecha = Fecha(-35), HoraInicio = "08:00", HoraFin = "10:00" });
        Clases.Add(new Clase { Id = 3, IdGrupo = 2, IdComputo = 1, Fecha = Fecha(-28), HoraInicio = "08:00", HoraFin = "10:00" });
        Clases.Add(new Clase { Id = 4, IdGrupo = 2, IdComputo = 1, Fecha = Fecha(-21), HoraInicio = "08:00", HoraFin = "10:00" });
        Clases.Add(new Clase { Id = 5, IdGrupo = 2, IdComputo = 2, Fecha = Fecha(-5), HoraInicio = "08:00", HoraFin = "10:00" });

        AsistenciaDeEjemplo(1, new int[] { });
        AsistenciaDeEjemplo(2, new[] { 3 });
        AsistenciaDeEjemplo(3, new[] { 1, 4 });
        AsistenciaDeEjemplo(4, new[] { 5 });
        AsistenciaDeEjemplo(5, new[] { 2 });

        Bitacoras.Add(new Bitacora
        {
            IdComputo = 1, IdEstudiante = 1, Temas = "Límites, derivadas y aplicaciones.",
            Avances = "Resuelve derivadas con soltura; necesita práctica en optimización.",
            Observaciones = "Se recomienda reforzar problemas de aplicación.", Calificacion = 7.5m
        });
        Bitacoras.Add(new Bitacora
        {
            IdComputo = 1, IdEstudiante = 2, Temas = "Límites, derivadas y aplicaciones.",
            Avances = "Buen dominio de límites; dudas con la regla de la cadena.", Calificacion = 8m
        });

        // Disponibilidades y consultas del docente 1
        Disponibilidades.Add(new Disponibilidad { Id = 1, IdDocente = 1, Fecha = Fecha(2), HoraInicio = "14:00", HoraFin = "15:00" });
        Disponibilidades.Add(new Disponibilidad { Id = 2, IdDocente = 1, Fecha = Fecha(2), HoraInicio = "15:00", HoraFin = "16:00", Reservada = true });
        Disponibilidades.Add(new Disponibilidad { Id = 3, IdDocente = 1, Fecha = Fecha(4), HoraInicio = "09:00", HoraFin = "10:00" });
        Disponibilidades.Add(new Disponibilidad { Id = 4, IdDocente = 1, Fecha = Fecha(5), HoraInicio = "16:00", HoraFin = "17:00" });
        Disponibilidades.Add(new Disponibilidad { Id = 5, IdDocente = 1, Fecha = Fecha(-10), HoraInicio = "10:00", HoraFin = "11:00", Reservada = true });

        Consultas.Add(new Consulta
        {
            Id = 1, IdDisponibilidad = 5, IdEstudiante = 1, Motivo = "Dudas sobre integrales por partes.",
            Estado = "REALIZADA", FechaReserva = Fecha(-12)
        });
        Consultas.Add(new Consulta
        {
            Id = 2, IdDisponibilidad = 2, IdEstudiante = 2, Motivo = "Necesito repasar la regla de la cadena.",
            Estado = "AGENDADA", FechaReserva = Fecha(-1)
        });

        // Usuarios de prueba (contraseña de todos: Pera2026!)
        AgregarUsuario("Coordinación de carrera", "coordinacion@ues.edu.sv", null, "COORDINADOR", null);
        foreach (var d in Docentes)
            AgregarUsuario(d.Nombre, d.Correo, d.Id == 1 ? "7000-1111" : null, "DOCENTE", d.Id);
        foreach (var e in Estudiantes.Where(est => est.Id <= 5))
            AgregarUsuario(e.Nombre, e.Correo!, e.Telefono, "ESTUDIANTE", e.Id);
    }

    public Usuario AgregarUsuario(string nombre, string correo, string? telefono, string rol, int? idReferencia, string? contrasena = null)
    {
        var (hash, sal) = Contrasenas.Crear(contrasena ?? ContrasenaDemo);
        var usuario = new Usuario
        {
            Id = Siguiente(Usuarios, u => u.Id),
            Nombre = nombre,
            Correo = correo.Trim().ToLowerInvariant(),
            Telefono = telefono,
            Rol = rol,
            IdReferencia = idReferencia,
            FechaRegistro = DateTime.Now,
            ContrasenaHash = hash,
            Sal = sal
        };
        Usuarios.Add(usuario);
        return usuario;
    }

    private void AsistenciaDeEjemplo(int idClase, int[] ausentes)
    {
        for (var idEstudiante = 1; idEstudiante <= 5; idEstudiante++)
        {
            Asistencias.Add(new RegistroAsistencia
            {
                IdClase = idClase,
                IdEstudiante = idEstudiante,
                Asistio = !ausentes.Contains(idEstudiante)
            });
        }
    }

    private static Estudiante NuevoEstudiante(int id, string carnet, string nombre, decimal cum, string? correo, string? telefono)
        => new()
        {
            Id = id, Carnet = carnet, Nombre = nombre, Correo = correo, Telefono = telefono,
            Carrera = "Ingeniería de Sistemas Informáticos", Estado = "Plan de estudios completado",
            Plan = 1998, Modalidad = "Presencial", Cum = cum, Promedio = cum, Avance = 100,
            Cursadas = 50, Aprobadas = 48, Reprobadas = 2, Uv = 192, Um = Math.Round(cum * 192m, 1),
            Archivo = carnet + "_record.pdf"
        };

    private static Materia M(string ciclo, string codigo, string nombre, int matricula, decimal um, decimal nota, string estado)
        => new()
        {
            Ciclo = ciclo, Codigo = codigo, Nombre = nombre, Matricula = matricula,
            Uv = 4, Um = um, Tipo = "NM", Nota = nota, Estado = estado
        };
}
