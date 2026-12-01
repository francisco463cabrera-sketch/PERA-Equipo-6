
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { EstudianteDatos } from '../../services/estudiante-datos';
import { mensajeError } from '../../services/sesion';

// Registro del estudiante y carga de su récord en PDF (RF-1, CU-E01, CU-E02)

const TAMANO_MAXIMO_MB = 10;

@Component({
    selector: 'app-registro',
    imports: [FormsModule, RouterLink],
    templateUrl: './registro.html',
    styleUrl: './registro.css'
})

export class Registro {

    // Datos del formulario

    nombre: string = '';
    carnet: string = '';
    correo: string = '';
    telefono: string = '';
    contrasena: string = '';
    confirmacion: string = '';

    recordPdf: File | null = null;

    // Estado de la pantalla

    mostrarContrasena: boolean = false;

    errores: Record<string, string> = {};

    mensaje: string = '';

    registrado: boolean = false;

    enviando: boolean = false;

    constructor(
        private router: Router,
        private datos: EstudianteDatos,
        private detector: ChangeDetectorRef
    ) {}

    cambiarVisibilidad(): void {
        this.mostrarContrasena = !this.mostrarContrasena;
    }

    // CU-E02: validar el archivo adjunto (solo PDF)

    seleccionarArchivo(evento: Event): void {

        const entrada = evento.target as HTMLInputElement;
        const archivo = entrada.files?.[0] ?? null;

        this.recordPdf = null;
        delete this.errores['recordPdf'];

        if (!archivo) {
            return;
        }

        const esPdf =
            archivo.type === 'application/pdf' ||
            archivo.name.toLowerCase().endsWith('.pdf');

        if (!esPdf) {
            this.errores['recordPdf'] = 'El archivo debe estar en formato PDF.';
            entrada.value = '';
            return;
        }

        if (archivo.size > TAMANO_MAXIMO_MB * 1024 * 1024) {
            this.errores['recordPdf'] =
                'El archivo no debe superar ' + TAMANO_MAXIMO_MB + ' MB.';
            entrada.value = '';
            return;
        }

        this.recordPdf = archivo;

    }

    // CU-E01 paso 4: el sistema valida la información

    private validar(): boolean {

        const errores: Record<string, string> = {};

        if (this.nombre.trim().length < 3) {
            errores['nombre'] = 'Ingresa tu nombre completo.';
        }

        // Ejemplo de carnet UES: dos letras y cinco dígitos (CG25010)
        if (!/^[A-Za-z]{2}\d{5}$/.test(this.carnet.trim())) {
            errores['carnet'] = 'El carnet debe tener 2 letras y 5 números (ej. CG25010).';
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.correo.trim())) {
            errores['correo'] = 'Ingresa un correo electrónico válido.';
        }

        if (this.telefono.trim() !== '' && !/^[\d\s-]{8,20}$/.test(this.telefono.trim())) {
            errores['telefono'] = 'Ingresa un teléfono válido.';
        }

        if (this.contrasena.length < 8) {
            errores['contrasena'] = 'La contraseña debe tener al menos 8 caracteres.';
        }

        if (this.confirmacion !== this.contrasena) {
            errores['confirmacion'] = 'Las contraseñas no coinciden.';
        }

        if (!this.recordPdf && !this.errores['recordPdf']) {
            errores['recordPdf'] = 'Adjunta tu récord académico en PDF.';
        }

        // Se conserva el error del archivo, si lo hay
        this.errores = { ...errores, ...(this.errores['recordPdf'] ? { recordPdf: this.errores['recordPdf'] } : {}) };

        return Object.keys(this.errores).length === 0;

    }

    // CU-E01 pasos 5 y 6: confirmar y crear la cuenta

    registrar(): void {

        if (this.enviando) {
            return;
        }

        this.mensaje = '';

        if (!this.validar()) {
            this.mensaje = 'Revisa los campos marcados.';
            return;
        }

        this.enviando = true;

        this.datos.registrar({
            nombre: this.nombre,
            carnet: this.carnet,
            correo: this.correo,
            telefono: this.telefono,
            contrasena: this.contrasena,
            recordPdf: this.recordPdf!
        }).pipe(finalize(() => {
            this.enviando = false;
            this.detector.markForCheck();
        })).subscribe({
            next: () => {
                this.contrasena = '';
                this.confirmacion = '';
                this.registrado = true;
            },
            error: (e: HttpErrorResponse) => {

                // Flujo 4b: la cuenta ya existe
                if (e.status === 409) {
                    const campo = e.error?.campo === 'carnet' ? 'carnet' : 'correo';
                    this.errores[campo] = campo === 'carnet'
                        ? 'Ya existe una cuenta con este carnet.'
                        : 'Ya existe una cuenta con este correo.';
                    this.mensaje = 'Ya estás registrado. Inicia sesión.';
                    return;
                }

                // Errores de validación del servidor, campo por campo
                if (e.status === 400 && e.error?.errores) {
                    this.errores = { ...this.errores, ...e.error.errores };
                }

                this.mensaje = mensajeError(e, 'No se pudo completar el registro. Intenta nuevamente.');

            }
        });

    }

    irLogin(): void {
        this.router.navigate(['/login']);
    }

}
