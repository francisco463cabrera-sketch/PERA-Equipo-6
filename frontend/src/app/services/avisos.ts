


import { Injectable } from '@angular/core';

import {
    Aviso,
    TipoAviso,
    EstadoAviso,
    TipoDestinatario
} from '../models/aviso';

import { ExpedientesService } from './expedientes';

import { GruposService } from './grupos';

@Injectable({

    providedIn: 'root'

})

export class AvisosService {

    // Avisos provisionales

    private avisos: Aviso[] = [

        {
            id: 1,
            titulo: 'Inicio de actividades PERA',
            contenido: 'Se informa a los estudiantes sobre el inicio de las actividades académicas del programa PERA.',
            tipo: 'GENERAL',
            estado: 'PUBLICADO',
            tipoDestinatario: 'TODOS',
            idDestinatario: null,
            destinatarios: [1, 2],
            remitente: 'Coordinación de carrera',
            fechaCreacion: '2026-11-29T08:00:00',
            fechaEmision: '2026-11-29T09:00:00'
        },

        {
            id: 2,
            titulo: 'Entrega de documentación',
            contenido: 'Se solicita a los estudiantes revisar que sus expedientes académicos estén completos.',
            tipo: 'GENERAL',
            estado: 'PUBLICADO',
            tipoDestinatario: 'TODOS',
            idDestinatario: null,
            destinatarios: [1, 2],
            remitente: 'Coordinación de carrera',
            fechaCreacion: '2026-11-28T08:00:00',
            fechaEmision: '2026-11-28T10:00:00'
        },

        {
            id: 3,
            titulo: 'Reunión informativa',
            contenido: 'Se realizará una reunión informativa sobre el desarrollo del programa PERA.',
            tipo: 'GENERAL',
            estado: 'BORRADOR',
            tipoDestinatario: 'TODOS',
            idDestinatario: null,
            destinatarios: [],
            remitente: 'Coordinación de carrera',
            fechaCreacion: '2026-11-29T10:00:00',
            fechaEmision: null
        }

    ];

    private siguienteId: number = 4;

    constructor(

        private expedientesService: ExpedientesService,

        private gruposService: GruposService

    ) {}

    // Obtener todos los avisos

    obtenerAvisos(): Aviso[] {

        return this.avisos;

    }

    // Obtener avisos por estado

    obtenerPorEstado(estado: EstadoAviso): Aviso[] {

        return this.avisos.filter(

            aviso => aviso.estado === estado

        );

    }

    // Obtener los identificadores de destinatarios

    obtenerDestinatarios(
        tipo: TipoDestinatario,
        id: number | null
    ): number[] {

        if (tipo === 'TODOS') {

            return this.expedientesService
                .obtenerEstudiantes()
                .map(estudiante => estudiante.id);

        }

        if (tipo === 'GRUPO' && id !== null) {

            return this.gruposService
                .obtenerIntegrantes(id)
                .map(registro => registro.estudiante.id);

        }

        if (tipo === 'ESTUDIANTE' && id !== null) {

            const estudiante =
                this.expedientesService
                    .obtenerEstudiante(id);

            return estudiante ? [estudiante.id] : [];

        }

        return [];

    }

    // Validar los datos del aviso

    private validarAviso(
        titulo: string,
        contenido: string,
        tipo: TipoAviso,
        tipoDestinatario: TipoDestinatario,
        idDestinatario: number | null
    ): boolean {

        if (
            !titulo.trim()
            || !contenido.trim()
            || titulo.trim().length > 120
            || contenido.trim().length > 2000
        ) {

            return false;

        }

        if (tipo === 'GENERAL') {

            return tipoDestinatario === 'TODOS'
                && idDestinatario === null;

        }

        if (tipo !== 'DIRIGIDO') {

            return false;

        }

        if (idDestinatario === null) {

            return false;

        }

        if (tipoDestinatario === 'GRUPO') {

            return this.gruposService
                .obtenerGrupos()
                .some(grupo => grupo.id === idDestinatario);

        }

        if (tipoDestinatario === 'ESTUDIANTE') {

            return this.expedientesService
                .obtenerEstudiante(idDestinatario)
                !== undefined;

        }

        return false;

    }

    // Crear un aviso en borrador

    crearAviso(
        titulo: string,
        contenido: string,
        tipo: TipoAviso,
        tipoDestinatario: TipoDestinatario,
        idDestinatario: number | null
    ): number | null {

        if (!this.validarAviso(
            titulo,
            contenido,
            tipo,
            tipoDestinatario,
            idDestinatario
        )) {

            return null;

        }

        const id = this.siguienteId++;

        this.avisos.unshift({

            id: id,

            titulo: titulo.trim(),

            contenido: contenido.trim(),

            tipo: tipo,

            estado: 'BORRADOR',

            tipoDestinatario: tipoDestinatario,

            idDestinatario: idDestinatario,

            destinatarios: [],

            remitente: 'Coordinación de carrera',

            fechaCreacion: new Date().toISOString(),

            fechaEmision: null

        });

        return id;

    }

    // Editar un aviso en borrador

    editarAviso(
        id: number,
        titulo: string,
        contenido: string,
        tipo: TipoAviso,
        tipoDestinatario: TipoDestinatario,
        idDestinatario: number | null
    ): boolean {

        const aviso = this.avisos.find(
            a => a.id === id
        );

        if (!aviso || aviso.estado !== 'BORRADOR') {

            return false;

        }

        if (!this.validarAviso(
            titulo,
            contenido,
            tipo,
            tipoDestinatario,
            idDestinatario
        )) {

            return false;

        }

        aviso.titulo = titulo.trim();

        aviso.contenido = contenido.trim();

        aviso.tipo = tipo;

        aviso.tipoDestinatario = tipoDestinatario;

        aviso.idDestinatario = idDestinatario;

        return true;

    }

    // Publicar un aviso

    publicarAviso(id: number): boolean {

        const aviso = this.avisos.find(
            a => a.id === id
        );

        if (!aviso || aviso.estado !== 'BORRADOR') {

            return false;

        }

        const destinatarios = this.obtenerDestinatarios(

            aviso.tipoDestinatario,

            aviso.idDestinatario

        );

        if (destinatarios.length === 0) {

            return false;

        }

        aviso.destinatarios = [...destinatarios];

        aviso.estado = 'PUBLICADO';

        aviso.fechaEmision = new Date().toISOString();

        return true;

    }

    // Eliminar un borrador

    eliminarAviso(id: number): boolean {

        const aviso = this.avisos.find(
            a => a.id === id
        );

        if (!aviso || aviso.estado !== 'BORRADOR') {

            return false;

        }

        this.avisos = this.avisos.filter(
            a => a.id !== id
        );

        return true;

    }

}
