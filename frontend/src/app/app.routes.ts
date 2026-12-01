


import { Routes } from '@angular/router';

// Componente de inicio de sesion

import { Login } from './pages/login/login';

import { rolGuard } from './services/sesion';

// Layout del coordinador

import { CoordinadorLayout } from './layouts/coordinador-layout/coordinador-layout';

// Componentes del coordinador

import { Inicio } from './pages/coordinador/inicio/inicio';

import { Expedientes } from './pages/coordinador/expedientes/expedientes';

import { Candidatos } from './pages/coordinador/candidatos/candidatos';

import { Incorporaciones } from './pages/coordinador/incorporaciones/incorporaciones';

import { Grupos } from './pages/coordinador/grupos/grupos';

import { Avisos } from './pages/coordinador/avisos/avisos';

import { Temarios } from './pages/coordinador/temarios/temarios';

import { Consultas } from './pages/coordinador/consultas/consultas';

import { Reportes } from './pages/coordinador/reportes/reportes';


export const routes: Routes = [

    // Redireccion inicial

    {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full'
    },

    // Inicio de sesion

    {
        path: 'login',
        component: Login
    },

    // Ruta principal del coordinador

    {
        path: 'coordinador',
        canActivate: [rolGuard('COORDINADOR')],
        component: CoordinadorLayout,

        children: [

            {
                path: '',
                redirectTo: 'inicio',
                pathMatch: 'full'
            },

            {
                path: 'inicio',
                component: Inicio
            },

            {
                path: 'expedientes',
                component: Expedientes
            },

            {
                path: 'candidatos',
                component: Candidatos
            },

            {
                path: 'incorporaciones',
                component: Incorporaciones
            },

            {
                path: 'grupos',
                component: Grupos
            },

            {
                path: 'avisos',
                component: Avisos
            },

            {
                path: 'temarios',
                component: Temarios
            },

            {
                path: 'consultas',
                component: Consultas
            },

            {
                path: 'reportes',
                component: Reportes
            }

        ]

    },

    // Registro publico del estudiante (RF-1)

    {
        path: 'registro',
        loadComponent: () =>
            import('./pages/registro/registro').then(m => m.Registro)
    },

    // Modulo del estudiante (RF-15, RF-16, RF-17, RF-19, RF-5, RF-7)

    {
        path: 'estudiante',
        canActivate: [rolGuard('ESTUDIANTE')],
        loadComponent: () =>
            import('./layouts/estudiante-layout/estudiante-layout')
                .then(m => m.EstudianteLayout),
        children: [

            { path: '', redirectTo: 'inicio', pathMatch: 'full' },

            {
                path: 'inicio',
                loadComponent: () =>
                    import('./pages/estudiante/inicio/inicio').then(m => m.InicioEstudiante)
            },

            {
                path: 'avisos',
                loadComponent: () =>
                    import('./pages/estudiante/avisos/avisos').then(m => m.AvisosEstudiante)
            },

            {
                path: 'consultas',
                loadComponent: () =>
                    import('./pages/estudiante/consultas/consultas').then(m => m.ConsultasEstudiante)
            },

            {
                path: 'seguimiento',
                loadComponent: () =>
                    import('./pages/estudiante/seguimiento/seguimiento').then(m => m.SeguimientoEstudiante)
            },

            {
                path: 'temarios',
                loadComponent: () =>
                    import('./pages/estudiante/temarios/temarios').then(m => m.TemariosEstudiante)
            }

        ]
    },

    // Modulo del docente tutor

    {
        path: 'docente',
        canActivate: [rolGuard('DOCENTE')],
        loadComponent: () =>
            import('./layouts/docente-layout/docente-layout')
                .then(m => m.DocenteLayout),
        children: [

            { path: '', redirectTo: 'inicio', pathMatch: 'full' },

            {
                path: 'inicio',
                loadComponent: () =>
                    import('./pages/docente/inicio/inicio').then(m => m.InicioDocente)
            },

            {
                path: 'grupo',
                loadComponent: () =>
                    import('./pages/docente/grupo/grupo').then(m => m.GrupoDocente)
            },

            {
                path: 'asistencia',
                loadComponent: () =>
                    import('./pages/docente/asistencia/asistencia').then(m => m.AsistenciaDocente)
            },

            {
                path: 'seguimiento',
                loadComponent: () =>
                    import('./pages/docente/seguimiento/seguimiento').then(m => m.SeguimientoDocente)
            },

            {
                path: 'consultas',
                loadComponent: () =>
                    import('./pages/docente/consultas/consultas').then(m => m.ConsultasDocente)
            },

            {
                path: 'temarios',
                loadComponent: () =>
                    import('./pages/docente/temarios/temarios').then(m => m.TemariosDocente)
            }

        ]
    },

    // Ruta no encontrada

    {
        path: '**',
        redirectTo: 'login'
    }

];

