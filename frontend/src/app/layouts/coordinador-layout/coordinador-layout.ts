
import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

import { Sidebar } from '../../shared/sidebar/sidebar';
import { Header } from '../../shared/header/header';
import { SesionService } from '../../services/sesion';

// Tiempo de inactividad antes de cerrar la sesión (RNF-4)

const MINUTOS_INACTIVIDAD = 30;

@Component({
    selector: 'app-coordinador-layout',

    imports: [
        Sidebar,
        Header,
        RouterOutlet
    ],

    templateUrl: './coordinador-layout.html',
    styleUrl: './coordinador-layout.css'
})

export class CoordinadorLayout implements OnInit, OnDestroy {

    private temporizador?: ReturnType<typeof setTimeout>;

    constructor(
        private router: Router,
        private sesion: SesionService
    ) {}

    ngOnInit(): void {
        this.reiniciarTemporizador();
    }

    ngOnDestroy(): void {
        clearTimeout(this.temporizador);
    }

    // Cualquier actividad reinicia el conteo y, si hace falta, renueva la sesión en la API

    @HostListener('document:click')
    @HostListener('document:keydown')
    @HostListener('document:mousemove')
    reiniciarTemporizador(): void {

        clearTimeout(this.temporizador);

        this.sesion.actividad();

        this.temporizador = setTimeout(
            () => {
                this.sesion.salir();
                void this.router.navigate(['/login']);
            },
            MINUTOS_INACTIVIDAD * 60 * 1000
        );

    }

}
