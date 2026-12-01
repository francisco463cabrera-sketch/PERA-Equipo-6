
import { Component, input } from '@angular/core';

import {
    Router,
    RouterLink,
    RouterLinkActive
} from '@angular/router';

import { SesionService } from '../../services/sesion';

export interface OpcionMenu {
    nombre: string;
    icono: string;
    ruta: string;
}

@Component({
    selector: 'app-sidebar',
    imports: [RouterLink, RouterLinkActive],
    templateUrl: './sidebar.html',
    styleUrl: './sidebar.css'
})

export class Sidebar {

    constructor(
        private router: Router,
        private sesion: SesionService
    ) {}

    // Texto sobre el menú (por defecto, coordinador)

    tituloMenu = input('COORDINADOR');

    // Opciones del menú (por defecto, las del coordinador)

    opciones = input<OpcionMenu[]>([

        {
            nombre: 'Inicio',
            icono: 'bi-grid',
            ruta: '/coordinador/inicio'
        },

        {
            nombre: 'Expedientes',
            icono: 'bi-folder2-open',
            ruta: '/coordinador/expedientes'
        },

        {
            nombre: 'Candidatos',
            icono: 'bi-people',
            ruta: '/coordinador/candidatos'
        },

        {
            nombre: 'Incorporaciones',
            icono: 'bi-person-check',
            ruta: '/coordinador/incorporaciones'
        },

        {
            nombre: 'Grupos',
            icono: 'bi-diagram-3',
            ruta: '/coordinador/grupos'
        },

        {
            nombre: 'Avisos',
            icono: 'bi-megaphone',
            ruta: '/coordinador/avisos'
        },

        {
            nombre: 'Temarios',
            icono: 'bi-book',
            ruta: '/coordinador/temarios'
        },

        {
            nombre: 'Consultas',
            icono: 'bi-calendar-event',
            ruta: '/coordinador/consultas'
        },

        {
            nombre: 'Reportes',
            icono: 'bi-bar-chart',
            ruta: '/coordinador/reportes'
        }

    ]);

    // Cierre de sesión: se borran los datos del usuario

    cerrarSesion(): void {

        this.sesion.salir();

        this.router.navigate(['/login']);

    }

}
