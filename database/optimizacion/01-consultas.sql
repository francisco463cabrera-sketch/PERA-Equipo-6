-- Sistema de Gestion del PERA
-- Equipo 6 - Bases de Datos II
-- Consultas para optimizacion

-- Consulta 1: Filtrar expedientes por CUM

SELECT *
FROM expediente
WHERE cum >= 6.00
AND cum < 7.00;

-- Consulta 2: Filtrar incorporaciones

SELECT *
FROM incorporacion_pera
WHERE ciclo = 'II-2026'
AND estado = 'INCORPORADO';

-- Consulta 3: Buscar usuario por nombre

SELECT *
FROM usuario
WHERE nombre = 'Egresado Prueba 10';