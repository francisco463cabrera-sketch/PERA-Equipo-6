
import { Component, ChangeDetectorRef } from '@angular/core';

import { FormsModule } from '@angular/forms';

import { RouterLink } from '@angular/router';

import { Estudiante } from '../../../models/expediente';

import { ExpedientesService } from '../../../services/expedientes';

@Component({

    selector: 'app-candidatos',

    imports: [

        FormsModule,
        RouterLink

    ],

    templateUrl: './candidatos.html',

    styleUrl: './candidatos.css'

})

export class Candidatos {

    // Variables de los filtros

    busqueda: string = '';

    filtro: string = 'todos';

    orden: string = 'ascendente';

    // Candidato seleccionado

    candidatoSeleccionado: Estudiante | null = null;

    // Rangos de clasificacion

    rangosCum = [

        {

            rango: '6.00 - 6.33',

            uv: 16

        },

        {

            rango: '6.34 - 6.66',

            uv: 12

        },

        {

            rango: '6.67 - 6.99',

            uv: 8

        }

    ];

    // Inyeccion del servicio

    constructor(

        public expedientesService: ExpedientesService,
        private cdr: ChangeDetectorRef

    ) { this.expedientesService.recargar(); }

    // Obtener candidatos desde el servicio

    get candidatos(): Estudiante[] {

        return this.expedientesService
            .obtenerCandidatos();

    }

    // Obtener las UV requeridas

    calcularUV(cum: number): number | null {

        return this.expedientesService.calcularUV(cum);

    }

    // Contar candidatos por rango

    contarPorRango(uv: number): number {

        return this.candidatos.filter(

            estudiante =>

                this.calcularUV(estudiante.cum) === uv

        ).length;

    }

    // Seleccionar una tarjeta

    seleccionarRango(uv: number): void {

        if (this.filtro === uv.toString()) {

            this.filtro = 'todos';

        } else {

            this.filtro = uv.toString();

        }

    }

    // Buscar, filtrar y ordenar candidatos

    get candidatosFiltrados(): Estudiante[] {

        const texto = this.expedientesService
            .normalizar(this.busqueda);

        let resultado = this.candidatos.filter(estudiante => {

            const nombre = this.expedientesService

                .normalizar(estudiante.nombre);

            const carnet = this.expedientesService

                .normalizar(estudiante.carnet);

            const coincideBusqueda =

                nombre.includes(texto)

                ||

                carnet.includes(texto);

            const coincideRango =

                this.filtro === 'todos'

                ||

                this.calcularUV(estudiante.cum)
                    ?.toString() === this.filtro;

            return coincideBusqueda && coincideRango;

        });

        if (this.orden === 'ascendente') {

            resultado.sort(

                (a, b) => a.cum - b.cum

            );

        } else {

            resultado.sort(

                (a, b) => b.cum - a.cum

            );

        }

        return resultado;

    }

    // Restablecer los filtros

    limpiarFiltros(): void {

        this.busqueda = '';

        this.filtro = 'todos';

        this.orden = 'ascendente';

    }

    // Consultar informacion del candidato

    verCandidato(estudiante: Estudiante): void {

        this.candidatoSeleccionado = estudiante;
        this.errorDetalle = '';
        this.expedientesService.obtenerDetalle(estudiante.id).subscribe({
            next: detalle => { if (this.candidatoSeleccionado?.id === estudiante.id) this.candidatoSeleccionado = detalle; this.cdr.markForCheck(); },
            error: () => { this.errorDetalle = 'No se pudo cargar el detalle.'; this.cdr.markForCheck(); }
        });

    }

    // Cerrar informacion del candidato

    cerrarDetalle(): void {

        this.candidatoSeleccionado = null;

    }


    errorDetalle = '';
    mostrarNumero(valor: number, decimales?: number): string {
        return Number.isFinite(valor) ? (decimales === undefined ? String(valor) : valor.toFixed(decimales)) : '—';
    }

}
