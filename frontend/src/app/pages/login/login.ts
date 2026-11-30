
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

@Component({
    selector: 'app-login',
    imports: [FormsModule],
    templateUrl: './login.html',
    styleUrl: './login.css'
})

export class Login {

    constructor(private router: Router) {}

    // Datos ingresados por el usuario

    correo: string = '';
    contrasena: string = '';

    // Rol seleccionado

    rol: string = 'ESTUDIANTE';

    // Estado de la contraseña

    mostrarContrasena: boolean = false;

    // Mensajes del sistema

    mensaje: string = '';

    // Mostrar u ocultar contraseña

    cambiarVisibilidad(): void {

        this.mostrarContrasena =
            !this.mostrarContrasena;

    }

    // Iniciar sesión

    iniciarSesion(): void {

        if (
            this.correo.trim() === '' ||
            this.contrasena.trim() === ''
        ) {

            this.mensaje =
                'Completa todos los campos.';

            return;

        }

        // Provisional: sin API, cada rol entra directo a su panel //API
        // Con la API, el rol lo define la respuesta del servidor y no el selector.

        if (this.rol === 'ESTUDIANTE') {

            this.router.navigate(['/estudiante/inicio']);

            return;

        }

        if (this.rol === 'DOCENTE') {

            this.router.navigate(['/docente/inicio']);

            return;

        }

        this.mensaje =
            'Formulario válido. Conexión con la API pendiente.';

    }

    // Registro de estudiantes

    irRegistro(): void {

        this.router.navigate(['/registro']);

    }

}
