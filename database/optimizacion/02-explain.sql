-- Sistema de Gestion del PERA
-- Equipo 6 - Bases de Datos II
-- Analisis de planes de ejecucion

ANALYZE expediente;
ANALYZE incorporacion_pera;
ANALYZE usuario;

-- Plan de ejecucion estimado

EXPLAIN
SELECT *
FROM expediente
WHERE cum >= 6.00
AND cum < 7.00;

-- Plan de ejecucion real

EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM expediente
WHERE cum >= 6.00
AND cum < 7.00;

EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM incorporacion_pera
WHERE ciclo = 'II-2026'
AND estado = 'INCORPORADO';

EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM usuario
WHERE nombre = 'Egresado Prueba 10';