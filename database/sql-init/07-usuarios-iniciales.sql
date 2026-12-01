
-- Sistema de Gestion del PERA
-- Equipo 6
-- Usuarios iniciales

INSERT INTO usuario (
    nombre,
    correo,
    telefono,
    clave_hash,
    rol,
    activo
)
VALUES
(
    'Coordinador PERA',
    'coordinador@ues.edu.sv',
    NULL,
    'u8Ky9NePsZxFie7AtfjJ0SKxctiW3+fJIKYOXadxJkU=:WunwchcdYHmFBO+JzxfVTw==',
    'COORDINADOR',
    TRUE
),
(
    'Carlos Martinez',
    'carlos.martinez@ues.edu.sv',
    NULL,
    '9NB+olIXbrMqsj4HhRdZ3M9XrV/CQKpjxp5x9i/7U5k=:HPGMuO/TdyWl23CYC7Hmdg==',
    'DOCENTE',
    TRUE
),
(
    'Ana Hernandez',
    'ana.hernandez@ues.edu.sv',
    NULL,
    'IxSt0AICaV5OHe/6h57gyYR5Rka1nVoaId3HxMC+ilQ=:OTz3790ENBzcxUR+JmJW6Q==',
    'DOCENTE',
    TRUE
)
ON CONFLICT (correo) DO NOTHING;
