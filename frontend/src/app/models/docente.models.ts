
// Modelos del módulo del docente tutor.
// Los temarios y cómputos reutilizan los modelos del estudiante,
// porque son los mismos registros vistos desde otro rol.

import { EstadoConsulta } from './estudiante.models';

export interface PerfilDocente {
    idGrupo: number;
    nombre: string;
    correo: string;
    telefono: string | null;
    numeroGrupo: number;
    ciclo: string;
}

// Grupo activo del docente

export interface GrupoDocente {
    id: number;
    numero: number;
    ciclo: string;
    estudiantes: number;
}

// Estudiante incorporado al grupo del docente

export interface EstudianteGrupo {
    id: number;
    nombre: string;
    carnet: string;
    correo: string;
    telefono: string | null;
    cum: number | null;
    uv: number | null;
}

// Clase impartida dentro de un cómputo

export interface ClaseGrupo {
    id: number;
    idComputo: number;
    fecha: string;
    horaInicio: string;
    horaFin: string;
}

// Asistencia de un estudiante a una clase

export interface RegistroAsistencia {
    idClase: number;
    idEstudiante: number;
    asistio: boolean;
}

// Bitácora de un estudiante en un cómputo

export interface BitacoraEstudiante {
    idComputo: number;
    idEstudiante: number;
    temas: string;
    avances: string;
    observaciones: string | null;
    calificacion: number | null;
}

// Horario que el docente publica para consultas

export interface DisponibilidadDocente {
    id: number;
    fecha: string;
    horaInicio: string;
    horaFin: string;
    reservada: boolean;
}

// Consulta agendada por un estudiante del grupo

export interface ConsultaDocente {
    id: number;
    idDisponibilidad: number;
    idEstudiante: number;
    nombreEstudiante: string;
    motivo: string;
    estado: EstadoConsulta;
    fecha: string;
    horaInicio: string;
    horaFin: string;
}

// Resultado del conteo de asistencia

export interface ResumenAsistencia {
    asistidas: number;
    total: number;
    porcentaje: number | null;
}
