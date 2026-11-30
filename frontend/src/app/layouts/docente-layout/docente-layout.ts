
import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

import { Header } from '../../shared/header/header';
import { OpcionMenu, Sidebar } from '../../shared/sidebar/sidebar';
import { DocenteDatos } from '../../services/docente-datos';

// Tiempo de inactividad antes de cerrar la sesión (RNF-4)

const MINUTOS_INACTIVIDAD = 30;

@Component({
    selector: 'app-docente-layout',
    imports: [RouterOutlet, Header, Sidebar],
    templateUrl: './docente-layout.html',
    styleUrl: './docente-layout.css'
})

export class DocenteLayout implements OnInit, OnDestroy {

    // Opciones del menú del docente tutor

    opciones: OpcionMenu[] = [

        { nombre: 'Inicio', icono: 'bi-grid', ruta: '/docente/inicio' },

        { nombre: 'Mi grupo', icono: 'bi-people', ruta: '/docente/grupo' },

        { nombre: 'Asistencia', icono: 'bi-calendar-check', ruta: '/docente/asistencia' },

        { nombre: 'Seguimiento', icono: 'bi-clipboard-data', ruta: '/docente/seguimiento' },

        { nombre: 'Consultas', icono: 'bi-calendar-event', ruta: '/docente/consultas' },

        { nombre: 'Temarios', icono: 'bi-book', ruta: '/docente/temarios' }

    ];

    private temporizador?: ReturnType<typeof setTimeout>;

    constructor(
        private router: Router,
        public datos: DocenteDatos
    ) {}

    ngOnInit(): void {
        this.reiniciarTemporizador();
    }

    ngOnDestroy(): void {
        clearTimeout(this.temporizador);
    }

    // Cualquier actividad reinicia el conteo
    // //API: al conectar la autenticación, cerrar también el token de sesión

    @HostListener('document:click')
    @HostListener('document:keydown')
    @HostListener('document:mousemove')
    reiniciarTemporizador(): void {

        clearTimeout(this.temporizador);

        this.temporizador = setTimeout(
            () => this.router.navigate(['/login']),
            MINUTOS_INACTIVIDAD * 60 * 1000
        );

    }

}
