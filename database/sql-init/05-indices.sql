
-- Sistema de Gestion del PERA
-- Equipo 6 - Bases de Datos II
-- Creacion de indices


-- 1. Indice para consultar expedientes por CUM

CREATE INDEX IF NOT EXISTS idx_expediente_cum
ON expediente(cum);


-- 2. Indice para consultar materias del expediente

CREATE INDEX IF NOT EXISTS idx_materia_expediente
ON materia_cursada(id_expediente);


-- 3. Indice para filtrar incorporaciones

CREATE INDEX IF NOT EXISTS idx_incorporacion_ciclo_estado
ON incorporacion_pera(ciclo, estado);


-- 4. Indice unico para evitar dos asignaciones activas

CREATE UNIQUE INDEX IF NOT EXISTS idx_asignacion_activa
ON asignacion_academica(id_incorporacion)
WHERE activa = TRUE;


-- 5. Indice unico para evitar reservas duplicadas

CREATE UNIQUE INDEX IF NOT EXISTS idx_consulta_disponibilidad
ON consulta_academica(id_disponibilidad)
WHERE estado IN ('AGENDADA', 'REALIZADA');
