
import { Component } from '@angular/core';

import { FormsModule } from '@angular/forms';

import { DatePipe } from '@angular/common';

import {
    Aviso,
    TipoAviso,
    TipoDestinatario
} from '../../../models/aviso';

import { Estudiante } from '../../../models/expediente';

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

        private gruposService: GruposService

    ) {}

    // Obtener avisos

    get avisos(): Aviso[] {

        return this.avisosService.obtenerAvisos();

    }

    // Obtener estudiantes

    get estudiantes(): Estudiante[] {

        return this.expedientesService
            .obtenerEstudiantes();

    }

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

        return this.avisosService
            .obtenerDestinatarios(
                this.tipoDestinatario,
                this.idDestinatario
            ).length;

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

        return this.formularioValido
            && this.totalDestinatarios > 0;

    }

    // Crear o actualizar un borrador

    private guardarDatos(): number | null {

        if (!this.formularioValido) {

            return null;

        }

        if (this.idAvisoEditar === null) {

            return this.avisosService.crearAviso(

                this.titulo,

                this.contenido,

                this.tipo,

                this.tipoDestinatario,

                this.idDestinatario

            );

        }

        const actualizado =
            this.avisosService.editarAviso(

                this.idAvisoEditar,

                this.titulo,

                this.contenido,

                this.tipo,

                this.tipoDestinatario,

                this.idDestinatario

            );

        return actualizado
            ? this.idAvisoEditar
            : null;

    }

    // Guardar borrador

    guardarBorrador(): void {

        const id = this.guardarDatos();

        if (id === null) {

            this.mostrarMensaje(
                'No fue posible guardar el aviso.',
                'error'
            );

            return;

        }

        this.cerrarFormulario();

        this.limpiarFiltros();

        this.mostrarMensaje(
            'Borrador guardado correctamente.',
            'exito'
        );

    }

    // Publicar directamente desde el formulario

    publicarDesdeFormulario(): void {

        if (!this.puedePublicar) {

            return;

        }

        const confirmado = window.confirm(

            '¿Deseas publicar este aviso para '
            + this.totalDestinatarios
            + ' estudiante(s)?'

        );

        if (!confirmado) {

            return;

        }

        const id = this.guardarDatos();

        if (id === null) {

            this.mostrarMensaje(
                'No fue posible guardar el aviso.',
                'error'
            );

            return;

        }

        // Conservar el ID si falla la publicacion

        this.idAvisoEditar = id;

        const publicado =
            this.avisosService.publicarAviso(id);

        if (publicado) {

            this.cerrarFormulario();

            this.limpiarFiltros();

            this.mostrarMensaje(
                'Aviso publicado en el prototipo.',
                'exito'
            );

        } else {

            this.mostrarMensaje(
                'El aviso quedó guardado como borrador.',
                'error'
            );

        }

    }

    // Publicar un borrador existente

    publicarAviso(aviso: Aviso): void {

        const confirmado = window.confirm(

            '¿Deseas publicar el aviso "'
            + aviso.titulo + '"?'

        );

        if (!confirmado) {

            return;

        }

        const resultado =
            this.avisosService.publicarAviso(aviso.id);

        if (resultado) {

            if (this.idAvisoEditar === aviso.id) {

                this.cerrarFormulario();

            }

            this.limpiarFiltros();

            this.mostrarMensaje(
                'Aviso publicado en el prototipo.',
                'exito'
            );

        } else {

            this.mostrarMensaje(
                'No se puede publicar un aviso sin destinatarios disponibles.',
                'error'
            );

        }

    }

    // Cargar datos para editar

    editarAviso(aviso: Aviso): void {

        if (aviso.estado !== 'BORRADOR') {

            return;

        }

        this.idAvisoEditar = aviso.id;

        this.titulo = aviso.titulo;

        this.contenido = aviso.contenido;

        this.tipo = aviso.tipo;

        this.tipoDestinatario =
            aviso.tipoDestinatario;

        this.idDestinatario =
            aviso.idDestinatario;

        this.mostrarFormulario = true;

        this.mensaje = '';

    }

    // Eliminar un borrador

    eliminarAviso(aviso: Aviso): void {

        const confirmado = window.confirm(

            '¿Deseas eliminar este borrador?'

        );

        if (!confirmado) {

            return;

        }

        const resultado =
            this.avisosService.eliminarAviso(aviso.id);

        if (resultado) {

            if (this.idAvisoEditar === aviso.id) {

                this.cerrarFormulario();

            }

            if (this.avisoSeleccionado?.id === aviso.id) {

                this.cerrarDetalle();

            }

            this.mostrarMensaje(
                'Borrador eliminado correctamente.',
                'exito'
            );

        } else {

            this.mostrarMensaje(
                'No fue posible eliminar el aviso.',
                'error'
            );

        }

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
            this.expedientesService.obtenerEstudiante(id);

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

        return 'Sin destinatario';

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
