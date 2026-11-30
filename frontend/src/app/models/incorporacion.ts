import { Estudiante } from './expediente';

// Estados de incorporacion al PERA

export type EstadoIncorporacion =

    'PENDIENTE' |
    'INCORPORADO' |
    'NO_ELEGIBLE';

// Modelo de incorporacion

export interface Incorporacion {

    id: number;

    estudiante: Estudiante;

    ciclo: string | null;

    uvRequeridas: number;

    estado: EstadoIncorporacion;

    expedienteVerificado: boolean;

    requisitosVerificados: boolean;

    fechaConfirmacion: string | null;

    observaciones: string;

}