// Modelo de una asignatura cursada

export interface Materia {

    ciclo: string;
    codigo: string;
    nombre: string;
    matricula: number;
    uv: number;
    um: number;
    tipo: string;
    nota: number;
    estado: string;

}

// Modelo de un expediente academico

export interface Estudiante {

    id: number;
    carnet: string;
    nombre: string;
    carrera: string;
    estado: string;
    plan: number;
    modalidad: string;
    cum: number;
    promedio: number;
    avance: number;
    cursadas: number;
    aprobadas: number;
    reprobadas: number;
    uv: number;
    um: number;
    archivo: string;
    materias: Materia[];
    advertencia?: string;

}