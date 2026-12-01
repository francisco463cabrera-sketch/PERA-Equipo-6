export type EstadoTemario = 'BORRADOR' | 'PUBLICADO';
export interface Temario {
    id: number;
    titulo: string;
    idGrupo: number;
    numeroGrupo: number;
    idCoordinador: number;
    ciclo: string;
    descripcion: string | null;
    nombreArchivo: string;
    tamano: number | null;
    urlArchivo: string;
    estado: EstadoTemario;
    fechaCreacion: string | null;
    fechaPublicacion: string | null;
}
