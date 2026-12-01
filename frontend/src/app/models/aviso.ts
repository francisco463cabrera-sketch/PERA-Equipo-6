// Tipos de avisos

export type TipoAviso =
    'GENERAL' |
    'DIRIGIDO' |
    'INCORPORACION';

// Estados de publicacion

export type EstadoAviso =
    'BORRADOR' |
    'PUBLICADO';

// Tipos de destinatarios

export type TipoDestinatario =
    'TODOS' |
    'GRUPO' |
    'ESTUDIANTE';

// Modelo del aviso

export interface Aviso {

    id: number;

    titulo: string;

    contenido: string;

    tipo: TipoAviso;

    estado: EstadoAviso;

    tipoDestinatario: TipoDestinatario | null;

    idDestinatario: number | null;

    destinatarios: number[];

    remitente: string;

    fechaCreacion: string | null;

    fechaEmision: string | null;

}