// Modelo del docente tutor

export interface DocenteTutor {

    id: number;
    nombre: string;
    correo: string;

}

// Modelo de grupo PERA

export interface Grupo {

    id: number;
    numero: number;
    ciclo: string;
    idDocente: number;
    estudiantes: number[];

}