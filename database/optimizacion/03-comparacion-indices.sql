-- Sistema de Gestion del PERA
-- Equipo 6 - Bases de Datos II
-- Comparacion de rendimiento con y sin indice

BEGIN;

CREATE TEMP TABLE expediente_optimizacion
(
    id_expediente INTEGER,
    cum NUMERIC(4,2)
);

-- Generar 100000 registros simulados

INSERT INTO expediente_optimizacion
SELECT
    i,
    ROUND((RANDOM() * 10)::NUMERIC, 2)
FROM generate_series(1, 100000) AS serie(i);

ANALYZE expediente_optimizacion;

-- Consulta sin indice

EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM expediente_optimizacion
WHERE cum = 6.33;

-- Crear indice de prueba

CREATE INDEX idx_prueba_cum
ON expediente_optimizacion(cum);

ANALYZE expediente_optimizacion;

-- Consulta con indice

EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM expediente_optimizacion
WHERE cum = 6.33;

ROLLBACK;