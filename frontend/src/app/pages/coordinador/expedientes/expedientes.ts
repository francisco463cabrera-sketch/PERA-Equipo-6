


import { Component, ChangeDetectorRef } from '@angular/core';

import { FormsModule } from '@angular/forms';

import { Estudiante, Materia } from '../../../models/expediente';

import { ExpedientesService } from '../../../services/expedientes';
import { abrirArchivo } from '../../../services/archivos';

@Component({

    selector: 'app-expedientes',

    imports: [FormsModule],

    templateUrl: './expedientes.html',

    styleUrl: './expedientes.css'

})

export class Expedientes {

    // Variables para los filtros

    busqueda: string = '';

    filtro: string = 'todos';

    filtroMaterias: string = 'todos';

    ordenNotas: string = 'original';

    // Expediente seleccionado

    estudianteSeleccionado: Estudiante | null = null;

    // Inyeccion del servicio

    constructor(

        public expedientesService: ExpedientesService,
        private cdr: ChangeDetectorRef

    ) { this.expedientesService.recargar(); }

    // Obtener estudiantes

    get estudiantes(): Estudiante[] {

        return this.expedientesService.obtenerEstudiantes();

    }

    // Calcular UV

    calcularUV(cum: number): number | null {

        return this.expedientesService.calcularUV(cum);

    }

    // Clasificar al estudiante

    clasificar(cum: number, avance: number = 100): string {

        return this.expedientesService.clasificar(
            cum,
            avance
        );

    }

    // Contar candidatos

    get totalCandidatos(): number {

        return this.expedientesService
            .obtenerCandidatos().length;

    }

    // Contar estudiantes no candidatos

    get totalNoCandidatos(): number {

        return this.estudiantes.filter(
            estudiante =>

                this.clasificar(
                    estudiante.cum,
                    estudiante.avance
                ) === 'No candidato'

        ).length;

    }

    // Normalizar texto

    normalizar(texto: string): string {

        return this.expedientesService.normalizar(texto);

    }

    // Filtrar estudiantes

    get estudiantesFiltrados(): Estudiante[] {

        const texto = this.normalizar(this.busqueda);

        return this.estudiantes.filter(estudiante => {

            const coincideBusqueda =

                this.normalizar(estudiante.nombre)
                    .includes(texto)

                ||

                this.normalizar(estudiante.carnet)
                    .includes(texto);

            let coincideFiltro = true;

            const clasificacion = this.clasificar(

                estudiante.cum,
                estudiante.avance

            );

            if (this.filtro === 'candidato') {

                coincideFiltro =
                    clasificacion === 'Candidato';

            } else if (this.filtro === 'no-candidato') {

                coincideFiltro =
                    clasificacion === 'No candidato';

            } else if (this.filtro === 'revision') {

                coincideFiltro =
                    clasificacion === 'Requiere revisión';

            }

            return coincideBusqueda && coincideFiltro;

        });

    }

    // Abrir expediente

    verExpediente(estudiante: Estudiante): void {

        this.estudianteSeleccionado = estudiante;
        this.cumNuevo = Number.isFinite(estudiante.cum) ? estudiante.cum : null;
        this.errorDetalle = '';
        this.expedientesService.obtenerDetalle(estudiante.id).subscribe({
            next: detalle => { if (this.estudianteSeleccionado?.id === estudiante.id) { this.estudianteSeleccionado = detalle; this.errorDetalle = detalle.advertencia ?? ""; } this.cdr.markForCheck(); },
            error: () => { this.errorDetalle = 'No se pudo cargar el detalle.'; this.cdr.markForCheck(); }
        });

        this.filtroMaterias = 'todos';

        this.ordenNotas = 'original';

    }

    // Cerrar expediente

    cerrarExpediente(): void {

        this.estudianteSeleccionado = null;

    }

    // Filtrar y ordenar materias

    get materiasFiltradas(): Materia[] {

        if (this.estudianteSeleccionado === null) {

            return [];

        }

        let materias = [

            ...this.estudianteSeleccionado.materias

        ];

        if (this.filtroMaterias !== 'todos') {

            materias = materias.filter(

                materia =>

                    materia.estado === this.filtroMaterias

            );

        }

        if (this.ordenNotas === 'menor') {

            materias.sort(

                (a, b) => a.nota - b.nota

            );

        } else if (this.ordenNotas === 'mayor') {

            materias.sort(

                (a, b) => b.nota - a.nota

            );

        }

        return materias;

    }


    errorDetalle = '';
    mostrarNumero(valor: number, decimales?: number): string {
        return Number.isFinite(valor) ? (decimales === undefined ? String(valor) : valor.toFixed(decimales)) : '—';
    }

    cumNuevo: number | null = null;
    guardando = false;
    evaluar(): void {
        const id = this.estudianteSeleccionado?.id;
        const cum = this.cumNuevo;
        if (id === undefined || cum === null || !Number.isFinite(cum) || cum < 0 || cum > 10 || Math.abs(cum * 100 - Math.round(cum * 100)) > 0.000001) {
            this.errorDetalle = 'Ingresa un CUM válido de 0 a 10 con máximo dos decimales.'; return;
        }
        this.guardando = true;
        this.errorDetalle = '';
        this.expedientesService.evaluar(id, cum).subscribe({
            next: () => {
                this.guardando = false;
                if (this.estudianteSeleccionado?.id === id) this.verExpediente(this.estudianteSeleccionado);
                this.cdr.markForCheck();
            },
            error: e => { this.guardando = false; this.errorDetalle = e.error?.mensaje || 'No se pudo evaluar el expediente.'; this.cdr.markForCheck(); }
        });
    }
    verPdf(id: number): void { abrirArchivo(this.expedientesService.record(id), 'record-academico'); }

}
