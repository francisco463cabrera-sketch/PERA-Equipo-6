# PERA.API — Integrante 2 (controladores y modelos académicos y autenticación)

## Archivos TUYOS (tu entrega de la etapa 2)

| Archivo | Qué hace |
|---|---|
| `Controllers/AuthController.cs` | `POST api/auth/login`, `POST api/auth/registro` (PDF), `GET api/auth/correo-disponible` |
| `Controllers/EstudiantesController.cs` | `api/estudiantes/{id}/` perfil, incorporacion, tutor, avisos, disponibilidades, consultas, computos, asistencia, bitacoras, temarios |
| `Controllers/DocentesController.cs` | `api/docentes/{id}/` perfil, estudiantes, clases, asistencias, bitacoras, disponibilidades, consultas, temarios |
| `Models/Academico.cs` | Usuario, Computo, Clase, RegistroAsistencia, Bitacora, Disponibilidad, Consulta |
| `Models/Respuestas.cs` | ConsultaEstudianteDto, ConsultaDocenteDto |
| `Models/SolicitudesAcademicas.cs` | Cuerpos de las peticiones (login, registro, clases, asistencia, bitácora, horarios, consultas) |
| `Services/ArchivoPdf.cs` | Validación y guardado de PDF |
| `Services/Contrasenas.cs` | Hash de contraseñas (PBKDF2) |

## Archivos COMPARTIDOS (del integrante 1, solo para que el proyecto compile)

`Models/Expediente.cs`, `Incorporacion.cs`, `Grupo.cs`, `Aviso.cs`, `Temario.cs`, `Data/PeraStore.cs`,
`Program.cs`. Si el integrante 1 ya tiene sus versiones, no los sobrescribas: usa las de él.
`PeraStore` guarda los datos en memoria (con datos de prueba) hasta que el integrante 3 conecte PostgreSQL.

## Probar

```
dotnet run
```

Swagger: http://localhost:5249/swagger

Usuarios de prueba (contraseña `Pera2026!`): `lp20001@ues.edu.sv` (estudiante), `carlos.martinez@ues.edu.sv` (docente).
