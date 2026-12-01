
-- Sistema de Gestion del PERA
-- Equipo 6 - Bases de Datos II
-- Creacion de funciones


-- FUNCION 1: Evaluar el CUM


CREATE OR REPLACE FUNCTION fn_evaluar_cum(
    p_cum NUMERIC
)
RETURNS VARCHAR
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN

    IF p_cum IS NULL THEN
        RETURN 'PENDIENTE DE EVALUACION';

    ELSIF p_cum < 0 OR p_cum > 10 THEN
        RETURN 'CUM INVALIDO';

    ELSIF p_cum < 6.00 THEN
        RETURN 'NO ELEGIBLE';

    ELSIF p_cum < 7.00 THEN
        RETURN 'CANDIDATO';

    ELSE
        RETURN 'NO REQUIERE PERA';

    END IF;

END;
$$;



-- FUNCION 2: Calcular unidades valorativas


CREATE OR REPLACE FUNCTION fn_calcular_uv(
    p_cum NUMERIC
)
RETURNS SMALLINT
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN

    IF p_cum BETWEEN 6.00 AND 6.33 THEN
        RETURN 16;

    ELSIF p_cum BETWEEN 6.34 AND 6.66 THEN
        RETURN 12;

    ELSIF p_cum BETWEEN 6.67 AND 6.99 THEN
        RETURN 8;

    ELSE
        RETURN NULL;

    END IF;

END;
$$;




-- FUNCION 3: Calcular porcentaje de asistencia


CREATE OR REPLACE FUNCTION fn_porcentaje_asistencia(
    p_id_asignacion INTEGER
)
RETURNS NUMERIC
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_total_asistencias BIGINT;
    v_asistencias_positivas BIGINT;
BEGIN

    IF NOT EXISTS (
        SELECT 1
        FROM asignacion_academica
        WHERE id_asignacion = p_id_asignacion
    ) THEN

        RAISE EXCEPTION
            'La asignacion academica no existe';

    END IF;

    SELECT
        COUNT(*),
        COUNT(*) FILTER (WHERE asistio = TRUE)
    INTO
        v_total_asistencias,
        v_asistencias_positivas
    FROM asistencia
    WHERE id_asignacion = p_id_asignacion;

    IF v_total_asistencias = 0 THEN
        RETURN NULL;
    END IF;

    RETURN ROUND(
        v_asistencias_positivas * 100.0
        / v_total_asistencias,
        2
    );

END;
$$;
