
import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { API_URL } from '../config/api.config';

// Sesión del usuario.
// El token JWT lo guarda la API en una cookie HttpOnly (JavaScript no puede leerla);
// aquí solo se guardan los datos de perfil y la hora en que vence la sesión.
// idReferencia: id_egresado para estudiantes; id_usuario para docentes y coordinador.

export type Rol = 'COORDINADOR' | 'DOCENTE' | 'ESTUDIANTE';

export interface UsuarioSesion {
    id: number;
    idReferencia: number;
    nombre: string;
    correo: string;
    rol: Rol;
    expira?: string;
}

// La sesión se renueva cuando hay actividad y le quedan menos de estos minutos
const MINUTOS_PARA_RENOVAR = 20;

export function usuarioSesion(): UsuarioSesion | null {

    try {
        const u = JSON.parse(sessionStorage.getItem('usuario') ?? 'null');
        return u && Number.isInteger(u.idReferencia) ? u : null;
    } catch {
        return null;
    }

}

export function guardarSesion(usuario: UsuarioSesion): void {
    sessionStorage.setItem('usuario', JSON.stringify(usuario));
}

export function cerrarSesion(): void {
    sessionStorage.removeItem('usuario');
}

// Protege las rutas de un rol: sin sesión se vuelve al login.
// Si la cookie ya venció, la API responde 401 y el interceptor cierra la sesión.

export function rolGuard(rol: Rol): CanActivateFn {

    return () => {
        const usuario = usuarioSesion();
        const vigente = !usuario?.expira || new Date(usuario.expira).getTime() > Date.now();
        return usuario?.rol === rol && vigente
            ? true
            : inject(Router).createUrlTree(['/login']);
    };

}

// Mensaje legible de un error de la API

export function mensajeError(error: unknown, porDefecto: string): string {

    if (error instanceof HttpErrorResponse) {

        if (error.status === 0) {
            return 'No se pudo conectar con la API. Comprueba que esté ejecutándose.';
        }

        if (typeof error.error?.mensaje === 'string') {
            return error.error.mensaje;
        }

    }

    return porDefecto;

}

// Envía la cookie de sesión en las peticiones a la API.
// Si la API responde 401 (sesión vencida o inválida), se cierra la sesión.

export const credencialesInterceptor: HttpInterceptorFn = (req, next) => {

    if (!req.url.startsWith(API_URL)) {
        return next(req);
    }

    const router = inject(Router);
    const esLogin = req.url.startsWith(`${API_URL}/auth/login`);

    return next(req.clone({ withCredentials: true })).pipe(
        catchError((error: unknown) => {
            if (!esLogin && error instanceof HttpErrorResponse && error.status === 401 && usuarioSesion()) {
                cerrarSesion();
                void router.navigate(['/login']);
            }
            return throwError(() => error);
        })
    );

};

// Renovación y cierre de la sesión en el servidor

@Injectable({ providedIn: 'root' })
export class SesionService {

    private http = inject(HttpClient);

    private renovando = false;

    // Se llama cuando el usuario tiene actividad: si a la sesión le queda poco, se renueva

    actividad(): void {

        const usuario = usuarioSesion();

        if (!usuario?.expira || this.renovando) {
            return;
        }

        const restante = new Date(usuario.expira).getTime() - Date.now();

        if (restante > MINUTOS_PARA_RENOVAR * 60 * 1000) {
            return;
        }

        this.renovando = true;

        this.http.post<{ expira: string }>(`${API_URL}/auth/renovar`, null).subscribe({
            next: r => {
                const actual = usuarioSesion();
                if (actual) {
                    guardarSesion({ ...actual, expira: r.expira });
                }
                this.renovando = false;
            },
            error: () => this.renovando = false
        });

    }

    // Borra la cookie en la API y los datos locales

    salir(): void {
        this.http.post(`${API_URL}/auth/salir`, null).subscribe({ error: () => {} });
        cerrarSesion();
    }

}
