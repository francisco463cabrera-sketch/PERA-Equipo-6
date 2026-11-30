

import { Component } from '@angular/core';

import { FormsModule } from '@angular/forms';

import { RouterLink } from '@angular/router';

import { Grupo, DocenteTutor } from '../../../models/grupo';

import { Incorporacion } from '../../../models/incorporacion';

import { GruposService } from '../../../services/grupos';

import {
    ExpedientesService
} from '../../../services/expedientes';

@Component({

    selector: 'app-grupos',

    imports: [
        FormsModule,
        RouterLink
    ],

    templateUrl: './grupos.html',

    styleUrl: './grupos.css'

})

export class Grupos {

    // Variables de busqueda

    busqueda: string = '';

    filtroCiclo: string = 'todos';

    // Mensajes

    mensaje: string = '';

    tipoMensaje: string = '';

    // Variables del formulario

    mostrarFormulario: boolean = false;

    idGrupoEditar: number | null = null;

    numeroGrupo: number | null = null;

    cicloGrupo: string = '';

    idDocente: number | null = null;

    // Grupo seleccionado

    grupoSeleccionado: Grupo | null = null;

    mostrarAsignacion: boolean = false;

    idEstudianteSeleccionado: number | null = null;

    // Ciclos provisionales

    ciclos: string[] = [

        'II-2026',

        'I-2027',

        'II-2027'

    ];

    // Inyeccion de servicios

    constructor(

        private gruposService: GruposService,

        private expedientesService: ExpedientesService

    ) {}

    // Obtener grupos

    get grupos(): Grupo[] {

        return this.gruposService.obtenerGrupos();

    }

    // Obtener docentes

    get docentes(): DocenteTutor[] {

        return this.gruposService.obtenerDocentes();

    }

    // Contar docentes asignados sin repetir

    get totalDocentesAsignados(): number {

        const ids: number[] = [];

        for (const grupo of this.grupos) {

            if (!ids.includes(grupo.idDocente)) {

                ids.push(grupo.idDocente);

            }

        }

        return ids.length;

    }

    // Obtener estudiantes sin grupo

    get estudiantesSinGrupo(): Incorporacion[] {

        return this.gruposService.obtenerSinGrupo();

    }

    // Obtener nombre del docente

    nombreDocente(id: number): string {

        const docente = this.gruposService
            .obtenerDocente(id);

        return docente?.nombre ?? 'Sin docente';

    }

    // Filtrar grupos

    get gruposFiltrados(): Grupo[] {

        const texto = this.expedientesService
            .normalizar(this.busqueda);

        return this.grupos.filter(grupo => {

            const nombre = this.expedientesService
                .normalizar(
                    this.nombreDocente(grupo.idDocente)
                );

            const coincideBusqueda =

                nombre.includes(texto)

                ||

                ('grupo ' + grupo.numero).includes(texto);

            const coincideCiclo =

                this.filtroCiclo === 'todos'

                ||

                grupo.ciclo === this.filtroCiclo;

            return coincideBusqueda && coincideCiclo;

        });

    }

    // Limpiar filtros

    limpiarFiltros(): void {

        this.busqueda = '';

        this.filtroCiclo = 'todos';

    }

    // Abrir formulario de nuevo grupo

    nuevoGrupo(): void {

        this.idGrupoEditar = null;

        this.numeroGrupo = null;

        this.cicloGrupo = '';

        this.idDocente = null;

        this.mostrarFormulario = true;

        this.mensaje = '';

    }

    // Abrir formulario de edicion

    editarGrupo(grupo: Grupo): void {

        this.idGrupoEditar = grupo.id;

        this.numeroGrupo = grupo.numero;

        this.cicloGrupo = grupo.ciclo;

        this.idDocente = grupo.idDocente;

        this.mostrarFormulario = true;

        this.mensaje = '';

    }

    // Validar formulario

    get puedeGuardar(): boolean {

        return (

            this.numeroGrupo !== null

            &&

            Number.isInteger(this.numeroGrupo)

            &&

            this.numeroGrupo > 0

            &&

            this.ciclos.includes(this.cicloGrupo)

            &&

            this.idDocente !== null

            &&

            this.docentes.some(
                docente => docente.id === this.idDocente
            )

        );

    }

    // Guardar grupo

    guardarGrupo(): void {

        if (

            !this.puedeGuardar

            ||

            this.numeroGrupo === null

            ||

            this.idDocente === null

        ) {

            this.mostrarMensaje(

                'Completa correctamente todos los campos.',

                'error'

            );

            return;

        }

        let resultado: boolean;

        if (this.idGrupoEditar === null) {

            resultado = this.gruposService.crearGrupo(

                this.numeroGrupo,

                this.cicloGrupo,

                this.idDocente

            );

        } else {

            resultado = this.gruposService.editarGrupo(

                this.idGrupoEditar,

                this.numeroGrupo,

                this.cicloGrupo,

                this.idDocente

            );

        }

        if (resultado) {

            this.mostrarMensaje(

                'El grupo fue guardado correctamente.',

                'exito'

            );

            this.cerrarFormulario();

            this.limpiarFiltros();

        } else {

            this.mostrarMensaje(

                'No fue posible guardar el grupo. '
                + 'Verifica que no exista otro grupo '
                + 'con el mismo número y ciclo, '
                + 'o que no estés cambiando el ciclo '
                + 'de un grupo con integrantes.',

                'error'

            );

        }

    }

    // Cerrar formulario

    cerrarFormulario(): void {

        this.mostrarFormulario = false;

        this.idGrupoEditar = null;

        this.numeroGrupo = null;

        this.cicloGrupo = '';

        this.idDocente = null;

    }

    // Eliminar grupo

    eliminarGrupo(grupo: Grupo): void {

        if (grupo.estudiantes.length > 0) {

            this.mostrarMensaje(

                'No puedes eliminar un grupo '
                + 'que tiene estudiantes asignados.',

                'error'

            );

            return;

        }

        const confirmado = window.confirm(

            '¿Deseas eliminar el grupo '

            + grupo.numero + '?'

        );

        if (!confirmado) {

            return;

        }

        const resultado = this.gruposService
            .eliminarGrupo(grupo.id);

        if (resultado) {

            if (
                this.grupoSeleccionado?.id === grupo.id
            ) {

                this.cerrarDetalle();

            }

            if (this.idGrupoEditar === grupo.id) {

                this.cerrarFormulario();

            }

            this.mostrarMensaje(

                'El grupo fue eliminado correctamente.',

                'exito'

            );

        } else {

            this.mostrarMensaje(

                'No fue posible eliminar el grupo.',

                'error'

            );

        }

    }

    // Abrir detalle de grupo

    verGrupo(
        grupo: Grupo,
        asignar: boolean
    ): void {

        this.grupoSeleccionado = grupo;

        this.mostrarAsignacion = asignar;

        this.idEstudianteSeleccionado = null;

    }

    // Cerrar detalle

    cerrarDetalle(): void {

        this.grupoSeleccionado = null;

        this.mostrarAsignacion = false;

        this.idEstudianteSeleccionado = null;

    }

    // Obtener integrantes del grupo

    get integrantes(): Incorporacion[] {

        if (!this.grupoSeleccionado) {

            return [];

        }

        return this.gruposService.obtenerIntegrantes(

            this.grupoSeleccionado.id

        );

    }

    // Obtener estudiantes disponibles

    get estudiantesDisponibles(): Incorporacion[] {

        if (!this.grupoSeleccionado) {

            return [];

        }

        return this.gruposService.obtenerDisponibles(

            this.grupoSeleccionado.id

        );

    }

    // Asignar estudiante

    asignarEstudiante(): void {

        if (

            !this.grupoSeleccionado

            ||

            this.idEstudianteSeleccionado === null

        ) {

            return;

        }

        const resultado =
            this.gruposService.asignarEstudiante(

                this.grupoSeleccionado.id,

                this.idEstudianteSeleccionado

            );

        if (resultado) {

            this.mostrarMensaje(

                'Estudiante asignado correctamente.',

                'exito'

            );

            this.idEstudianteSeleccionado = null;

        } else {

            this.mostrarMensaje(

                'El estudiante no está disponible '
                + 'para este grupo.',

                'error'

            );

        }

    }

    // Retirar estudiante del grupo

    retirarEstudiante(
        registro: Incorporacion
    ): void {

        if (!this.grupoSeleccionado) {

            return;

        }

        const confirmado = window.confirm(

            '¿Deseas retirar a '

            + registro.estudiante.nombre

            + ' de este grupo?'

        );

        if (!confirmado) {

            return;

        }

        const resultado =
            this.gruposService.retirarEstudiante(

                this.grupoSeleccionado.id,

                registro.id

            );

        if (resultado) {

            this.mostrarMensaje(

                'Estudiante retirado del grupo. '
                + 'Está disponible para otra asignación.',

                'exito'

            );

        } else {

            this.mostrarMensaje(

                'No fue posible retirar al estudiante.',

                'error'

            );

        }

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
