-- Procedimiento 1: Registrar egresado y expediente

CREATE OR REPLACE PROCEDURE sp_registrar_egresado(
    p_nombre VARCHAR,
    p_correo VARCHAR,
    p_telefono VARCHAR,
    p_clave_hash TEXT,
    p_carnet VARCHAR,
    p_archivo_record TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_usuario INTEGER;
    v_id_egresado INTEGER;
BEGIN

    IF TRIM(p_nombre) = '' OR p_nombre IS NULL THEN
        RAISE EXCEPTION 'El nombre es obligatorio';
    END IF;

    IF TRIM(p_correo) = '' OR p_correo IS NULL THEN
        RAISE EXCEPTION 'El correo es obligatorio';
    END IF;

    IF TRIM(p_carnet) = '' OR p_carnet IS NULL THEN
        RAISE EXCEPTION 'El carnet es obligatorio';
    END IF;

    IF p_clave_hash IS NULL OR TRIM(p_clave_hash) = '' THEN
        RAISE EXCEPTION 'La clave cifrada es obligatoria';
    END IF;

    IF p_archivo_record IS NULL
       OR LOWER(TRIM(p_archivo_record)) NOT LIKE '_%.pdf' THEN
        RAISE EXCEPTION 'El expediente debe ser un archivo PDF';
    END IF;

    INSERT INTO usuario (
        nombre,
        correo,
        telefono,
        clave_hash,
        rol,
        activo
    )
    VALUES (
        TRIM(p_nombre),
        LOWER(TRIM(p_correo)),
        p_telefono,
        p_clave_hash,
        'ESTUDIANTE',
        TRUE
    )
    RETURNING id_usuario INTO v_id_usuario;

    INSERT INTO egresado (
        id_usuario,
        carnet
    )
    VALUES (
        v_id_usuario,
        UPPER(TRIM(p_carnet))
    )
    RETURNING id_egresado INTO v_id_egresado;

    INSERT INTO expediente (
        id_egresado,
        cum,
        uv_requeridas,
        archivo_record,
        fecha_registro
    )
    VALUES (
        v_id_egresado,
        NULL,
        NULL,
        TRIM(p_archivo_record),
        CURRENT_DATE
    );

END;
$$;



-- Procedimiento 2: Confirmar incorporacion al PERA

CREATE OR REPLACE PROCEDURE sp_confirmar_incorporacion(
    p_id_incorporacion INTEGER,
    p_id_coordinador INTEGER
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado VARCHAR;
    v_id_usuario INTEGER;
    v_id_aviso INTEGER;
BEGIN

    SELECT ip.estado, e.id_usuario
    INTO v_estado, v_id_usuario
    FROM incorporacion_pera ip
    INNER JOIN egresado e
        ON ip.id_egresado = e.id_egresado
    WHERE ip.id_incorporacion = p_id_incorporacion
    FOR UPDATE OF ip;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'La incorporacion no existe';
    END IF;

    IF v_estado <> 'PENDIENTE' THEN
        RAISE EXCEPTION 'La incorporacion no esta pendiente';
    END IF;

    UPDATE incorporacion_pera
    SET estado = 'INCORPORADO',
        id_coordinador = p_id_coordinador,
        fecha_confirmacion = CURRENT_DATE
    WHERE id_incorporacion = p_id_incorporacion;

    INSERT INTO aviso (
        id_coordinador,
        titulo,
        contenido,
        tipo,
        fecha_emision,
        publicado
    )
    VALUES (
        p_id_coordinador,
        'Confirmacion de incorporacion',
        'Su incorporacion al programa PERA ha sido confirmada.',
        'INCORPORACION',
        NULL,
        FALSE
    )
    RETURNING id_aviso INTO v_id_aviso;

    INSERT INTO aviso_destinatario (
        id_aviso,
        id_usuario,
        fecha_lectura
    )
    VALUES (
        v_id_aviso,
        v_id_usuario,
        NULL
    );

    UPDATE aviso
    SET publicado = TRUE,
        fecha_emision = LOCALTIMESTAMP
    WHERE id_aviso = v_id_aviso;

END;
$$;



-- Procedimiento 3: Asignar estudiante a un grupo PERA

CREATE OR REPLACE PROCEDURE sp_asignar_estudiante(
    p_id_incorporacion INTEGER,
    p_id_grupo INTEGER
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado VARCHAR;
    v_ciclo_incorporacion VARCHAR;
    v_ciclo_grupo VARCHAR;
    v_grupo_activo BOOLEAN;

BEGIN

    -- Verificar la incorporacion del estudiante

    SELECT estado, ciclo
    INTO v_estado, v_ciclo_incorporacion
    FROM incorporacion_pera
    WHERE id_incorporacion = p_id_incorporacion
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'La incorporacion no existe';
    END IF;

    -- Verificar que el estudiante este incorporado

    IF v_estado <> 'INCORPORADO' THEN
        RAISE EXCEPTION
            'El estudiante no esta incorporado al PERA';
    END IF;

    -- Verificar la existencia del grupo

    SELECT ciclo, activo
    INTO v_ciclo_grupo, v_grupo_activo
    FROM grupo_pera
    WHERE id_grupo = p_id_grupo
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'El grupo no existe';
    END IF;

    -- Verificar que el grupo este activo

    IF v_grupo_activo = FALSE THEN
        RAISE EXCEPTION 'El grupo no esta activo';
    END IF;

    -- Verificar que ambos ciclos coincidan

    IF v_ciclo_incorporacion <> v_ciclo_grupo THEN
        RAISE EXCEPTION
            'El ciclo de incorporacion no coincide con el grupo';
    END IF;

    -- Evitar asignaciones activas duplicadas

    IF EXISTS (
        SELECT 1
        FROM asignacion_academica
        WHERE id_incorporacion = p_id_incorporacion
        AND activa = TRUE
    ) THEN
        RAISE EXCEPTION
            'El estudiante ya tiene un grupo asignado';
    END IF;

    -- Registrar la asignacion academica

    INSERT INTO asignacion_academica (
        id_incorporacion,
        id_grupo,
        fecha_asignacion,
        activa
    )
    VALUES (
        p_id_incorporacion,
        p_id_grupo,
        CURRENT_DATE,
        TRUE
    );

END;
$$;
