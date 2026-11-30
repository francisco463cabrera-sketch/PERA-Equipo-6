
import { Injectable } from '@angular/core';

import { ExpedientesService } from './expedientes';

import {
    Incorporacion,
    EstadoIncorporacion
} from '../models/incorporacion';

@Injectable({

    providedIn: 'root'

})

export class IncorporacionesService {

    // Datos provisionales de incorporaciones

    private incorporaciones: Incorporacion[] = [];

    constructor(

        private expedientesService: ExpedientesService

    ) {

        this.cargarCandidatos();

    }

    // Cargar candidatos desde expedientes

    private cargarCandidatos(): void {

        const candidatos =
            this.expedientesService.obtenerCandidatos();

        for (const estudiante of candidatos) {

            const uv = this.expedientesService
                .calcularUV(estudiante.cum);

            if (uv !== null) {

                this.incorporaciones.push({

                    id: estudiante.id,

                    estudiante: estudiante,

                    ciclo: null,

                    uvRequeridas: uv,

                    estado: 'PENDIENTE',

                    expedienteVerificado: false,

                    requisitosVerificados: false,

                    fechaConfirmacion: null,

                    observaciones: ''

                });

            }

        }

    }

    // Obtener todas las incorporaciones

    obtenerIncorporaciones(): Incorporacion[] {

        return this.incorporaciones;

    }

    // Obtener incorporaciones por estado

    obtenerPorEstado(
        estado: EstadoIncorporacion
    ): Incorporacion[] {

        return this.incorporaciones.filter(

            incorporacion =>
                incorporacion.estado === estado

        );

    }

    // Obtener estudiantes incorporados

    obtenerIncorporados(): Incorporacion[] {

        return this.obtenerPorEstado('INCORPORADO');

    }

    // Confirmar incorporacion

    confirmarIncorporacion(

        id: number,

        ciclo: string,

        expedienteVerificado: boolean,

        requisitosVerificados: boolean,

        observaciones: string

    ): boolean {

        const incorporacion =
            this.incorporaciones.find(

                registro => registro.id === id

            );

        if (!incorporacion) {

            return false;

        }

        if (incorporacion.estado !== 'PENDIENTE') {

            return false;

        }

        if (!ciclo.trim()) {

            return false;

        }

        if (
            !expedienteVerificado
            || !requisitosVerificados
        ) {

            return false;

        }

        // Comprobar nuevamente la elegibilidad

        if (
            !this.expedientesService.esCandidato(
                incorporacion.estudiante
            )
        ) {

            return false;

        }

        // Actualizar la incorporacion

        incorporacion.ciclo = ciclo;

        incorporacion.estado = 'INCORPORADO';

        incorporacion.expedienteVerificado = true;

        incorporacion.requisitosVerificados = true;

        incorporacion.fechaConfirmacion =
            new Date().toISOString();

        incorporacion.observaciones =
            observaciones.trim();

        return true;

    }

    // Registrar como no elegible

    marcarNoElegible(

        id: number,

        observaciones: string

    ): boolean {

        const incorporacion =
            this.incorporaciones.find(

                registro => registro.id === id

            );

        if (!incorporacion) {

            return false;

        }

        if (incorporacion.estado !== 'PENDIENTE') {

            return false;

        }

        if (!observaciones.trim()) {

            return false;

        }

        incorporacion.estado = 'NO_ELEGIBLE';

        incorporacion.observaciones =
            observaciones.trim();

        return true;

    }

}
