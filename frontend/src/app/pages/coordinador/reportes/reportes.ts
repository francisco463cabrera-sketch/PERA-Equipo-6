
import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { forkJoin, Subscription } from 'rxjs';

import { FormsModule } from '@angular/forms';

import {

    TipoReporte,
    DatosReporte,
    IndicadoresReporte,
    RangoCum

} from '../../../models/reporte';

import {

    ReportesService

} from '../../../services/reportes';

@Component({

    selector: 'app-reportes',

    imports: [FormsModule],

    templateUrl: './reportes.html',

    styleUrl: './reportes.css'

})

export class Reportes implements OnInit, OnDestroy {

    // Configuracion del reporte

    tipoReporte: TipoReporte = 'GENERAL';

    cicloSeleccionado: string = 'todos';

    mensaje: string = '';

    ciclos: string[] = [

        'II-2026',
        'I-2027',
        'II-2027'

    ];

    indicadores: IndicadoresReporte = {
        expedientes: 0, candidatos: 0, incorporados: 0, pendientes: 0,
        noElegibles: 0, grupos: 0, docentes: 0, asignados: 0, sinGrupo: 0,
        avisosPublicados: 0, temariosPublicados: 0
    };
    rangosCum: RangoCum[] = [];
    reporteActual: DatosReporte = { titulo: 'Reporte', encabezados: ['Datos'], filas: [] };
    cargando = false;
    disponible = false;
    private consulta?: Subscription;

    constructor(private reportesService: ReportesService, private cdr: ChangeDetectorRef) {}

    ngOnInit(): void { this.cargar(); }
    ngOnDestroy(): void { this.consulta?.unsubscribe(); }

    cargar(): void {
        this.consulta?.unsubscribe();
        this.cargando = true;
        this.disponible = false;
        this.mensaje = '';
        const ciclo = this.tipoReporte === 'CANDIDATOS' ? 'todos' : this.cicloSeleccionado;
        this.consulta = forkJoin({
            indicadores: this.reportesService.obtenerIndicadores(ciclo),
            rangos: this.reportesService.obtenerRangosCum(),
            reporte: this.reportesService.generarReporte(this.tipoReporte, ciclo)
        }).subscribe({
            next: datos => {
                this.indicadores = datos.indicadores;
                this.rangosCum = datos.rangos;
                this.reporteActual = datos.reporte;
                this.cargando = false;
                this.disponible = true;
                this.cdr.markForCheck();
            },
            error: error => {
                this.cargando = false;
                this.mensaje = error.error?.mensaje || 'No se pudieron cargar los reportes. Verifica la API.';
                this.cdr.markForCheck();
            }
        });
    }

    // Obtener tarjetas principales

    get tarjetas() {

        const datos = this.indicadores;

        return [

            {
                titulo: 'Expedientes registrados (global)',
                valor: datos.expedientes,
                icono: 'bi-folder2-open'
            },

            {
                titulo: 'Candidatos al PERA (global)',
                valor: datos.candidatos,
                icono: 'bi-people'
            },

            {
                titulo: 'Estudiantes incorporados',
                valor: datos.incorporados,
                icono: 'bi-person-check'
            },

            {
                titulo: 'Grupos registrados',
                valor: datos.grupos,
                icono: 'bi-diagram-3'
            },

            {
                titulo: 'Avisos publicados (global)',
                valor: datos.avisosPublicados,
                icono: 'bi-megaphone'
            },

            {
                titulo: 'Temarios publicados',
                valor: datos.temariosPublicados,
                icono: 'bi-book'
            }

        ];

    }

    // Valor maximo para el grafico

    get maximoRango(): number {

        return Math.max(

            1,

            ...this.rangosCum.map(
                rango => rango.cantidad
            )

        );

    }

    // Obtener estados de incorporacion

    get estadosIncorporacion() {

        const datos = this.indicadores;

        return [

            {

                titulo: 'Pendientes',

                cantidad: datos.pendientes,

                color: '#D6A23E'

            },

            {

                titulo: 'Incorporados',

                cantidad: datos.incorporados,

                color: '#39865A'

            },

            {

                titulo: 'No elegibles',

                cantidad: datos.noElegibles,

                color: '#B91C1C'

            }

        ];

    }

    // Total de incorporaciones evaluadas y pendientes

    get totalIncorporaciones(): number {

        const datos = this.indicadores;

        return datos.pendientes
            + datos.incorporados
            + datos.noElegibles;

    }

    // Calcular porcentaje

    porcentaje(
        cantidad: number,
        total: number
    ): number {

        return this.reportesService.calcularPorcentaje(

            cantidad,

            total

        );

    }

    // Ciclo aplicable al reporte seleccionado

    get cicloReporte(): string {

        if (
            this.tipoReporte === 'CANDIDATOS'
            || this.cicloSeleccionado === 'todos'
        ) {

            return 'Todos los ciclos';

        }

        return this.cicloSeleccionado;

    }

    // Exportar CSV

    exportarCSV(): void {
        if (!this.disponible) return;

        this.reportesService.exportarCSV(

            this.reporteActual

        );

    }

    // Imprimir reporte o guardar como PDF

    imprimirReporte(): void {
        if (!this.disponible) return;

        const reporte = this.reporteActual;

        const ventana = window.open(

            '',

            '_blank',

            'width=1000,height=700'

        );

        if (!ventana) {

            this.mensaje =
                'Permite las ventanas emergentes '
                + 'para imprimir el reporte.';

            return;

        }

        this.mensaje = '';

        const doc = ventana.document;

        doc.title = reporte.titulo;

        // Estilos del documento

        const estilos = doc.createElement('style');

        estilos.textContent = `

            @page {
                size: A4;
                margin: 18mm;
            }

            body {
                font-family: Arial, sans-serif;
                color: #252830;
                padding: 20px;
                font-size: 12px;
            }

            h1, h2, p {
                margin: 8px 0;
            }

            header {
                text-align: center;
                border-bottom: 2px solid #800020;
                padding-bottom: 18px;
                margin-bottom: 24px;
            }

            h1 {
                font-size: 19px;
            }

            h2 {
                font-size: 17px;
                color: #800020;
            }

            table {
                border-collapse: collapse;
                width: 100%;
                margin-top: 24px;
            }

            th, td {
                border: 1px solid #D5D9E0;
                padding: 9px;
                text-align: left;
                overflow-wrap: anywhere;
            }

            th {
                background-color: #F1F3F6;
            }

            tr {
                break-inside: avoid;
            }

            footer {
                border-top: 1px solid #D5D9E0;
                padding-top: 12px;
                margin-top: 30px;
                font-size: 11px;
            }

        `;

        doc.head.appendChild(estilos);

        // Encabezado institucional

        const encabezado = doc.createElement('header');

        const universidad = doc.createElement('h1');

        universidad.textContent =
            'UNIVERSIDAD DE EL SALVADOR';

        encabezado.appendChild(universidad);

        const facultad = doc.createElement('p');

        facultad.textContent =
            'Facultad Multidisciplinaria Oriental';

        encabezado.appendChild(facultad);

        const carrera = doc.createElement('p');

        carrera.textContent =
            'Ingeniería de Sistemas Informáticos';

        encabezado.appendChild(carrera);

        const sistema = doc.createElement('p');

        sistema.textContent =
            'Sistema de Gestión de Tutorías PERA';

        encabezado.appendChild(sistema);

        const titulo = doc.createElement('h2');

        titulo.textContent = reporte.titulo;

        encabezado.appendChild(titulo);

        const ciclo = doc.createElement('p');

        ciclo.textContent =
            'Ciclo académico: ' + this.cicloReporte;

        encabezado.appendChild(ciclo);

        const fecha = doc.createElement('p');

        fecha.textContent =
            'Fecha de generación: '
            + new Date().toLocaleDateString('es-SV');

        encabezado.appendChild(fecha);

        doc.body.appendChild(encabezado);

        // Crear tabla del reporte

        const tabla = doc.createElement('table');

        const thead = tabla.createTHead();

        const filaEncabezado = thead.insertRow();

        for (const nombre of reporte.encabezados) {

            const celda = doc.createElement('th');

            celda.textContent = nombre;

            filaEncabezado.appendChild(celda);

        }

        const tbody = tabla.createTBody();

        for (const datos of reporte.filas) {

            const fila = tbody.insertRow();

            for (const dato of datos) {

                const celda = fila.insertCell();

                celda.textContent = String(dato);

            }

        }

        if (reporte.filas.length === 0) {

            const fila = tbody.insertRow();

            const celda = fila.insertCell();

            celda.colSpan =
                reporte.encabezados.length;

            celda.textContent =
                'No hay registros disponibles.';

        }

        doc.body.appendChild(tabla);

        // Pie del documento

        const pie = doc.createElement('footer');

        pie.textContent =
            'Reporte de demostración generado '
            + 'por el sistema PERA. '
            + 'No constituye una certificación oficial.';

        doc.body.appendChild(pie);

        // Abrir dialogo de impresion

        ventana.focus();

        ventana.print();

    }

}
