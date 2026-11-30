
-- =============================================
-- SISTEMA DE GESTION PERA - EQUIPO 6
-- VISTAS
-- =============================================


-- Vista 1: Expedientes de egresados

CREATE OR REPLACE VIEW vw_expedientes_egresados AS
SELECT
    e.id_egresado,
    u.nombre,
    e.carnet,
    u.correo,
    ex.id_expediente,
    ex.cum,
    ex.uv_requeridas,
    fn_evaluar_cum(ex.cum) AS clasificacion,
    ex.archivo_record,
    ex.fecha_registro
FROM egresado e
INNER JOIN usuario u
    ON e.id_usuario = u.id_usuario
INNER JOIN expediente ex
    ON e.id_egresado = ex.id_egresado;



-- Vista 2: Asignaciones academicas

CREATE OR REPLACE VIEW vw_asignaciones_academicas AS
SELECT
    aa.id_asignacion,
    e.id_egresado,
    estudiante.nombre AS nombre_estudiante,
    e.carnet,
    gp.id_grupo,
    gp.numero_grupo,
    gp.ciclo,
    tutor.nombre AS nombre_tutor,
    aa.fecha_asignacion,
    aa.activa,
    aa.id_incorporacion,
    gp.id_tutor,
    estudiante.id_usuario AS id_usuario_estudiante,
    gp.activo AS grupo_activo
FROM asignacion_academica aa
INNER JOIN incorporacion_pera ip
    ON aa.id_incorporacion = ip.id_incorporacion
INNER JOIN egresado e
    ON ip.id_egresado = e.id_egresado
INNER JOIN usuario estudiante
    ON e.id_usuario = estudiante.id_usuario
INNER JOIN grupo_pera gp
    ON aa.id_grupo = gp.id_grupo
INNER JOIN usuario tutor
    ON gp.id_tutor = tutor.id_usuario;



-- Vista 3: Rendimiento academico

CREATE OR REPLACE VIEW vw_rendimiento_academico AS
SELECT
    ba.id_bitacora,
    aa.id_asignacion,
    ip.id_incorporacion,
    e.id_egresado,
    estudiante.id_usuario AS id_usuario_estudiante,
    estudiante.nombre AS nombre_estudiante,
    e.carnet,
    gp.id_grupo,
    gp.numero_grupo,
    gp.ciclo,
    gp.id_tutor,
    tutor.nombre AS nombre_tutor,
    c.id_computo,
    c.numero AS numero_computo,
    c.fecha_inicio,
    c.fecha_fin,
    ba.temas,
    ba.avances,
    ba.observaciones,
    ba.calificacion,
    ba.fecha_registro,
    aa.activa AS asignacion_activa
FROM bitacora_avance ba
INNER JOIN asignacion_academica aa
    ON ba.id_asignacion = aa.id_asignacion
INNER JOIN incorporacion_pera ip
    ON aa.id_incorporacion = ip.id_incorporacion
INNER JOIN egresado e
    ON ip.id_egresado = e.id_egresado
INNER JOIN usuario estudiante
    ON e.id_usuario = estudiante.id_usuario
INNER JOIN grupo_pera gp
    ON aa.id_grupo = gp.id_grupo
INNER JOIN usuario tutor
    ON gp.id_tutor = tutor.id_usuario
INNER JOIN computo c
    ON ba.id_computo = c.id_computo
    AND c.id_grupo = gp.id_grupo;
