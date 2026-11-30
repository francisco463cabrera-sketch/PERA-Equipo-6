
import { Injectable } from '@angular/core';

import { Grupo, DocenteTutor } from '../models/grupo';

import { Incorporacion } from '../models/incorporacion';

import {
    IncorporacionesService
} from './incorporaciones';

@Injectable({
    providedIn: 'root'
})

export class GruposService {

    // Docentes provisionales

    private docentes: DocenteTutor[] = [

        {
            id: 1,
            nombre: 'Ing. Carlos Martínez',
            correo: 'carlos.martinez@ues.edu.sv'
        },

        {
            id: 2,
            nombre: 'Ing. Ana Hernández',
            correo: 'ana.hernandez@ues.edu.sv'
        },

        {
            id: 3,
            nombre: 'Ing. José Ramírez',
            correo: 'jose.ramirez@ues.edu.sv'
        }

    ];

    // Grupos provisionales

    private grupos: Grupo[] = [

        {
            id: 1,
            numero: 1,
            ciclo: 'II-2026',
            idDocente: 1,
            estudiantes: []
        },

        {
            id: 2,
            numero: 2,
            ciclo: 'II-2026',
            idDocente: 2,
            estudiantes: []
        }

    ];

    private siguienteId: number = 3;

    // Inyeccion del servicio de incorporaciones

    constructor(
        private incorporacionesService:
            IncorporacionesService
    ) {}

    // Obtener docentes

    obtenerDocentes(): DocenteTutor[] {

        return this.docentes;

    }

    // Obtener grupos

    obtenerGrupos(): Grupo[] {

        return this.grupos;

    }

    // Obtener docente por ID

    obtenerDocente(
        id: number
    ): DocenteTutor | undefined {

        return this.docentes.find(
            docente => docente.id === id
        );

    }

    // Obtener estudiantes incorporados

    obtenerIncorporados(): Incorporacion[] {

        return this.incorporacionesService
            .obtenerIncorporados();

    }

    // Obtener integrantes de un grupo

    obtenerIntegrantes(
        idGrupo: number
    ): Incorporacion[] {

        const grupo = this.grupos.find(
            g => g.id === idGrupo
        );

        if (!grupo) {

            return [];

        }

        return this.obtenerIncorporados().filter(
            registro =>
                grupo.estudiantes.includes(registro.id)
        );

    }

    // Obtener estudiantes sin grupo

    obtenerSinGrupo(): Incorporacion[] {

        return this.obtenerIncorporados().filter(
            registro => {

                const asignado = this.grupos.some(
                    grupo =>
                        grupo.ciclo === registro.ciclo
                        &&
                        grupo.estudiantes.includes(
                            registro.id
                        )
                );

                return !asignado;

            }
        );

    }

    // Obtener estudiantes disponibles
    // para un grupo especifico

    obtenerDisponibles(
        idGrupo: number
    ): Incorporacion[] {

        const grupo = this.grupos.find(
            g => g.id === idGrupo
        );

        if (!grupo) {

            return [];

        }

        return this.obtenerSinGrupo().filter(
            registro =>
                registro.ciclo === grupo.ciclo
        );

    }

    // Crear grupo

    crearGrupo(
        numero: number,
        ciclo: string,
        idDocente: number
    ): boolean {

        if (
            !Number.isInteger(numero)
            || numero <= 0
            || !/^(I|II)-\d{4}$/.test(ciclo)
            || !this.obtenerDocente(idDocente)
        ) {

            return false;

        }

        const existe = this.grupos.some(
            grupo =>
                grupo.numero === numero
                &&
                grupo.ciclo === ciclo
        );

        if (existe) {

            return false;

        }

        this.grupos.push({

            id: this.siguienteId++,

            numero: numero,

            ciclo: ciclo,

            idDocente: idDocente,

            estudiantes: []

        });

        return true;

    }

    // Editar grupo

    editarGrupo(
        id: number,
        numero: number,
        ciclo: string,
        idDocente: number
    ): boolean {

        const grupo = this.grupos.find(
            g => g.id === id
        );

        if (!grupo) {

            return false;

        }

        if (
            !Number.isInteger(numero)
            || numero <= 0
            || !/^(I|II)-\d{4}$/.test(ciclo)
            || !this.obtenerDocente(idDocente)
        ) {

            return false;

        }

        // No cambiar ciclo si tiene estudiantes

        if (
            grupo.estudiantes.length > 0
            &&
            grupo.ciclo !== ciclo
        ) {

            return false;

        }

        const duplicado = this.grupos.some(
            g =>
                g.id !== id
                &&
                g.numero === numero
                &&
                g.ciclo === ciclo
        );

        if (duplicado) {

            return false;

        }

        grupo.numero = numero;

        grupo.ciclo = ciclo;

        grupo.idDocente = idDocente;

        return true;

    }

    // Eliminar grupo

    eliminarGrupo(id: number): boolean {

        const grupo = this.grupos.find(
            g => g.id === id
        );

        if (!grupo) {

            return false;

        }

        if (grupo.estudiantes.length > 0) {

            return false;

        }

        this.grupos = this.grupos.filter(
            g => g.id !== id
        );

        return true;

    }

    // Asignar estudiante

    asignarEstudiante(
        idGrupo: number,
        idIncorporacion: number
    ): boolean {

        const grupo = this.grupos.find(
            g => g.id === idGrupo
        );

        if (!grupo) {

            return false;

        }

        const estudiante = this.obtenerDisponibles(
            idGrupo
        ).find(
            registro => registro.id === idIncorporacion
        );

        if (!estudiante) {

            return false;

        }

        grupo.estudiantes.push(idIncorporacion);

        return true;

    }

    // Retirar estudiante

    retirarEstudiante(
        idGrupo: number,
        idIncorporacion: number
    ): boolean {

        const grupo = this.grupos.find(
            g => g.id === idGrupo
        );

        if (
            !grupo
            ||
            !grupo.estudiantes.includes(idIncorporacion)
        ) {

            return false;

        }

        grupo.estudiantes = grupo.estudiantes.filter(
            id => id !== idIncorporacion
        );

        return true;

    }

}
