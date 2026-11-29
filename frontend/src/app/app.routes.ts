

import { Routes } from '@angular/router';

// Componente de inicio de sesion

import { Login } from './pages/login/login';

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

    // Ruta no encontrada

    {
        path: '**',
        redirectTo: 'login'
    }

];

// parte de digna 




