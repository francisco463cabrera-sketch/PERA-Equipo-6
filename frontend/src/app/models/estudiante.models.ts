
// Modelos del módulo del estudiante.
// Los nombres siguen el diccionario de datos del documento de requisitos (v3).

export type EstadoIncorporacion = 'PENDIENTE' | 'INCORPORADO' | 'NO_ELEGIBLE';

export type TipoAviso = 'GENERAL' | 'DIRIGIDO' | 'INCORPORACION';

export type EstadoConsulta = 'AGENDADA' | 'CANCELADA' | 'REALIZADA';

export interface PerfilEstudiante {
    nombre: string;
    carnet: string;
    correo: string;
    telefono: string | null;
    cum: number | null;
}

export interface Incorporacion {
    ciclo: string;
    estado: EstadoIncorporacion;
    fechaConfirmacion: string | null;
}

export interface Tutor {
    nombre: string;
    correo: string;
    numeroGrupo: number;
}

export interface Aviso {
    id: number;
    titulo: string;
    contenido: string;
    tipo: TipoAviso;
    fechaEmision: string;
    remitente: string;
    leido: boolean;
}

export interface Disponibilidad {
    id: number;
    fecha: string;
    horaInicio: string;
    horaFin: string;
    reservada: boolean;
}

export interface Consulta {
    id: number;
    idDisponibilidad: number;
    motivo: string;
    estado: EstadoConsulta;
    fechaReserva: string;
    fecha: string;
    horaInicio: string;
    horaFin: string;
}

export interface Computo {
    id: number;
    numero: number;
    fechaInicio: string;
    fechaFin: string;
}

export interface ClaseAsistencia {
    id: number;
    idComputo: number;
    fecha: string;
    horaInicio: string;
    horaFin: string;
    asistio: boolean;
}

export interface Bitacora {
    idComputo: number;
    temas: string;
    avances: string;
    observaciones: string | null;
    calificacion: number | null;
}

export interface Temario {
    id: number;
    titulo: string;
    fechaPublicacion: string;
}

export interface DatosRegistro {
    nombre: string;
    carnet: string;
    correo: string;
    telefono: string;
    contrasena: string;
    recordPdf: File;
}
