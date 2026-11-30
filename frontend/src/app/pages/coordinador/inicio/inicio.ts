
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
    selector: 'app-inicio',
    imports: [RouterLink],
    templateUrl: './inicio.html',
    styleUrl: './inicio.css'
})

export class Inicio {

    // Datos provisionales para el desarrollo

    indicadores = [

        {
            titulo: 'Estudiantes registrados',
            cantidad: 32,
            icono: 'bi-people'
        },

        {
            titulo: 'Candidatos al PERA',
            cantidad: 24,
            icono: 'bi-person-lines-fill'
        },

        {
            titulo: 'Estudiantes incorporados',
            cantidad: 18,
            icono: 'bi-person-check'
        },

        {
            titulo: 'Grupos activos',
            cantidad: 3,
            icono: 'bi-diagram-3'
        }

    ];

    // Clasificacion por CUM

    rangosCum = [

        {
            rango: '6.00 - 6.33',
            uv: 16,
            cantidad: 8
        },

        {
            rango: '6.34 - 6.66',
            uv: 12,
            cantidad: 10
        },

        {
            rango: '6.67 - 6.99',
            uv: 8,
            cantidad: 6
        }

    ];

    // Accesos rapidos

    accesos = [

        {
            titulo: 'Consultar expedientes',
            icono: 'bi-folder2-open',
            ruta: '/coordinador/expedientes'
        },

        {
            titulo: 'Consultar candidatos',
            icono: 'bi-people',
            ruta: '/coordinador/candidatos'
        },

        {
            titulo: 'Gestionar incorporaciones',
            icono: 'bi-person-check',
            ruta: '/coordinador/incorporaciones'
        },

        {
            titulo: 'Gestionar grupos',
            icono: 'bi-diagram-3',
            ruta: '/coordinador/grupos'
        },

        {
            titulo: 'Publicar aviso',
            icono: 'bi-megaphone',
            ruta: '/coordinador/avisos'
        },

        {
            titulo: 'Consultar reportes',
            icono: 'bi-bar-chart',
            ruta: '/coordinador/reportes'
        }

    ];

    // Actividad reciente de demostracion

    actividades = [

        {
            id: 1,
            titulo: 'Nuevo estudiante registrado',
            descripcion: 'Se recibió un expediente académico.',
            fecha: '29/11/2026',
            icono: 'bi-person-plus'
        },

        {
            id: 2,
            titulo: 'Incorporación confirmada',
            descripcion: 'Un estudiante fue incorporado al PERA.',
            fecha: '28/11/2026',
            icono: 'bi-person-check'
        },

        {
            id: 3,
            titulo: 'Aviso publicado',
            descripcion: 'Se publicó un aviso académico.',
            fecha: '27/11/2026',
            icono: 'bi-megaphone'
        }

    ];

    // Calcular el porcentaje para las barras

    calcularPorcentaje(cantidad: number): number {

        let total = 0;

        for (const rango of this.rangosCum) {

            total += rango.cantidad;

        }

        if (total === 0) {

            return 0;

        }

        return (cantidad / total) * 100;

    }

}
