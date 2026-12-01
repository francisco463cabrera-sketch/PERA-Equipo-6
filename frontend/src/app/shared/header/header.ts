
import { Component, input } from '@angular/core';
import { Router } from '@angular/router';

import { SesionService } from '../../services/sesion';

@Component({
    selector: 'app-header',
    imports: [],
    templateUrl: './header.html',
    styleUrl: './header.css'
})

export class Header {

    // Textos del encabezado (por defecto, panel del coordinador)

    titulo = input('Panel del coordinador');

    usuario = input('Coordinador');

    detalle = input('UES - FMO');

    cargo = input('Coordinador de carrera');

    // Estado de los menus desplegables

    mostrarPerfil: boolean = false;

    mostrarNotificaciones: boolean = false;

    constructor(
        private router: Router,
        private sesion: SesionService
    ) {}

    // Mostrar u ocultar el perfil

    alternarPerfil(): void {

        this.mostrarPerfil = !this.mostrarPerfil;

        this.mostrarNotificaciones = false;

    }

    // Mostrar u ocultar notificaciones

    alternarNotificaciones(): void {

        this.mostrarNotificaciones =
            !this.mostrarNotificaciones;

        this.mostrarPerfil = false;

    }

    // Cierre de sesion: se borran los datos del usuario

    cerrarSesion(): void {

        this.mostrarPerfil = false;

        this.sesion.salir();

        this.router.navigate(['/login']);

    }

}
