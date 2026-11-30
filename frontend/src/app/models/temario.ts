// Estados del temario

export type EstadoTemario =
    'BORRADOR' |
    'PUBLICADO';

// Modelo del temario academico

export interface Temario {

    id: number;

    titulo: string;

    descripcion: string;

    ciclo: string;

    archivo: File;

    nombreArchivo: string;

    tamano: number;

    urlArchivo: string;

    estado: EstadoTemario;

    fechaCreacion: string;

    fechaPublicacion: string | null;

}