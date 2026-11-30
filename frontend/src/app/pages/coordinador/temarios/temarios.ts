
import { Component } from '@angular/core';

import { FormsModule } from '@angular/forms';

import { DatePipe } from '@angular/common';

import { Temario } from '../../../models/temario';

import { TemariosService } from '../../../services/temarios';

import {
    ExpedientesService
} from '../../../services/expedientes';

@Component({

    selector: 'app-temarios',

    imports: [
        FormsModule,
        DatePipe
    ],

    templateUrl: './temarios.html',

    styleUrl: './temarios.css'

})

export class Temarios {

    // Variables del formulario

    mostrarFormulario: boolean = false;

    idTemarioEditar: number | null = null;

    titulo: string = '';

    descripcion: string = '';

    cicloSeleccionado: string = '';

    // Variables del archivo

    archivoSeleccionado: File | null = null;

    archivoActual: string = '';

    errorArchivo: string = '';

    // Variables de filtros

    busqueda: string = '';

    filtroCiclo: string = 'todos';

    filtroEstado: string = 'todos';

    // Mensajes

    mensaje: string = '';

    tipoMensaje: string = '';

    // Temario seleccionado

    temarioSeleccionado: Temario | null = null;

    // Ciclos provisionales

    ciclos: string[] = [

        'II-2026',

        'I-2027',

        'II-2027'

    ];

    // Inyeccion de servicios

    constructor(

        private temariosService: TemariosService,

        private expedientesService: ExpedientesService

    ) {}

    // Obtener temarios

    get temarios(): Temario[] {

        return this.temariosService.obtenerTemarios();

    }

    // Contar publicados

    get totalPublicados(): number {

        return this.temariosService
            .obtenerPorEstado('PUBLICADO').length;

    }

    // Contar borradores

    get totalBorradores(): number {

        return this.temariosService
            .obtenerPorEstado('BORRADOR').length;

    }

    // Abrir formulario

    nuevoTemario(): void {

        this.cerrarFormulario();

        this.mostrarFormulario = true;

        this.mensaje = '';

    }

    // Seleccionar documento PDF

    seleccionarArchivo(event: Event): void {

        const input = event.target as HTMLInputElement;

        const archivo = input.files?.[0];

        this.errorArchivo = '';

        if (!archivo) {

            return;

        }

        const error =
            this.temariosService.validarArchivo(archivo);

        if (error !== null) {

            this.errorArchivo = error;

            this.archivoSeleccionado = null;

            input.value = '';

            return;

        }

        this.archivoSeleccionado = archivo;

    }

    // Quitar archivo seleccionado

    quitarArchivo(): void {

        this.archivoSeleccionado = null;

        this.errorArchivo = '';

    }

    // Mostrar tamano del archivo

    formatearTamano(bytes: number): string {

        if (bytes < 1024) {

            return bytes + ' B';

        }

        if (bytes < 1024 * 1024) {

            return (bytes / 1024).toFixed(2) + ' KB';

        }

        return (
            bytes / (1024 * 1024)
        ).toFixed(2) + ' MB';

    }

    // Validar formulario

    get formularioValido(): boolean {

        const tieneArchivo =

            this.archivoSeleccionado !== null

            ||

            (
                this.idTemarioEditar !== null

                &&

                this.archivoActual !== ''
            );

        return (

            this.titulo.trim().length > 0

            &&

            this.titulo.length <= 120

            &&

            this.descripcion.length <= 1000

            &&

            this.ciclos.includes(this.cicloSeleccionado)

            &&

            tieneArchivo

            &&

            this.errorArchivo === ''

        );

    }

    // Guardar datos del temario

    private guardarDatos(): number | null {

        if (!this.formularioValido) {

            return null;

        }

        // Crear nuevo temario

        if (this.idTemarioEditar === null) {

            if (!this.archivoSeleccionado) {

                return null;

            }

            return this.temariosService.crearTemario(

                this.titulo,

                this.descripcion,

                this.cicloSeleccionado,

                this.archivoSeleccionado

            );

        }

        // Actualizar un borrador existente

        const actualizado =
            this.temariosService.editarTemario(

                this.idTemarioEditar,

                this.titulo,

                this.descripcion,

                this.cicloSeleccionado,

                this.archivoSeleccionado

            );

        return actualizado
            ? this.idTemarioEditar
            : null;

    }

    // Guardar borrador

    guardarBorrador(): void {

        const id = this.guardarDatos();

        if (id === null) {

            this.mostrarMensaje(

                'No fue posible guardar el temario.',

                'error'

            );

            return;

        }

        this.cerrarFormulario();

        this.limpiarFiltros();

        this.mostrarMensaje(

            'Temario guardado como borrador.',

            'exito'

        );

    }

    // Publicar directamente desde el formulario

    publicarDesdeFormulario(): void {

        if (!this.formularioValido) {

            return;

        }

        const confirmado = window.confirm(

            '¿Deseas publicar este temario académico?'

        );

        if (!confirmado) {

            return;

        }

        const id = this.guardarDatos();

        if (id === null) {

            this.mostrarMensaje(

                'No fue posible guardar el temario.',

                'error'

            );

            return;

        }

        // Conservar el ID del borrador guardado

        this.idTemarioEditar = id;

        const resultado =
            this.temariosService.publicarTemario(id);

        if (resultado) {

            this.cerrarFormulario();

            this.limpiarFiltros();

            this.mostrarMensaje(

                'Temario publicado en el prototipo.',

                'exito'

            );

        } else {

            this.mostrarMensaje(

                'El temario quedó guardado como borrador.',

                'error'

            );

        }

    }

    // Publicar un borrador existente

    publicarTemario(temario: Temario): void {

        const confirmado = window.confirm(

            '¿Deseas publicar el temario "'

            + temario.titulo + '"?'

        );

        if (!confirmado) {

            return;

        }

        const resultado =
            this.temariosService.publicarTemario(

                temario.id

            );

        if (resultado) {

            if (this.idTemarioEditar === temario.id) {

                this.cerrarFormulario();

            }

            this.limpiarFiltros();

            this.mostrarMensaje(

                'Temario publicado en el prototipo.',

                'exito'

            );

        } else {

            this.mostrarMensaje(

                'No fue posible publicar el temario.',

                'error'

            );

        }

    }

    // Editar temario

    editarTemario(temario: Temario): void {

        if (temario.estado !== 'BORRADOR') {

            return;

        }

        this.idTemarioEditar = temario.id;

        this.titulo = temario.titulo;

        this.descripcion = temario.descripcion;

        this.cicloSeleccionado = temario.ciclo;

        this.archivoActual = temario.nombreArchivo;

        this.archivoSeleccionado = null;

        this.errorArchivo = '';

        this.mostrarFormulario = true;

        this.mensaje = '';

    }

    // Eliminar borrador

    eliminarTemario(temario: Temario): void {

        const confirmado = window.confirm(

            '¿Deseas eliminar el temario "'

            + temario.titulo + '"?'

        );

        if (!confirmado) {

            return;

        }

        const resultado =
            this.temariosService.eliminarTemario(

                temario.id

            );

        if (resultado) {

            if (this.idTemarioEditar === temario.id) {

                this.cerrarFormulario();

            }

            if (
                this.temarioSeleccionado?.id
                === temario.id
            ) {

                this.cerrarDetalle();

            }

            this.mostrarMensaje(

                'Borrador eliminado correctamente.',

                'exito'

            );

        } else {

            this.mostrarMensaje(

                'No fue posible eliminar el temario.',

                'error'

            );

        }

    }

    // Cerrar formulario

    cerrarFormulario(): void {

        this.mostrarFormulario = false;

        this.idTemarioEditar = null;

        this.titulo = '';

        this.descripcion = '';

        this.cicloSeleccionado = '';

        this.archivoSeleccionado = null;

        this.archivoActual = '';

        this.errorArchivo = '';

    }

    // Buscar y filtrar temarios

    get temariosFiltrados(): Temario[] {

        const texto =
            this.expedientesService.normalizar(
                this.busqueda
            );

        return this.temarios.filter(temario => {

            const titulo =
                this.expedientesService.normalizar(
                    temario.titulo
                );

            const descripcion =
                this.expedientesService.normalizar(
                    temario.descripcion
                );

            const archivo =
                this.expedientesService.normalizar(
                    temario.nombreArchivo
                );

            const coincideBusqueda =

                titulo.includes(texto)

                ||

                descripcion.includes(texto)

                ||

                archivo.includes(texto);

            const coincideCiclo =

                this.filtroCiclo === 'todos'

                ||

                temario.ciclo === this.filtroCiclo;

            const coincideEstado =

                this.filtroEstado === 'todos'

                ||

                temario.estado === this.filtroEstado;

            return coincideBusqueda

                && coincideCiclo

                && coincideEstado;

        });

    }

    // Limpiar filtros

    limpiarFiltros(): void {

        this.busqueda = '';

        this.filtroCiclo = 'todos';

        this.filtroEstado = 'todos';

    }

    // Consultar detalle

    verDetalle(temario: Temario): void {

        this.temarioSeleccionado = temario;

    }

    // Cerrar detalle

    cerrarDetalle(): void {

        this.temarioSeleccionado = null;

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
