
-- Sistema de Gestion del PERA
-- Equipo 6 - Bases de Datos II
-- Creacion de triggers



-- TRIGGER 1: Actualizar unidades valorativas
-- Regla de integridad RI-03


CREATE OR REPLACE FUNCTION fn_actualizar_uv()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN

    NEW.uv_requeridas := fn_calcular_uv(NEW.cum);

    RETURN NEW;

END;
$$;

CREATE OR REPLACE TRIGGER trg_actualizar_uv
BEFORE INSERT OR UPDATE
ON expediente
FOR EACH ROW
EXECUTE FUNCTION fn_actualizar_uv();




-- TRIGGER 2: Validar incorporacion al PERA
-- Reglas de integridad RI-03 y RI-04


CREATE OR REPLACE FUNCTION fn_validar_incorporacion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_cum NUMERIC(4,2);
    v_uv SMALLINT;
BEGIN

    IF NEW.estado = 'INCORPORADO' THEN

        SELECT cum, uv_requeridas
        INTO v_cum, v_uv
        FROM expediente
        WHERE id_egresado = NEW.id_egresado
        FOR SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'El egresado no tiene un expediente registrado';
        END IF;

        IF v_cum IS NULL THEN
            RAISE EXCEPTION
                'El egresado no tiene un CUM registrado';
        END IF;

        IF v_cum < 6.00 OR v_cum >= 7.00 THEN
            RAISE EXCEPTION
                'El egresado no cumple los requisitos del PERA';
        END IF;

        IF v_uv IS NULL OR v_uv <= 0 THEN
            RAISE EXCEPTION
                'Las unidades valorativas no han sido determinadas';
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM usuario
            WHERE id_usuario = NEW.id_coordinador
            AND rol = 'COORDINADOR'
            AND activo = TRUE
        ) THEN
            RAISE EXCEPTION
                'Debe indicar un coordinador activo y valido';
        END IF;

        IF NEW.fecha_confirmacion IS NULL THEN
            RAISE EXCEPTION
                'Debe registrar la fecha de confirmacion';
        END IF;

    END IF;

    RETURN NEW;

END;
$$;

CREATE OR REPLACE TRIGGER trg_validar_incorporacion
BEFORE INSERT OR UPDATE
ON incorporacion_pera
FOR EACH ROW
EXECUTE FUNCTION fn_validar_incorporacion();



-- TRIGGER 3: Validar registro de asistencias
-- Regla de integridad RI-07

CREATE OR REPLACE FUNCTION fn_validar_asistencia()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_grupo_clase INTEGER;
    v_grupo_asignacion INTEGER;
BEGIN

    SELECT co.id_grupo
    INTO v_grupo_clase
    FROM clase cl
    INNER JOIN computo co
        ON cl.id_computo = co.id_computo
    WHERE cl.id_clase = NEW.id_clase;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'La clase seleccionada no existe';
    END IF;

    SELECT id_grupo
    INTO v_grupo_asignacion
    FROM asignacion_academica
    WHERE id_asignacion = NEW.id_asignacion;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'La asignacion academica no existe';
    END IF;

    IF v_grupo_clase <> v_grupo_asignacion THEN
        RAISE EXCEPTION
            'La clase y la asignacion deben pertenecer al mismo grupo';
    END IF;

    RETURN NEW;

END;
$$;

CREATE OR REPLACE TRIGGER trg_validar_asistencia
BEFORE INSERT OR UPDATE
ON asistencia
FOR EACH ROW
EXECUTE FUNCTION fn_validar_asistencia();
