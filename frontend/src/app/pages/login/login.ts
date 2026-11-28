
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'app-login',
    imports: [FormsModule],
    templateUrl: './login.html',
    styleUrl: './login.css'
})

export class Login {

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

        this.mensaje =
            'Formulario válido. Conexión con la API pendiente.';

    }

    // Registro de estudiantes

    irRegistro(): void {

        this.mensaje =
            'Módulo de registro pendiente de implementar.';

    }

}
