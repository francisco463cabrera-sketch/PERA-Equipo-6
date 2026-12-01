# Sistema de Gestión del PERA — Equipo 6

**Universidad de El Salvador (UES)**  
Facultad Multidisciplinaria Oriental (FMO)  
Ingeniería de Sistemas Informáticos — Ciclo II-2026

Proyecto integrador de Programación para Internet, Base de Datos II e Ingeniería de Requerimientos.

## 1. Descripción

El Sistema de Gestión del Programa Especial de Refuerzo Académico (PERA) centraliza el registro de egresados, la revisión de expedientes, la identificación preliminar de candidatos, su incorporación al curso PERA y el seguimiento académico mediante grupos, docentes tutores, asistencia, evaluaciones, bitácoras, consultas, avisos, temarios y reportes.

El PERA se gestiona como un curso de refuerzo académico. El historial de asignaturas del récord sirve para consultar los antecedentes académicos, no para seleccionar diferentes cursos PERA.

## 2. Tecnologías y arquitectura

| Capa | Tecnología |
|---|---|
| Frontend | Angular 22, TypeScript, HTML, CSS, RxJS, Bootstrap Icons |
| Backend | ASP.NET Core 8, C#, API REST, Npgsql |
| Base de datos | PostgreSQL 17 |
| Infraestructura local | Docker Compose, pgAdmin 4 |
| Análisis de PDF | PdfPig 0.1.16 |
| Autenticación | JWT, cookies HttpOnly, contraseñas con PBKDF2 |
| Pruebas | xUnit y Vitest |

```mermaid
flowchart LR
    U[Navegador: coordinador / docente / estudiante] --> A[Angular :4200]
    A --> B[API REST C# :5249]
    B --> C[(PostgreSQL :5437)]
    B --> D[PdfPig y almacenamiento de PDF]
    E[pgAdmin :5052] --> C
```

## 3. Estructura del proyecto

```text
PERA-Equipo-6/
├── database/
│   ├── docker-compose.yml
│   ├── .env                  # Configuración local, no versionar
│   ├── sql-init/             # Scripts de inicialización
│   └── pruebas/              # Pruebas SQL y transacciones
├── PERA.API/
│   ├── Controllers/
│   ├── Data/
│   ├── Models/
│   ├── Services/
│   ├── Uploads/              # Archivos generados durante el uso
│   ├── appsettings.json
│   ├── PERA.API.csproj
│   └── README.md
├── PERA.API.Tests/
├── frontend/
│   ├── src/app/
│   ├── angular.json
│   ├── package.json
│   ├── package-lock.json
│   ├── proxy.conf.json       # Crear si se utiliza el proxy LAN
│   └── README.md
├── .gitignore
└── README.md
```

## 4. Requisitos previos

- Git (si se descarga el repositorio mediante Git).
- Docker Desktop con Docker Compose v2.
- SDK de .NET 8 o un SDK posterior compatible; runtime ASP.NET Core 8.
- Node.js compatible con Angular 22 según el archivo de bloqueo: rama 22 desde 22.22.3, rama 24 desde 24.15.0, o una versión compatible desde 26. Se recomienda Node.js 24 LTS compatible.
- npm (el proyecto declara npm 11.19.1).
- Navegador moderno y, opcionalmente, Visual Studio Code.

Comprobar desde PowerShell:

```powershell
git --version
docker --version
docker compose version
dotnet --list-sdks
dotnet --list-runtimes
node --version
npm --version
```

## 5. Instalación desde cero

Descargar o clonar el repositorio del equipo y abrir la carpeta que contiene `database`, `PERA.API` y `frontend`. Todos los comandos siguientes parten de esta raíz, salvo indicación contraria.

### 5.1. Base de datos (terminal 1)

Crear `database/.env` si no existe, con los siguientes valores de ejemplo para desarrollo local:

```dotenv
POSTGRES_DB=pera_db
POSTGRES_USER=postgres
POSTGRES_PASSWORD=CAMBIAR_CLAVE_POSTGRES
PGADMIN_DEFAULT_EMAIL=admin@admin.com
PGADMIN_PASSWORD=CAMBIAR_CLAVE_PGADMIN
```

Sustituir ambos valores de ejemplo por contraseñas propias. No publicar el archivo `.env`.

```powershell
cd database
docker compose up -d
docker compose ps
```

El archivo Compose crea los contenedores `postgres-pera` y `pgadmin-pera`, y utiliza volúmenes persistentes. En una base nueva, PostgreSQL ejecuta automáticamente los archivos de `sql-init/` en orden. En una base existente estos scripts no se ejecutan de nuevo automáticamente.

| Servicio | Dirección desde el equipo servidor |
|---|---|
| PostgreSQL | localhost:5437 |
| pgAdmin | http://localhost:5052 |

Para registrar el servidor en pgAdmin, ingresar con `admin@admin.com` y la contraseña del `.env`. Seleccionar **Register > Server**:

| Campo | Valor |
|---|---|
| Name | PERA |
| Host name/address | postgres |
| Port | 5432 |
| Maintenance database | pera_db |
| Username | postgres |
| Password | Contraseña POSTGRES_PASSWORD |

El puerto interno de PostgreSQL es 5432. La API, ejecutada fuera de Docker, utiliza el puerto publicado 5437.

**Importante:** si la base de datos ya funciona, conservar sus credenciales y volúmenes. Cambiar `.env` no cambia automáticamente la contraseña de un usuario existente. No ejecutar `docker compose down -v` salvo que se desee eliminar los datos deliberadamente.

### 5.2. Configurar y ejecutar la API (terminal 2)

La clave `ConnectionStrings:DefaultConnection` de `PERA.API/appsettings.json` debe coincidir con la base de datos. Para evitar guardar contraseñas reales en Git, configurar la cadena local mediante secretos de desarrollo:

```powershell
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5437;Database=pera_db;Username=postgres;Password=CAMBIAR_CLAVE_POSTGRES;Timezone=America/El_Salvador" --project PERA.API/PERA.API.csproj
```

Sustituir `CAMBIAR_CLAVE_POSTGRES` por la contraseña configurada anteriormente. En desarrollo la API puede generar la clave JWT al iniciar; para mantener sesiones entre reinicios, se puede configurar `Jwt:Clave` mediante secretos de usuario con un valor aleatorio privado de al menos 32 caracteres.

```powershell
dotnet restore PERA.API/PERA.API.csproj
dotnet build PERA.API/PERA.API.csproj
dotnet run --project PERA.API/PERA.API.csproj --launch-profile http
```

Comprobar en el navegador:

- API: http://localhost:5249/api/conexion
- Swagger: http://localhost:5249/swagger

Respuesta esperada de la comprobación:

```json
{"estado":"Conectado","motor":"PostgreSQL","baseDatos":"pera_db"}
```

Mantener la terminal abierta. La restauración instala las dependencias NuGet, incluyendo PdfPig; no es necesario agregar el paquete otra vez.

### 5.3. Configurar y ejecutar Angular (terminal 3)

```powershell
cd frontend
npm ci
```

Se recomienda utilizar el proxy de desarrollo tanto en un equipo como en la red local. Configurar `frontend/src/app/config/api.config.ts`:

```typescript
export const API_URL = '/api';
```

Crear `frontend/proxy.conf.json` si no existe:

```json
{
  "/api/**": {
    "target": "http://localhost:5249",
    "secure": false,
    "changeOrigin": true
  }
}
```

Para trabajar únicamente en el equipo local:

```powershell
npx ng serve --port 4200 --proxy-config proxy.conf.json
```

Abrir http://localhost:4200. Si se conserva la configuración original con URL absoluta `http://localhost:5249/api`, también puede utilizarse `npm start` para trabajar localmente, sin proxy. No mezclar la URL relativa con un servidor que no reenvíe `/api`.

## 6. Acceso desde dos o más laptops

Utilizar una sola laptop como servidor (Docker, API y Angular), y las demás como clientes mediante un navegador. Todos los equipos deben conectarse a una red local de confianza.

En el servidor, con la configuración de proxy del apartado anterior:

```powershell
ipconfig
```

Identificar la IPv4 del adaptador Wi-Fi. Desde `frontend/`, iniciar Angular con:

```powershell
npx ng serve --host 0.0.0.0 --port 4200 --proxy-config proxy.conf.json
```

Si el firewall bloquea la conexión, en PowerShell como administrador y con perfil de red privado:

```powershell
New-NetFirewallRule -DisplayName "PERA Angular LAN" -Direction Inbound -Protocol TCP -LocalPort 4200 -Action Allow -Profile Private -RemoteAddress LocalSubnet
```

| Equipo | Dirección de ejemplo |
|---|---|
| Laptop servidor | http://localhost:4200 |
| Laptop cliente | http://192.168.1.15:4200 |

Sustituir la IP de ejemplo por la dirección real del servidor. No es necesario instalar la API o PostgreSQL en los clientes ni exponer sus puertos. Para utilizar dos roles simultáneamente en un navegador, abrir perfiles separados o una ventana privada.

Esta configuración utiliza el servidor de desarrollo y HTTP; solo debe utilizarse para demostraciones en una red privada con datos de prueba, nunca para publicar el sistema en Internet. Al terminar, se puede eliminar la regla temporal con `Remove-NetFirewallRule -DisplayName "PERA Angular LAN"` desde PowerShell como administrador.

## 7. Usuarios iniciales

Los siguientes usuarios se crean al inicializar una base nueva mediante `07-usuarios-iniciales.sql`:

| Rol | Correo | Contraseña inicial de demostración |
|---|---|---|
| Coordinador | coordinador@ues.edu.sv | Pera2026 |
| Docente | ana.hernandez@ues.edu.sv | Pera2026 |
| Docente | carlos.martinez@ues.edu.sv | Pera2026 |
| Estudiante | Registro desde la aplicación | Definida por el estudiante |

Las credenciales iniciales son exclusivas de demostración; no deben reutilizarse en producción. Si la base ya existe y las contraseñas cambiaron, utilizar las credenciales vigentes.

## 8. Manual de uso

### Estudiante

1. Ingresar a la pantalla de registro.
2. Completar nombre, carnet, correo, contraseña y demás datos requeridos.
3. Adjuntar el récord académico PDF (máximo 10 MB). El carnet debe coincidir con el del documento.
4. Iniciar sesión y consultar la situación académica.
5. Una vez incorporado y asignado, consultar el grupo, tutor, asistencia, evaluaciones, avisos y temarios.
6. Solicitar consultas académicas y revisar su estado.

### Coordinador

1. Iniciar sesión con el usuario coordinador.
2. Consultar el dashboard y abrir Expedientes para revisar CUM, UV, historial y PDF original.
3. Verificar el expediente y guardar la evaluación cuando corresponda.
4. Consultar Candidatos y abrir Incorporaciones; verificar requisitos, indicar el ciclo y confirmar o rechazar según corresponda.
5. Crear un grupo PERA, asignar docente tutor y asignar estudiantes incorporados.
6. Publicar avisos y temarios.
7. Consultar solicitudes, seguimiento y reportes; probar las opciones CSV e impresión/PDF.

### Docente

1. Iniciar sesión con su cuenta docente.
2. Seleccionar el grupo si tiene más de uno y consultar los estudiantes asignados.
3. Registrar clases y asistencia.
4. Registrar evaluaciones por cómputo y bitácoras de avance.
5. Configurar disponibilidad y atender solicitudes de consulta académica.
6. Consultar los temarios publicados.

## 9. Análisis automático del récord académico

El estudiante carga su documento mediante el formulario de registro. Angular lo transmite como `multipart/form-data`; la API valida el archivo, extrae el texto mediante PdfPig y comprueba el carnet. El análisis identifica el CUM general (no el CUM relativo de un ciclo), el resumen académico y las asignaturas del historial, de acuerdo con el formato soportado.

El expediente y sus materias se registran en PostgreSQL. El trigger y las funciones SQL aplican las reglas de evaluación. El documento original se conserva en `PERA.API/Uploads/records/` con nombre generado por la API. Los expedientes anteriores pueden requerir revisión o reprocesamiento; no todos se actualizan automáticamente al instalar una nueva versión.

| CUM general | UV requeridas | Clasificación preliminar |
|---|---:|---|
| 6.00–6.33 | 16 | Candidato |
| 6.34–6.66 | 12 | Candidato |
| 6.67–6.99 | 8 | Candidato |
| Fuera de los rangos | No aplica | No candidato según el rango |

La clasificación es preliminar. El coordinador verifica los requisitos antes de confirmar la incorporación. El avance académico se refiere al plan de estudios del egresado, no al avance en el curso PERA.

**Limitaciones:** el analizador está adaptado a los formatos de prueba disponibles y necesita texto extraíble; no incorpora OCR para documentos escaneados. La extracción no certifica por sí misma la autenticidad del documento.

## 10. Base de datos

El directorio `database/sql-init/` contiene:

| Script | Propósito |
|---|---|
| 01-tablas.sql | Tablas, claves y restricciones |
| 02-funciones.sql | Funciones de negocio |
| 03-procedimientos.sql | Procedimientos almacenados |
| 04-vistas.sql | Vistas de consulta |
| 05-indices.sql | Índices |
| 06-triggers.sql | Triggers |
| 07-usuarios-iniciales.sql | Usuarios de demostración |

El directorio `database/pruebas/` incluye scripts de transacciones. Revisar su contenido antes de ejecutarlos en una base con datos existentes.

Consultas de verificación desde pgAdmin (Query Tool):

```sql
SELECT * FROM vw_expedientes_egresados;
SELECT fn_evaluar_cum(6.67), fn_calcular_uv(6.67);
SELECT * FROM materia_cursada;
SELECT * FROM incorporacion_pera;
SELECT * FROM asignacion_academica;
SELECT * FROM asistencia;
SELECT * FROM computo;
SELECT * FROM bitacora_avance;
SELECT * FROM consulta_academica;
```

## 11. API y seguridad

| Recurso | Ruta base |
|---|---|
| Autenticación | /api/auth |
| Conexión | /api/conexion |
| Expedientes | /api/expedientes |
| Incorporaciones | /api/incorporaciones |
| Grupos | /api/grupos |
| Avisos | /api/avisos |
| Temarios | /api/temarios |
| Reportes | /api/reportes |
| Dashboard | /api/dashboard |
| Docentes | /api/docentes/{idUsuario} |
| Estudiantes | /api/estudiantes/{idEgresado} |

El sistema utiliza autorización por rol, JWT con validez predeterminada de 30 minutos y renovación durante actividad. La cookie `pera_sesion` es HttpOnly, SameSite=Strict, y se marca Secure cuando corresponde HTTPS. Las contraseñas se almacenan como hash con sal. En producción se requiere configurar la clave de firma JWT, HTTPS y los orígenes permitidos; consultar [la documentación de la API](PERA.API/README.md).

## 12. Pruebas y compilación final

Desde la raíz:

```powershell
dotnet build PERA.API/PERA.API.csproj
dotnet test PERA.API.Tests/PERA.API.Tests.csproj
```

Desde `frontend/`:

```powershell
npm run build
npx ng test --watch=false
```

Pruebas funcionales realizadas durante la integración (según las verificaciones del equipo):

| Caso | Resultado observado |
|---|---|
| Registro con PDF y extracción de CUM e historial | Funcional con documentos de prueba |
| Clasificación y cálculo de UV | Funcional |
| Dashboard, expedientes, candidatos | Datos visibles |
| Incorporación, grupo y asignación | Funcional |
| Asistencia y evaluaciones | Verificadas por el equipo |
| Bitácora del docente y consulta del coordinador | Funcional |
| Consultas, avisos y temarios | Verificados por el equipo |
| Reporte de rendimiento | Datos visibles |

Para la aceptación final, comprobar además la exportación CSV, impresión/PDF, rechazo de documentos inválidos y carnets duplicados, restricciones de acceso entre roles y visualización de avance y materias aprobadas en Incorporaciones después del último parche. La tabla no sustituye los resultados de pruebas unitarias ni garantiza todos los casos posibles.

## 13. Solución de problemas frecuentes

| Problema | Solución |
|---|---|
| API no conecta con PostgreSQL | Revisar `docker compose ps`, el puerto 5437 y la cadena de conexión. |
| No se encuentra Angular o faltan paquetes | Ejecutar `npm ci` desde `frontend/`. |
| Error CS0246 con RecordAcademico | Verificar que exista el modelo y que `AnalizadorRecord.cs` importe `PERA.API.Models`. |
| La segunda laptop no abre la web | Verificar IPv4, misma red, perfil privado y firewall del puerto 4200. |
| La página abre pero no inicia sesión | Verificar la API y el proxy de `/api`; revisar la consola del navegador. |
| El CUM aparece como NULL | Revisar si el expediente es anterior a la integración del analizador o requiere evaluación. |
| El PDF no puede analizarse | Verificar que contenga texto seleccionable, formato compatible y carnet correcto. |
| Un PDF antiguo no aparece | Verificar que el archivo físico exista en `PERA.API/Uploads/records/` del servidor activo. |
| Puerto ocupado | Detener la instancia anterior o ajustar de forma coherente la configuración. |
| Sesión perdida después de reiniciar la API | Iniciar sesión nuevamente o configurar una clave JWT persistente mediante secretos locales. |

## 14. Respaldo y entrega

Mantener versionados el código fuente, los scripts SQL, los archivos de configuración no secretos y los archivos de dependencias (`package.json`, `package-lock.json`, `.csproj`). Excluir `node_modules/`, `.angular/`, `dist/`, `bin/`, `obj/`, archivos `.env`, secretos y documentos académicos subidos por los usuarios.

Los volúmenes de PostgreSQL y los PDF del directorio `Uploads/` son independientes del código fuente. Si se migra una instalación con datos existentes, respaldar la base y los documentos de forma segura, manteniendo la correspondencia de sus nombres. No incluir datos personales reales en repositorios públicos.

Para detener el entorno, usar Ctrl+C en las terminales de Angular y API; desde `database/`, ejecutar `docker compose stop` para detener los contenedores conservando sus datos.

## 15. Autoría

**Equipo 6 — Ingeniería de Sistemas Informáticos, UES FMO.**

Documentación complementaria: [API](PERA.API/README.md) y [frontend](frontend/README.md).
