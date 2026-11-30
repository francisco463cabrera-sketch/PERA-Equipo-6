


import { Component } from '@angular/core';

import { FormsModule } from '@angular/forms';

import { RouterLink } from '@angular/router';

import { DatePipe } from '@angular/common';

import {

    Incorporacion,
    EstadoIncorporacion

} from '../../../models/incorporacion';

import {
    IncorporacionesService
} from '../../../services/incorporaciones';

import {
    ExpedientesService
} from '../../../services/expedientes';

@Component({

    selector: 'app-incorporaciones',

    imports: [

        FormsModule,

        RouterLink,

        DatePipe

    ],

    templateUrl: './incorporaciones.html',

    styleUrl: './incorporaciones.css'

})

export class Incorporaciones {

    // Variables de los filtros

    busqueda: string = '';

    filtro: string = 'todos';

    // Mensajes

    mensaje: string = '';

    tipoMensaje: string = '';

    // Incorporacion seleccionada

    incorporacionSeleccionada: Incorporacion | null = null;

    // Variables del formulario

    cicloSeleccionado: string = '';

    expedienteVerificado: boolean = false;

    requisitosVerificados: boolean = false;

    observaciones: string = '';

    // Ciclos disponibles de demostracion

    ciclos: string[] = [

        'II-2026',

        'I-2027',

        'II-2027'

    ];

    // Tarjetas de resumen

    tarjetas: {

        titulo: string;

        estado: EstadoIncorporacion;

        icono: string;

    }[] = [

        {

            titulo: 'Incorporaciones pendientes',

            estado: 'PENDIENTE',

            icono: 'bi-clock-history'

        },

        {

            titulo: 'Estudiantes incorporados',

            estado: 'INCORPORADO',

            icono: 'bi-person-check'

        },

        {

            titulo: 'Estudiantes no elegibles',

            estado: 'NO_ELEGIBLE',

            icono: 'bi-person-x'

        }

    ];

    // Inyeccion de servicios

    constructor(

        private incorporacionesService:
            IncorporacionesService,

        private expedientesService:
            ExpedientesService

    ) {}

    // Obtener incorporaciones

    get incorporaciones(): Incorporacion[] {

        return this.incorporacionesService
            .obtenerIncorporaciones();

    }

    // Contar incorporaciones por estado

    contarEstado(estado: EstadoIncorporacion): number {

        return this.incorporacionesService
            .obtenerPorEstado(estado).length;

    }

    // Convertir estados a texto

    textoEstado(estado: EstadoIncorporacion): string {

        if (estado === 'PENDIENTE') {

            return 'Pendiente';

        }

        if (estado === 'INCORPORADO') {

            return 'Incorporado';

        }

        return 'No elegible';

    }

    // Seleccionar tarjeta de estado

    seleccionarEstado(estado: EstadoIncorporacion): void {

        if (this.filtro === estado) {

            this.filtro = 'todos';

        } else {

            this.filtro = estado;

        }

    }

    // Buscar y filtrar incorporaciones

    get incorporacionesFiltradas(): Incorporacion[] {

        const texto = this.expedientesService
            .normalizar(this.busqueda);

        return this.incorporaciones.filter(registro => {

            const nombre = this.expedientesService

                .normalizar(registro.estudiante.nombre);

            const carnet = this.expedientesService

                .normalizar(registro.estudiante.carnet);

            const coincideBusqueda =

                nombre.includes(texto)

                ||

                carnet.includes(texto);

            const coincideEstado =

                this.filtro === 'todos'

                ||

                registro.estado === this.filtro;

            return coincideBusqueda && coincideEstado;

        });

    }

    // Limpiar filtros

    limpiarFiltros(): void {

        this.busqueda = '';

        this.filtro = 'todos';

    }

    // Seleccionar una incorporacion

    seleccionarIncorporacion(

        registro: Incorporacion

    ): void {

        this.incorporacionSeleccionada = registro;

        this.cicloSeleccionado =
            registro.ciclo ?? '';

        this.expedienteVerificado =
            registro.expedienteVerificado;

        this.requisitosVerificados =
            registro.requisitosVerificados;

        this.observaciones =
            registro.observaciones;

        this.cerrarMensaje();

    }

    // Cerrar detalle

    cerrarDetalle(): void {

        this.incorporacionSeleccionada = null;

        this.cicloSeleccionado = '';

        this.expedienteVerificado = false;

        this.requisitosVerificados = false;

        this.observaciones = '';

    }

    // Verificar si puede confirmar

    get puedeConfirmar(): boolean {

        return (

            this.incorporacionSeleccionada !== null

            &&

            this.incorporacionSeleccionada.estado
                === 'PENDIENTE'

            &&

            this.ciclos.includes(this.cicloSeleccionado)

            &&

            this.expedienteVerificado

            &&

            this.requisitosVerificados

        );

    }

    // Confirmar incorporacion

    confirmarIncorporacion(): void {

        if (
            !this.puedeConfirmar
            || !this.incorporacionSeleccionada
        ) {

            this.mostrarMensaje(

                'Completa todas las verificaciones requeridas.',

                'error'

            );

            return;

        }

        const confirmado = window.confirm(

            '¿Deseas confirmar la incorporación de '

            + this.incorporacionSeleccionada.estudiante.nombre

            + ' al PERA?'

        );

        if (!confirmado) {

            return;

        }

        const resultado =
            this.incorporacionesService
                .confirmarIncorporacion(

                    this.incorporacionSeleccionada.id,

                    this.cicloSeleccionado,

                    this.expedienteVerificado,

                    this.requisitosVerificados,

                    this.observaciones

                );

        if (resultado) {

            this.mostrarMensaje(

                'La incorporación fue registrada correctamente.',

                'exito'

            );

            this.cerrarDetalle();

            this.filtro = 'todos';

        } else {

            this.mostrarMensaje(

                'No fue posible confirmar la incorporación.',

                'error'

            );

        }

    }

    // Registrar como no elegible

    marcarNoElegible(): void {

        if (
            !this.incorporacionSeleccionada
            || !this.observaciones.trim()
        ) {

            this.mostrarMensaje(

                'Debes escribir una justificación.',

                'error'

            );

            return;

        }

        const confirmado = window.confirm(

            '¿Deseas registrar al estudiante como no elegible?'

        );

        if (!confirmado) {

            return;

        }

        const resultado =
            this.incorporacionesService
                .marcarNoElegible(

                    this.incorporacionSeleccionada.id,

                    this.observaciones

                );

        if (resultado) {

            this.mostrarMensaje(

                'La evaluación fue registrada correctamente.',

                'exito'

            );

            this.cerrarDetalle();

            this.filtro = 'todos';

        } else {

            this.mostrarMensaje(

                'No fue posible registrar la evaluación.',

                'error'

            );

        }

    }

    // Mostrar mensaje

    mostrarMensaje(

        mensaje: string,

        tipo: string

    ): void {

        this.mensaje = mensaje;

        this.tipoMensaje = tipo;

    }

    // Cerrar mensaje

    cerrarMensaje(): void {

        this.mensaje = '';

        this.tipoMensaje = '';

    }

}
