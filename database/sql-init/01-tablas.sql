
-- Sistema de Gestion del PERA
-- Equipo 6 - Bases de Datos II
-- Creacion de tablas

-- 1. Tabla usuario

CREATE TABLE usuario
(
    id_usuario SERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    correo VARCHAR(150) NOT NULL UNIQUE,
    telefono VARCHAR(20),
    clave_hash TEXT NOT NULL,
    rol VARCHAR(20) NOT NULL,
    activo BOOLEAN NOT NULL,

    CHECK (rol IN ('COORDINADOR', 'DOCENTE', 'ESTUDIANTE'))
);

-- 2. Tabla egresado

CREATE TABLE egresado
(
    id_egresado SERIAL PRIMARY KEY,
    id_usuario INTEGER NOT NULL UNIQUE,
    carnet VARCHAR(12) NOT NULL UNIQUE,

    FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario)
);

-- 3. Tabla expediente

CREATE TABLE expediente
(
    id_expediente SERIAL PRIMARY KEY,
    id_egresado INTEGER NOT NULL UNIQUE,
    cum NUMERIC(4,2),
    uv_requeridas SMALLINT,
    archivo_record TEXT NOT NULL,
    fecha_registro DATE NOT NULL,

    FOREIGN KEY (id_egresado)
        REFERENCES egresado(id_egresado),

    CHECK (cum BETWEEN 0 AND 10)
);

-- 4. Tabla materia_cursada

CREATE TABLE materia_cursada
(
    id_cursada SERIAL PRIMARY KEY,
    id_expediente INTEGER NOT NULL,
    codigo VARCHAR(15) NOT NULL,
    nombre VARCHAR(150) NOT NULL,
    ciclo VARCHAR(12) NOT NULL,
    nota NUMERIC(4,2) NOT NULL,
    uv SMALLINT NOT NULL,

    FOREIGN KEY (id_expediente)
        REFERENCES expediente(id_expediente),

    CHECK (nota BETWEEN 0 AND 10),
    CHECK (uv > 0)
);

-- 5. Tabla incorporacion_pera

CREATE TABLE incorporacion_pera
(
    id_incorporacion SERIAL PRIMARY KEY,
    id_egresado INTEGER NOT NULL,
    id_coordinador INTEGER,
    ciclo VARCHAR(12) NOT NULL,
    estado VARCHAR(20) NOT NULL,
    fecha_confirmacion DATE,

    FOREIGN KEY (id_egresado)
        REFERENCES egresado(id_egresado),

    FOREIGN KEY (id_coordinador)
        REFERENCES usuario(id_usuario),

    CHECK (estado IN
    (
        'PENDIENTE',
        'INCORPORADO',
        'NO_ELEGIBLE'
    )),

    UNIQUE (id_egresado, ciclo),

    CHECK
    (
        estado <> 'INCORPORADO'
        OR
        (
            id_coordinador IS NOT NULL
            AND fecha_confirmacion IS NOT NULL
        )
    )
);

-- 6. Tabla grupo_pera

CREATE TABLE grupo_pera
(
    id_grupo SERIAL PRIMARY KEY,
    id_tutor INTEGER NOT NULL,
    numero_grupo INTEGER NOT NULL,
    ciclo VARCHAR(12) NOT NULL,
    activo BOOLEAN NOT NULL,

    FOREIGN KEY (id_tutor)
        REFERENCES usuario(id_usuario),

    CHECK (numero_grupo > 0),

    UNIQUE (ciclo, numero_grupo)
);

-- 7. Tabla asignacion_academica

CREATE TABLE asignacion_academica
(
    id_asignacion SERIAL PRIMARY KEY,
    id_incorporacion INTEGER NOT NULL,
    id_grupo INTEGER NOT NULL,
    fecha_asignacion DATE NOT NULL,
    activa BOOLEAN NOT NULL,

    FOREIGN KEY (id_incorporacion)
        REFERENCES incorporacion_pera(id_incorporacion),

    FOREIGN KEY (id_grupo)
        REFERENCES grupo_pera(id_grupo)
);

-- 8. Tabla computo

CREATE TABLE computo
(
    id_computo SERIAL PRIMARY KEY,
    id_grupo INTEGER NOT NULL,
    numero SMALLINT NOT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,

    FOREIGN KEY (id_grupo)
        REFERENCES grupo_pera(id_grupo),

    CHECK (numero > 0),

    CHECK (fecha_fin >= fecha_inicio),

    UNIQUE (id_grupo, numero)
);

-- 9. Tabla clase

CREATE TABLE clase
(
    id_clase SERIAL PRIMARY KEY,
    id_computo INTEGER NOT NULL,
    fecha DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,

    FOREIGN KEY (id_computo)
        REFERENCES computo(id_computo),

    CHECK (hora_fin > hora_inicio)
);

-- 10. Tabla asistencia

CREATE TABLE asistencia
(
    id_asistencia SERIAL PRIMARY KEY,
    id_clase INTEGER NOT NULL,
    id_asignacion INTEGER NOT NULL,
    asistio BOOLEAN NOT NULL,

    FOREIGN KEY (id_clase)
        REFERENCES clase(id_clase),

    FOREIGN KEY (id_asignacion)
        REFERENCES asignacion_academica(id_asignacion),

    UNIQUE (id_clase, id_asignacion)
);

-- 11. Tabla bitacora_avance

CREATE TABLE bitacora_avance
(
    id_bitacora SERIAL PRIMARY KEY,
    id_asignacion INTEGER NOT NULL,
    id_computo INTEGER NOT NULL,
    temas TEXT NOT NULL,
    avances TEXT NOT NULL,
    observaciones TEXT,
    calificacion NUMERIC(4,2),
    fecha_registro TIMESTAMP NOT NULL,

    FOREIGN KEY (id_asignacion)
        REFERENCES asignacion_academica(id_asignacion),

    FOREIGN KEY (id_computo)
        REFERENCES computo(id_computo),

    CHECK (calificacion BETWEEN 0 AND 10),

    UNIQUE (id_asignacion, id_computo)
);

-- 12. Tabla temario

CREATE TABLE temario
(
    id_temario SERIAL PRIMARY KEY,
    id_grupo INTEGER NOT NULL,
    id_coordinador INTEGER NOT NULL,
    titulo VARCHAR(180) NOT NULL,
    archivo_pdf TEXT NOT NULL,
    fecha_publicacion TIMESTAMP,
    publicado BOOLEAN NOT NULL,

    FOREIGN KEY (id_grupo)
        REFERENCES grupo_pera(id_grupo),

    FOREIGN KEY (id_coordinador)
        REFERENCES usuario(id_usuario),

    CHECK
    (
        publicado = FALSE
        OR fecha_publicacion IS NOT NULL
    )
);


-- 13. Tabla disponibilidad_docente

CREATE TABLE disponibilidad_docente
(
    id_disponibilidad SERIAL PRIMARY KEY,
    id_tutor INTEGER NOT NULL,
    fecha DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    habilitado BOOLEAN NOT NULL,

    FOREIGN KEY (id_tutor)
        REFERENCES usuario(id_usuario),

    CHECK (hora_fin > hora_inicio)
);

-- 14. Tabla consulta_academica

CREATE TABLE consulta_academica
(
    id_consulta SERIAL PRIMARY KEY,
    id_disponibilidad INTEGER NOT NULL,
    id_asignacion INTEGER NOT NULL,
    motivo TEXT NOT NULL,
    estado VARCHAR(15) NOT NULL,
    fecha_reserva TIMESTAMP NOT NULL,
    fecha_consulta DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,

    FOREIGN KEY (id_disponibilidad)
        REFERENCES disponibilidad_docente(id_disponibilidad),

    FOREIGN KEY (id_asignacion)
        REFERENCES asignacion_academica(id_asignacion),

    CHECK (estado IN
    (
        'AGENDADA',
        'CANCELADA',
        'REALIZADA'
    )),

    CHECK (hora_fin > hora_inicio)
);

-- 15. Tabla aviso

CREATE TABLE aviso
(
    id_aviso SERIAL PRIMARY KEY,
    id_coordinador INTEGER NOT NULL,
    titulo VARCHAR(180) NOT NULL,
    contenido TEXT NOT NULL,
    tipo VARCHAR(20) NOT NULL,
    fecha_emision TIMESTAMP,
    publicado BOOLEAN NOT NULL,

    FOREIGN KEY (id_coordinador)
        REFERENCES usuario(id_usuario),

    CHECK (tipo IN
    (
        'GENERAL',
        'DIRIGIDO',
        'INCORPORACION'
    )),

    CHECK
    (
        publicado = FALSE
        OR fecha_emision IS NOT NULL
    )
);

-- 16. Tabla aviso_destinatario

CREATE TABLE aviso_destinatario
(
    id_destinatario SERIAL PRIMARY KEY,
    id_aviso INTEGER NOT NULL,
    id_usuario INTEGER NOT NULL,
    fecha_lectura TIMESTAMP,

    FOREIGN KEY (id_aviso)
        REFERENCES aviso(id_aviso),

    FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario),

    UNIQUE (id_aviso, id_usuario)
);