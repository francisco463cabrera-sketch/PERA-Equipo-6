
import { Injectable } from '@angular/core';

import { ExpedientesService } from './expedientes';
import { IncorporacionesService } from './incorporaciones';
import { GruposService } from './grupos';
import { AvisosService } from './avisos';
import { TemariosService } from './temarios';

import {
    IndicadoresReporte,
    RangoCum,
    ReporteGrupo,
    TipoReporte,
    DatosReporte
} from '../models/reporte';

@Injectable({
    providedIn: 'root'
})

export class ReportesService {

    // Inyeccion de nuestros servicios

    constructor(
        private expedientesService: ExpedientesService,
        private incorporacionesService: IncorporacionesService,
        private gruposService: GruposService,
        private avisosService: AvisosService,
        private temariosService: TemariosService
    ) {}

    // Obtener indicadores generales

    obtenerIndicadores(
        ciclo: string = 'todos'
    ): IndicadoresReporte {

        const expedientes =
            this.expedientesService.obtenerEstudiantes();

        const candidatos =
            this.expedientesService.obtenerCandidatos();

        const incorporaciones =
            this.incorporacionesService
                .obtenerIncorporaciones()
                .filter(registro =>
                    ciclo === 'todos'
                    || registro.ciclo === ciclo
                );

        const incorporados = incorporaciones.filter(
            registro => registro.estado === 'INCORPORADO'
        );

        const grupos = this.gruposService
            .obtenerGrupos()
            .filter(grupo =>
                ciclo === 'todos'
                || grupo.ciclo === ciclo
            );

        // Docentes sin repetir

        const docentes = new Set(
            grupos.map(grupo => grupo.idDocente)
        );

        // Estudiantes sin grupo

        const sinGrupo = this.gruposService
            .obtenerSinGrupo()
            .filter(registro =>
                ciclo === 'todos'
                || registro.ciclo === ciclo
            );

        const asignados = incorporados.length
            - sinGrupo.length;

        const temarios = this.temariosService
            .obtenerPorEstado('PUBLICADO')
            .filter(temario =>
                ciclo === 'todos'
                || temario.ciclo === ciclo
            );

        const avisos = this.avisosService
            .obtenerPorEstado('PUBLICADO');

        return {

            expedientes: expedientes.length,

            candidatos: candidatos.length,

            incorporados: incorporados.length,

            pendientes: incorporaciones.filter(
                r => r.estado === 'PENDIENTE'
            ).length,

            noElegibles: incorporaciones.filter(
                r => r.estado === 'NO_ELEGIBLE'
            ).length,

            grupos: grupos.length,

            docentes: docentes.size,

            asignados: asignados,

            sinGrupo: sinGrupo.length,

            avisosPublicados: avisos.length,

            temariosPublicados: temarios.length

        };

    }

    // Distribucion de candidatos por CUM

    obtenerRangosCum(): RangoCum[] {

        const candidatos =
            this.expedientesService.obtenerCandidatos();

        return [

            {
                rango: '6.00 - 6.33',
                uv: 16,
                cantidad: candidatos.filter(
                    e => this.expedientesService
                        .calcularUV(e.cum) === 16
                ).length
            },

            {
                rango: '6.34 - 6.66',
                uv: 12,
                cantidad: candidatos.filter(
                    e => this.expedientesService
                        .calcularUV(e.cum) === 12
                ).length
            },

            {
                rango: '6.67 - 6.99',
                uv: 8,
                cantidad: candidatos.filter(
                    e => this.expedientesService
                        .calcularUV(e.cum) === 8
                ).length
            }

        ];

    }

    // Obtener estadisticas por grupo

    obtenerReporteGrupos(
        ciclo: string = 'todos'
    ): ReporteGrupo[] {

        return this.gruposService
            .obtenerGrupos()
            .filter(grupo =>
                ciclo === 'todos'
                || grupo.ciclo === ciclo
            )
            .map(grupo => ({

                numero: grupo.numero,

                ciclo: grupo.ciclo,

                docente: this.gruposService
                    .obtenerDocente(grupo.idDocente)
                    ?.nombre ?? 'Sin docente',

                estudiantes: this.gruposService
                    .obtenerIntegrantes(grupo.id).length

            }));

    }

    // Generar reporte segun el tipo seleccionado

    generarReporte(
        tipo: TipoReporte,
        ciclo: string = 'todos'
    ): DatosReporte {

        const indicadores =
            this.obtenerIndicadores(ciclo);

        // Reporte de candidatos

        if (tipo === 'CANDIDATOS') {

            return {

                titulo: 'Reporte de candidatos al PERA',

                encabezados: [
                    'Carnet',
                    'Estudiante',
                    'CUM',
                    'Avance',
                    'UV requeridas'
                ],

                filas: this.expedientesService
                    .obtenerCandidatos()
                    .map(e => [

                        e.carnet,
                        e.nombre,
                        e.cum.toFixed(2),
                        e.avance + '%',
                        this.expedientesService
                            .calcularUV(e.cum) ?? 0

                    ])

            };

        }

        // Reporte de incorporaciones

        if (tipo === 'INCORPORACIONES') {

            return {

                titulo: 'Reporte de incorporaciones',

                encabezados: [
                    'Carnet',
                    'Estudiante',
                    'CUM',
                    'UV requeridas',
                    'Ciclo',
                    'Estado'
                ],

                filas: this.incorporacionesService
                    .obtenerIncorporaciones()
                    .filter(r =>
                        ciclo === 'todos'
                        || r.ciclo === ciclo
                    )
                    .map(r => [

                        r.estudiante.carnet,
                        r.estudiante.nombre,
                        r.estudiante.cum.toFixed(2),
                        r.uvRequeridas,
                        r.ciclo ?? 'Sin definir',
                        r.estado

                    ])

            };

        }

        // Reporte de grupos

        if (tipo === 'GRUPOS') {

            return {

                titulo: 'Reporte de grupos y docentes',

                encabezados: [
                    'Grupo',
                    'Ciclo',
                    'Docente',
                    'Estudiantes asignados'
                ],

                filas: this.obtenerReporteGrupos(ciclo)
                    .map(grupo => [

                        'Grupo ' + grupo.numero,
                        grupo.ciclo,
                        grupo.docente,
                        grupo.estudiantes

                    ])

            };

        }

        // Reporte de comunicaciones

        if (tipo === 'COMUNICACIONES') {

            return {

                titulo: 'Reporte de comunicaciones',

                encabezados: [
                    'Indicador',
                    'Cantidad'
                ],

                filas: [

                    [
                        'Avisos publicados (todos los ciclos)',
                        indicadores.avisosPublicados
                    ],

                    [
                        'Temarios publicados',
                        indicadores.temariosPublicados
                    ]

                ]

            };

        }

        // Reporte general

        return {

            titulo: 'Reporte general del PERA',

            encabezados: [
                'Indicador',
                'Cantidad'
            ],

            filas: [

                ['Expedientes registrados (global)',
                    indicadores.expedientes],

                ['Candidatos al PERA (global)',
                    indicadores.candidatos],

                ['Estudiantes incorporados',
                    indicadores.incorporados],

                ['Incorporaciones pendientes',
                    indicadores.pendientes],

                ['Estudiantes no elegibles',
                    indicadores.noElegibles],

                ['Grupos registrados',
                    indicadores.grupos],

                ['Docentes asignados',
                    indicadores.docentes],

                ['Estudiantes con grupo',
                    indicadores.asignados],

                ['Estudiantes sin grupo',
                    indicadores.sinGrupo],

                ['Avisos publicados (global)',
                    indicadores.avisosPublicados],

                ['Temarios publicados',
                    indicadores.temariosPublicados]

            ]

        };

    }

    // Calcular porcentajes

    calcularPorcentaje(
        cantidad: number,
        total: number
    ): number {

        if (total === 0) {

            return 0;

        }

        return Math.round(
            cantidad / total * 100
        );

    }

    // Preparar una celda para CSV

    private prepararCelda(
        valor: string | number
    ): string {

        let texto = String(valor);

        // Evitar interpretacion como formula

        if (
            typeof valor === 'string'
            && /^[\s]*[=+\-@]/.test(texto)
        ) {

            texto = "'" + texto;

        }

        return '"' + texto.replace(/"/g, '""') + '"';

    }

    // Exportar reporte en formato CSV

    exportarCSV(reporte: DatosReporte): void {

        const filas = [

            reporte.encabezados,

            ...reporte.filas

        ];

        const contenido = filas.map(
            fila => fila.map(
                valor => this.prepararCelda(valor)
            ).join(';')
        ).join('\r\n');

        const archivo = new Blob(

            ['\uFEFF', contenido],

            {
                type: 'text/csv;charset=utf-8;'
            }

        );

        const url = URL.createObjectURL(archivo);

        const enlace = document.createElement('a');

        enlace.href = url;

        enlace.download =
            'reporte-pera-'
            + new Date().toISOString().slice(0, 10)
            + '.csv';

        document.body.appendChild(enlace);

        enlace.click();

        enlace.remove();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);

    }

}
