
import { Component, ChangeDetectorRef } from '@angular/core';

import { FormsModule } from '@angular/forms';

import { DatePipe } from '@angular/common';

import {
    Aviso,
    TipoAviso,
    TipoDestinatario
} from '../../../models/aviso';

import { DestinoEstudiante } from '../../../services/avisos';
import { Observable, firstValueFrom } from 'rxjs';

import { Grupo } from '../../../models/grupo';

import { AvisosService } from '../../../services/avisos';

import {
    ExpedientesService
} from '../../../services/expedientes';

import { GruposService } from '../../../services/grupos';

@Component({

    selector: 'app-avisos',

    imports: [
        FormsModule,
        DatePipe
    ],

    templateUrl: './avisos.html',

    styleUrl: './avisos.css'

})

export class Avisos {

    // Variables del formulario

    mostrarFormulario: boolean = false;

    idAvisoEditar: number | null = null;

    titulo: string = '';

    contenido: string = '';

    tipo: TipoAviso = 'GENERAL';

    tipoDestinatario: TipoDestinatario = 'TODOS';

    idDestinatario: number | null = null;

    // Variables de filtros

    busqueda: string = '';

    filtroTipo: string = 'todos';

    filtroEstado: string = 'todos';

    // Aviso seleccionado

    avisoSeleccionado: Aviso | null = null;

    // Mensajes

    mensaje: string = '';

    tipoMensaje: string = '';

    constructor(

        private avisosService: AvisosService,

        private expedientesService: ExpedientesService,

        private gruposService: GruposService,
        private detector: ChangeDetectorRef

    ) { this.avisosService.recargar(); this.gruposService.recargar(); }

    // Obtener avisos

    get avisos(): Aviso[] {

        return this.avisosService.obtenerAvisos();

    }

    // Obtener estudiantes

    get estudiantes(): DestinoEstudiante[] { return this.avisosService.estudiantes(); }
    ocupado = false;
    get errorCarga(): string { return this.avisosService.error() || this.gruposService.error(); }
    get cargando(): boolean { return this.avisosService.cargando(); }

    // Obtener grupos

    get grupos(): Grupo[] {

        return this.gruposService.obtenerGrupos();

    }

    // Contar publicados

    get totalPublicados(): number {

        return this.avisosService
            .obtenerPorEstado('PUBLICADO').length;

    }

    // Contar borradores

    get totalBorradores(): number {

        return this.avisosService
            .obtenerPorEstado('BORRADOR').length;

    }

    // Contar destinatarios actuales

    get totalDestinatarios(): number {
        if (this.tipoDestinatario === 'TODOS') return this.estudiantes.length;
        if (this.tipoDestinatario === 'ESTUDIANTE') return this.estudiantes.some(e => e.idEgresado === this.idDestinatario) ? 1 : 0;
        return this.idDestinatario === null ? 0 : this.gruposService.obtenerIntegrantes(this.idDestinatario).length;
    }

    // Abrir formulario

    nuevoAviso(): void {

        this.cerrarFormulario();

        this.mostrarFormulario = true;

        this.mensaje = '';

    }

    // Cambiar tipo de aviso

    cambiarTipo(): void {

        if (this.tipo === 'GENERAL') {

            this.tipoDestinatario = 'TODOS';

        } else {

            this.tipoDestinatario = 'GRUPO';

        }

        this.idDestinatario = null;

    }

    // Cambiar tipo de destinatario

    cambiarDestinatario(): void {

        this.idDestinatario = null;

    }

    // Validar formulario

    get formularioValido(): boolean {

        if (
            !this.titulo.trim()
            || !this.contenido.trim()
            || this.titulo.length > 120
            || this.contenido.length > 2000
        ) {

            return false;

        }

        if (this.tipo === 'GENERAL') {

            return this.tipoDestinatario === 'TODOS';

        }

        if (this.tipo === 'DIRIGIDO') {

            return (
                this.tipoDestinatario !== 'TODOS'
                &&
                this.idDestinatario !== null
            );

        }

        return false;

    }

    // Validar publicacion

    get puedePublicar(): boolean {

        return this.formularioValido && !this.ocupado;

    }

    // Crear o actualizar un borrador

    private guardarDatos(): Observable<number> {
        const args = [this.titulo, this.contenido, this.tipo, this.tipoDestinatario, this.idDestinatario] as const;
        return this.idAvisoEditar === null ? this.avisosService.crearAviso(...args) : this.avisosService.editarAviso(this.idAvisoEditar, ...args);
    }
    private async ejecutar(accion: () => Promise<void>): Promise<void> {
        if (this.ocupado) return;
        this.ocupado = true;
        try { await accion(); }
        catch (e: any) { this.mostrarMensaje(e?.error?.mensaje ?? e?.message ?? 'No fue posible completar la operación.', 'error'); }
        finally { this.ocupado = false; this.avisosService.recargar(); this.cerrarDetalle(); this.detector.markForCheck(); }
    }
    guardarBorrador(): void {
        if (!this.formularioValido) return;
        void this.ejecutar(async () => {
            await firstValueFrom(this.guardarDatos());
            this.cerrarFormulario(); this.limpiarFiltros();
            this.mostrarMensaje('Borrador guardado correctamente.', 'exito');
        });
    }
    publicarDesdeFormulario(): void {
        if (!this.puedePublicar || !window.confirm('¿Deseas publicar este aviso?')) return;
        void this.ejecutar(async () => {
            const id = await firstValueFrom(this.guardarDatos());
            this.idAvisoEditar = id;
            await firstValueFrom(this.avisosService.publicarAviso(id));
            this.cerrarFormulario(); this.limpiarFiltros();
            this.mostrarMensaje('Aviso publicado correctamente.', 'exito');
        });
    }
    publicarAviso(aviso: Aviso): void {
        if (!window.confirm('¿Deseas publicar este aviso?')) return;
        void this.ejecutar(async () => {
            await firstValueFrom(this.avisosService.publicarAviso(aviso.id));
            if (this.idAvisoEditar === aviso.id) this.cerrarFormulario();
            this.mostrarMensaje('Aviso publicado correctamente.', 'exito');
        });
    }
    editarAviso(aviso: Aviso): void {
        if (this.ocupado || aviso.estado !== 'BORRADOR' || aviso.tipo === 'INCORPORACION') return;
        this.idAvisoEditar = aviso.id; this.titulo = aviso.titulo; this.contenido = aviso.contenido;
        this.tipo = aviso.tipo;
        // El esquema no conserva el alcance original: se solicita seleccionarlo de nuevo.
        this.tipoDestinatario = aviso.tipo === 'GENERAL' ? 'TODOS' : 'GRUPO';
        this.idDestinatario = null; this.mostrarFormulario = true;
        this.mensaje = aviso.tipo === 'DIRIGIDO' ? 'Selecciona nuevamente el destinatario antes de guardar.' : '';
        this.tipoMensaje = 'exito';
    }
    eliminarAviso(aviso: Aviso): void {
        if (!window.confirm('¿Deseas eliminar este borrador?')) return;
        void this.ejecutar(async () => {
            await firstValueFrom(this.avisosService.eliminarAviso(aviso.id));
            if (this.idAvisoEditar === aviso.id) this.cerrarFormulario();
            this.mostrarMensaje('Borrador eliminado correctamente.', 'exito');
        });
    }

    // Cerrar formulario

    cerrarFormulario(): void {

        this.mostrarFormulario = false;

        this.idAvisoEditar = null;

        this.titulo = '';

        this.contenido = '';

        this.tipo = 'GENERAL';

        this.tipoDestinatario = 'TODOS';

        this.idDestinatario = null;

    }

    // Buscar y filtrar avisos

    get avisosFiltrados(): Aviso[] {

        const texto =
            this.expedientesService.normalizar(
                this.busqueda
            );

        return this.avisos.filter(aviso => {

            const titulo =
                this.expedientesService.normalizar(
                    aviso.titulo
                );

            const contenido =
                this.expedientesService.normalizar(
                    aviso.contenido
                );

            const coincideBusqueda =

                titulo.includes(texto)
                ||
                contenido.includes(texto);

            const coincideTipo =

                this.filtroTipo === 'todos'
                ||
                aviso.tipo === this.filtroTipo;

            const coincideEstado =

                this.filtroEstado === 'todos'
                ||
                aviso.estado === this.filtroEstado;

            return coincideBusqueda
                && coincideTipo
                && coincideEstado;

        });

    }

    // Restablecer filtros

    limpiarFiltros(): void {

        this.busqueda = '';

        this.filtroTipo = 'todos';

        this.filtroEstado = 'todos';

    }

    // Mostrar nombre del tipo

    textoTipo(tipo: TipoAviso): string {

        if (tipo === 'GENERAL') {

            return 'Aviso general';

        }

        if (tipo === 'DIRIGIDO') {

            return 'Aviso dirigido';

        }

        return 'Aviso de incorporación';

    }

    // Mostrar nombre del estudiante

    nombreEstudiante(id: number): string {

        const estudiante =
            this.estudiantes.find(e => e.idEgresado === id);

        return estudiante
            ? estudiante.carnet + ' - ' + estudiante.nombre
            : 'Estudiante #' + id;

    }

    // Mostrar destinatario

    textoDestinatario(aviso: Aviso): string {

        if (aviso.tipoDestinatario === 'TODOS') {

            return 'Todos los estudiantes';

        }

        if (aviso.tipoDestinatario === 'GRUPO') {

            const grupo = this.grupos.find(
                g => g.id === aviso.idDestinatario
            );

            return grupo
                ? 'Grupo ' + grupo.numero + ' - ' + grupo.ciclo
                : 'Grupo no disponible';

        }

        if (aviso.idDestinatario !== null) {

            return this.nombreEstudiante(
                aviso.idDestinatario
            );

        }

        return aviso.destinatarios.length + ' destinatario(s) registrado(s)';

    }

    // Consultar detalle del aviso

    verAviso(aviso: Aviso): void {

        this.avisoSeleccionado = aviso;

    }

    // Cerrar detalle

    cerrarDetalle(): void {

        this.avisoSeleccionado = null;

    }

    // Mostrar mensajes

    mostrarMensaje(
        mensaje: string,
        tipo: string
    ): void {

        this.mensaje = mensaje;

        this.tipoMensaje = tipo;

    }

}
