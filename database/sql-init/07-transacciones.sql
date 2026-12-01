
-- Sistema de Gestion del PERA
-- Equipo 6 - Bases de Datos II
-- Transacciones



-- TRANSACCION 1: Agendar consulta academica

BEGIN;

DO $$
DECLARE
    v_id_disponibilidad INTEGER := 1;
    v_id_asignacion INTEGER := 1;
    v_fecha DATE;
    v_hora_inicio TIME;
    v_hora_fin TIME;
    v_id_tutor INTEGER;
BEGIN

    -- Consultar y bloquear la disponibilidad

    SELECT fecha, hora_inicio, hora_fin, id_tutor
    INTO v_fecha, v_hora_inicio, v_hora_fin, v_id_tutor
    FROM disponibilidad_docente
    WHERE id_disponibilidad = v_id_disponibilidad
    AND habilitado = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'La disponibilidad no existe o no esta habilitada';
    END IF;

    -- Verificar que el horario no haya vencido

    IF v_fecha + v_hora_inicio <= LOCALTIMESTAMP THEN
        RAISE EXCEPTION
            'El horario seleccionado ya vencio';
    END IF;

    -- Verificar que corresponda al tutor asignado

    IF NOT EXISTS (
        SELECT 1
        FROM asignacion_academica aa
        INNER JOIN grupo_pera gp
            ON aa.id_grupo = gp.id_grupo
        WHERE aa.id_asignacion = v_id_asignacion
        AND aa.activa = TRUE
        AND gp.activo = TRUE
        AND gp.id_tutor = v_id_tutor
    ) THEN
        RAISE EXCEPTION
            'La asignacion no corresponde al docente';
    END IF;

    -- Verificar que no exista otra reserva

    IF EXISTS (
        SELECT 1
        FROM consulta_academica
        WHERE id_disponibilidad = v_id_disponibilidad
        AND estado IN ('AGENDADA', 'REALIZADA')
    ) THEN
        RAISE EXCEPTION
            'El horario ya esta reservado';
    END IF;

    -- Registrar consulta academica

    INSERT INTO consulta_academica (
        id_disponibilidad,
        id_asignacion,
        motivo,
        estado,
        fecha_reserva,
        fecha_consulta,
        hora_inicio,
        hora_fin
    )
    VALUES (
        v_id_disponibilidad,
        v_id_asignacion,
        'Consulta sobre contenidos del computo',
        'AGENDADA',
        LOCALTIMESTAMP,
        v_fecha,
        v_hora_inicio,
        v_hora_fin
    );

END;
$$;

COMMIT;




-- TRANSACCION 2: Registrar asistencia de clase

BEGIN;

-- Registrar asistencia del primer estudiante

INSERT INTO asistencia (
    id_clase,
    id_asignacion,
    asistio
)
VALUES (1, 1, TRUE)
ON CONFLICT (id_clase, id_asignacion)
DO UPDATE SET asistio = EXCLUDED.asistio;


-- Registrar asistencia del segundo estudiante

INSERT INTO asistencia (
    id_clase,
    id_asignacion,
    asistio
)
VALUES (1, 2, FALSE)
ON CONFLICT (id_clase, id_asignacion)
DO UPDATE SET asistio = EXCLUDED.asistio;


-- Registrar asistencia del tercer estudiante

INSERT INTO asistencia (
    id_clase,
    id_asignacion,
    asistio
)
VALUES (1, 3, TRUE)
ON CONFLICT (id_clase, id_asignacion)
DO UPDATE SET asistio = EXCLUDED.asistio;

COMMIT;




-- TRANSACCION 3: Registrar bitacora y calificacion

BEGIN;

-- Registrar avance del primer estudiante

INSERT INTO bitacora_avance (
    id_asignacion,
    id_computo,
    temas,
    avances,
    observaciones,
    calificacion,
    fecha_registro
)
VALUES (
    1,
    1,
    'Fundamentos de programacion',
    'Desarrollo de ejercicios practicos',
    'Presenta avances satisfactorios',
    8.50,
    LOCALTIMESTAMP
)
ON CONFLICT (id_asignacion, id_computo)
DO UPDATE SET
    temas = EXCLUDED.temas,
    avances = EXCLUDED.avances,
    observaciones = EXCLUDED.observaciones,
    calificacion = EXCLUDED.calificacion,
    fecha_registro = EXCLUDED.fecha_registro;


-- Registrar avance del segundo estudiante

INSERT INTO bitacora_avance (
    id_asignacion,
    id_computo,
    temas,
    avances,
    observaciones,
    calificacion,
    fecha_registro
)
VALUES (
    2,
    1,
    'Fundamentos de programacion',
    'Resolucion de ejercicios',
    'Necesita reforzar algunos contenidos',
    7.00,
    LOCALTIMESTAMP
)
ON CONFLICT (id_asignacion, id_computo)
DO UPDATE SET
    temas = EXCLUDED.temas,
    avances = EXCLUDED.avances,
    observaciones = EXCLUDED.observaciones,
    calificacion = EXCLUDED.calificacion,
    fecha_registro = EXCLUDED.fecha_registro;

COMMIT;
