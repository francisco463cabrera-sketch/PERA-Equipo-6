import { Component, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { API_URL } from '../../config/api.config';

interface UsuarioSesion {
    id: number;
    idReferencia: number | null;
    nombre: string;
    correo: string;
    rol: string;
    expira: string;
}

@Component({
    selector: 'app-login',
    imports: [FormsModule],
    templateUrl: './login.html',
    styleUrl: './login.css'
})
export class Login {
    correo = '';
    contrasena = '';
    rol = 'ESTUDIANTE';
    mostrarContrasena = false;
    mensaje = '';
    cargando = false;

    constructor(
        private router: Router,
        private http: HttpClient,
        private detector: ChangeDetectorRef
    ) {}

    cambiarVisibilidad(): void {
        this.mostrarContrasena = !this.mostrarContrasena;
    }

    iniciarSesion(): void {
        if (this.cargando) return;
        this.mensaje = '';

        if (!this.correo.trim() || !this.contrasena.trim()) {
            this.mensaje = 'Completa todos los campos.';
            return;
        }

        sessionStorage.removeItem('usuario');
        this.cargando = true;
        this.http.post<UsuarioSesion>(`${API_URL}/auth/login`, {
            correo: this.correo.trim().toLowerCase(),
            contrasena: this.contrasena
        }).pipe(finalize(() => {
            this.cargando = false;
            this.detector.markForCheck();
        })).subscribe({
            next: (usuario) => {
                const rolServidor = usuario.rol?.toUpperCase();
                const rutas: Record<string, string> = {
                    COORDINADOR: '/coordinador/inicio',
                    DOCENTE: '/docente/inicio',
                    ESTUDIANTE: '/estudiante/inicio'
                };

                if (!Object.prototype.hasOwnProperty.call(rutas, rolServidor)) {
                    this.mensaje = 'El usuario no tiene un rol válido.';
                    return;
                }

                if (rolServidor !== this.rol) {
                    this.mensaje = 'Selecciona el tipo de usuario correspondiente a tu cuenta.';
                    return;
                }

                // Solo datos de perfil; no se almacena la contraseña.
                sessionStorage.setItem('usuario', JSON.stringify({
                    id: usuario.id,
                    idReferencia: usuario.idReferencia,
                    nombre: usuario.nombre,
                    correo: usuario.correo,
                    rol: rolServidor,
                    expira: usuario.expira
                }));
                this.contrasena = '';
                void this.router.navigate([rutas[rolServidor]]);
            },
            error: (error: HttpErrorResponse) => {
                if (error.status === 0) {
                    this.mensaje = 'No se pudo conectar con la API. Comprueba que esté ejecutándose.';
                } else if (error.status === 401) {
                    this.mensaje = 'Correo o contraseña incorrectos.';
                } else if (error.status === 400) {
                    this.mensaje = 'Revisa los datos ingresados.';
                } else {
                    this.mensaje = 'No se pudo iniciar sesión. Intenta nuevamente.';
                }
            }
        });
    }

    irRegistro(): void {
        void this.router.navigate(['/registro']);
    }
}
