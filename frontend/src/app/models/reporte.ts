// Tipos de reportes disponibles

export type TipoReporte =
    'GENERAL' |
    'CANDIDATOS' |
    'INCORPORACIONES' |
    'GRUPOS' |
    'COMUNICACIONES' |
    'RENDIMIENTO';

// Indicadores generales

export interface IndicadoresReporte {

    expedientes: number;
    candidatos: number;
    incorporados: number;
    pendientes: number;
    noElegibles: number;
    grupos: number;
    docentes: number;
    asignados: number;
    sinGrupo: number;
    avisosPublicados: number;
    temariosPublicados: number;

}

// Distribucion por CUM

export interface RangoCum {

    rango: string;
    uv: number;
    cantidad: number;

}

// Estadisticas por grupo

export interface ReporteGrupo {

    numero: number;
    ciclo: string;
    docente: string;
    estudiantes: number;

}

// Modelo de un reporte exportable

export interface DatosReporte {

    titulo: string;
    encabezados: string[];
    filas: (string | number)[][];

}