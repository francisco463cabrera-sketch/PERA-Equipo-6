
import { Component } from '@angular/core';
import { Router } from '@angular/router';

@Component({
    selector: 'app-header',
    imports: [],
    templateUrl: './header.html',
    styleUrl: './header.css'
})

export class Header {

    // Estado de los menus desplegables

    mostrarPerfil: boolean = false;

    mostrarNotificaciones: boolean = false;

    constructor(private router: Router) {}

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

    // Cierre de sesion provisional

    cerrarSesion(): void {

        this.mostrarPerfil = false;

        this.router.navigate(['/login']);

    }

}
