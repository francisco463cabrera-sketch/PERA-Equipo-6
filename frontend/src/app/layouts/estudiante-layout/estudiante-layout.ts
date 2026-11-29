
import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

import { Header } from '../../shared/header/header';
import { OpcionMenu, Sidebar } from '../../shared/sidebar/sidebar';
import { EstudianteDatos } from '../../services/estudiante-datos';

// Tiempo de inactividad antes de cerrar la sesión (RNF-4)

const MINUTOS_INACTIVIDAD = 30;

@Component({
    selector: 'app-estudiante-layout',
    imports: [RouterOutlet, Header, Sidebar],
    templateUrl: './estudiante-layout.html',
    styleUrl: './estudiante-layout.css'
})

export class EstudianteLayout implements OnInit, OnDestroy {

    // Opciones del menú del estudiante

    opciones: OpcionMenu[] = [

        { nombre: 'Inicio', icono: 'bi-grid', ruta: '/estudiante/inicio' },

        { nombre: 'Avisos', icono: 'bi-megaphone', ruta: '/estudiante/avisos' },

        { nombre: 'Consultas', icono: 'bi-calendar-event', ruta: '/estudiante/consultas' },

        { nombre: 'Seguimiento', icono: 'bi-clipboard-data', ruta: '/estudiante/seguimiento' },

        { nombre: 'Temarios', icono: 'bi-book', ruta: '/estudiante/temarios' }

    ];

    private temporizador?: ReturnType<typeof setTimeout>;

    constructor(
        private router: Router,
        public datos: EstudianteDatos
    ) {}

    ngOnInit(): void {
        this.reiniciarTemporizador();
    }

    ngOnDestroy(): void {
        clearTimeout(this.temporizador);
    }

    // Cualquier actividad reinicia el conteo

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
