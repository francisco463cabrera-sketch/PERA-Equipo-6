


import { Component, signal }  from '@angular/core';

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

    ocupado = signal(false);
    candidatoId = 0;
    nuevoCiclo = 'II-2026';
    get candidatosDisponibles() { return this.incorporacionesService.candidatos(); }
    get errorCarga() { return this.incorporacionesService.error(); }
    get cargando() { return this.incorporacionesService.cargando(); }
    recargar(): void { this.incorporacionesService.recargar(); }
    formato(valor: number, decimales = 0): string { return Number.isFinite(valor) ? valor.toFixed(decimales) : '—'; }
    crearIncorporacion(): void {
        if (this.ocupado() || !this.candidatoId || !this.nuevoCiclo) return;
        this.ocupado.set(true);
        this.incorporacionesService.crear(Number(this.candidatoId), this.nuevoCiclo).subscribe({
            next: () => { this.ocupado.set(false); this.candidatoId = 0; this.mostrarMensaje('Incorporación pendiente creada.', 'exito'); },
            error: e => { this.ocupado.set(false); this.mostrarMensaje(e.error?.mensaje ?? 'No se pudo crear la incorporación.', 'error'); }
        });
    }
    busqueda: string = '';

    filtro: string = 'todos';

    // Mensajes

    mensaje: string = '';

    tipoMensaje: string = '';

    // Incorporacion seleccionada

    incorporacionSeleccionada: Incorporacion | null = null;

    // Datos académicos consultados desde el expediente al abrir el detalle.
    readonly resumenAcademico = signal<{ avance: number; aprobadas: number } | null>(null);
    readonly cargandoResumen = signal(false);
    private solicitudResumen = 0;

    private cargarResumen(registro: Incorporacion): void {
        const solicitud = ++this.solicitudResumen;
        this.resumenAcademico.set(null);
        this.cargandoResumen.set(true);
        this.expedientesService.obtenerDetalle(registro.estudiante.id).subscribe({
            next: detalle => {
                if (solicitud !== this.solicitudResumen) return;
                this.resumenAcademico.set({ avance: detalle.avance, aprobadas: detalle.aprobadas });
                this.cargandoResumen.set(false);
            },
            error: () => {
                if (solicitud !== this.solicitudResumen) return;
                this.resumenAcademico.set(null);
                this.cargandoResumen.set(false);
            }
        });
    }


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

    ) { this.incorporacionesService.recargar(); }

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
        this.cargarResumen(registro);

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
        ++this.solicitudResumen;
        this.resumenAcademico.set(null);
        this.cargandoResumen.set(false);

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

            !!this.cicloSeleccionado && !this.ocupado()

            &&

            this.expedienteVerificado

            &&

            this.requisitosVerificados

        );

    }

    confirmarIncorporacion(): void {
        const r = this.incorporacionSeleccionada;
        if (!r || !this.puedeConfirmar || this.ocupado()) return;
        if (!window.confirm('¿Confirmar incorporación al PERA?')) return;
        this.ocupado.set(true);
        this.incorporacionesService.confirmarIncorporacion(r.id, r.ciclo ?? '', this.expedienteVerificado, this.requisitosVerificados).subscribe({
            next: () => { this.ocupado.set(false); this.cerrarDetalle(); this.filtro = 'todos'; this.mostrarMensaje('Incorporación confirmada.', 'exito'); },
            error: e => { this.ocupado.set(false); this.mostrarMensaje(e.error?.mensaje ?? e.message ?? 'No se pudo confirmar.', 'error'); }
        });
    }
    marcarNoElegible(): void {
        const r = this.incorporacionSeleccionada;
        if (!r || r.estado !== 'PENDIENTE' || this.ocupado()) return;
        if (!window.confirm('¿Marcar al estudiante como no elegible?')) return;
        this.ocupado.set(true);
        this.incorporacionesService.marcarNoElegible(r.id).subscribe({
            next: () => { this.ocupado.set(false); this.cerrarDetalle(); this.filtro = 'todos'; this.mostrarMensaje('Evaluación registrada.', 'exito'); },
            error: e => { this.ocupado.set(false); this.mostrarMensaje(e.error?.mensaje ?? e.message ?? 'No se pudo registrar.', 'error'); }
        });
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
