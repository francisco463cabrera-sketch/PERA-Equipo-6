# PERA.API

API ASP.NET Core 8 del Sistema de Gestión del PERA. Todos los controladores
trabajan directamente sobre PostgreSQL (Npgsql); ya no hay datos en memoria.

## Requisitos

1. Base de datos: en `database/` ejecutar `docker compose up -d`
   (PostgreSQL en `localhost:5437`, pgAdmin en `localhost:5052`).
   Los scripts de `database/sql-init` crean tablas, funciones, procedimientos,
   vistas, índices, triggers y los usuarios iniciales.
2. API: en `PERA.API/` ejecutar `dotnet run` → http://localhost:5249/swagger
3. Frontend: en `frontend/` ejecutar `npm install` y `npm start` → http://localhost:4200

## Usuarios iniciales (contraseña `Pera2026`)

| Correo | Rol |
|---|---|
| coordinador@ues.edu.sv | Coordinador |
| carlos.martinez@ues.edu.sv | Docente |
| ana.hernandez@ues.edu.sv | Docente |

Los estudiantes se registran desde la pantalla de registro (con su récord en PDF).

## Flujo para que un estudiante vea su panel completo

1. El estudiante se registra (`POST api/auth/registro`).
2. El coordinador evalúa el CUM del expediente, crea la incorporación y la confirma.
3. El coordinador crea un grupo con un docente y asigna al estudiante.
4. El docente registra cómputos, clases, asistencia, bitácoras y horarios de consulta.

## Rutas

| Controlador | Rutas |
|---|---|
| `AuthController` | `POST api/auth/login`, `POST api/auth/renovar`, `POST api/auth/salir`, `POST api/auth/registro`, `GET api/auth/correo-disponible` |
| `EstudiantesController` | `api/estudiantes/{idEgresado}/` perfil, incorporacion, tutor, avisos, disponibilidades, consultas, computos, asistencia, bitacoras, temarios |
| `DocentesController` | `api/docentes/{idUsuario}/` perfil, grupos, estudiantes, computos, clases, asistencias, bitacoras, disponibilidades, consultas, temarios (aceptan `?idGrupo=`) |
| Coordinador | `api/expedientes`, `api/incorporaciones`, `api/grupos`, `api/avisos`, `api/temarios`, `api/reportes`, `api/dashboard` |

## Sesión y seguridad

- El login guarda un token JWT en la cookie `pera_sesion` (HttpOnly, SameSite=Strict, ruta `/api`):
  JavaScript no puede leerla y otro sitio no puede enviarla. El cuerpo de la respuesta solo trae
  el perfil y la hora en que vence la sesión (`expira`). También se acepta `Authorization: Bearer`.
- El token dura 30 minutos (`Jwt:MinutosValidez`, RNF-4). Mientras el usuario tiene actividad,
  el frontend lo renueva con `POST api/auth/renovar`; tras 30 minutos sin actividad la sesión se
  cierra en el navegador y vence en la API. `POST api/auth/salir` borra la cookie.
- Estudiantes y docentes solo consultan sus propios datos (el id de la ruta debe coincidir con el
  del token). Las rutas del coordinador exigen el rol COORDINADOR y el `idCoordinador` se toma del
  token. El PDF de un temario lo descargan el coordinador, y el docente y los estudiantes del grupo
  cuando está publicado. Sin sesión quedan solo login, registro, `api/conexion` y `api/estado`.

### Clave de firma (`Jwt:Clave`, mínimo 32 caracteres)

No se guarda en el repositorio.

- Desarrollo: si no se configura, la API genera una al iniciar (las sesiones se pierden al
  reiniciarla). Para conservarlas, guarda una en tu equipo con:
  `dotnet user-secrets set "Jwt:Clave" "una-clave-larga-y-aleatoria-de-32-o-mas-caracteres"`
- Producción: variable de entorno `Jwt__Clave`. Sin ella la API no inicia.

### HTTPS

En producción la API redirige a HTTPS y envía HSTS; la cookie se marca `Secure` cuando la
petición llega por HTTPS. En desarrollo se usa http. Para probar con https en tu equipo:

1. Confía en el certificado de desarrollo: `dotnet dev-certs https --trust` (Windows pide confirmación).
2. Ejecuta la API con `dotnet run --launch-profile https` (https://localhost:7288).
3. Cambia `API_URL` en `frontend/src/app/config/api.config.ts` a `https://localhost:7288/api`.

Los orígenes permitidos por CORS se configuran en `Cors:Origenes` (por defecto `localhost:4200`).

## Avisos

- Los avisos generales llegan a todos los estudiantes, también a los que se registran después
  de su publicación.
- Cuando un docente cancela una consulta, el estudiante recibe un aviso dirigido. Esos avisos no
  aparecen en el módulo de avisos del coordinador.

## Docente con varios grupos

`GET api/docentes/{id}/grupos` lista sus grupos activos y las demás rutas aceptan `?idGrupo=`.
Sin `idGrupo` se usa un grupo del ciclo más reciente, de preferencia uno con estudiantes.
En el panel aparece un selector de grupo cuando el docente tiene más de uno.

## Pruebas unitarias

- API (xUnit, carpeta `PERA.API.Tests`): `dotnet test` desde `PERA.API.Tests/` o desde la solución.
- Frontend (Vitest): `npx ng test --watch=false` desde `frontend/`.
