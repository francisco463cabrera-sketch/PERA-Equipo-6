
import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

import { Header } from '../../shared/header/header';
import { SesionService } from '../../services/sesion';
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
        public datos: DocenteDatos,
        private sesion: SesionService
    ) {}

    ngOnInit(): void {
        this.datos.iniciar();
        this.reiniciarTemporizador();
    }

    ngOnDestroy(): void {
        clearTimeout(this.temporizador);
    }

    // Cambiar el grupo con el que se trabaja (docente con varios grupos)

    cambiarGrupo(evento: Event): void {
        this.datos.seleccionarGrupo(Number((evento.target as HTMLSelectElement).value));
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
