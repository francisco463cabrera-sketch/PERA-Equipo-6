
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { DocenteDatos } from '../../../services/docente-datos';

// Gestión de la bitácora de avances por cómputo (RF-13).
// Lo que el docente guarda aquí es lo que el estudiante ve en su seguimiento.

const MINIMO_CALIFICACION = 0;
const MAXIMO_CALIFICACION = 10;

@Component({
    selector: 'app-seguimiento-docente',
    imports: [FormsModule],
    templateUrl: './seguimiento.html',
    styleUrl: './seguimiento.css'
})

export class SeguimientoDocente {

    datos = inject(DocenteDatos);

    // Cómputo mostrado (por defecto, el más reciente)

    idComputo = signal<number>(
        this.datos.computos[this.datos.computos.length - 1]?.id ?? 0
    );

    // Estudiante elegido (null = ninguno)

    idEstudiante = signal<number | null>(null);

    // Campos del formulario

    temas: string = '';
    avances: string = '';
    observaciones: string = '';
    calificacion: number | null = null;

    // Mensajes

    error = signal('');
    exito = signal('');

    computo = computed(() =>
        this.datos.computos.find(c => c.id === this.idComputo()) ?? null
    );

    estudianteElegido = computed(() =>
        this.datos.estudiantes().find(e => e.id === this.idEstudiante()) ?? null
    );

    seleccionarComputo(id: number): void {
        this.idComputo.set(id);
        this.cargarFormulario();
    }

    seleccionarEstudiante(id: number | null): void {
        this.idEstudiante.set(id);
        this.cargarFormulario();
    }

    // Carga en el formulario la bitácora guardada (o lo deja vacío)

    private cargarFormulario(): void {

        this.error.set('');
        this.exito.set('');

        const idEstudiante = this.idEstudiante();

        const bitacora = idEstudiante === null
            ? null
            : this.datos.bitacoraDe(this.idComputo(), idEstudiante);

        this.temas = bitacora?.temas ?? '';
        this.avances = bitacora?.avances ?? '';
        this.observaciones = bitacora?.observaciones ?? '';
        this.calificacion = bitacora?.calificacion ?? null;

    }

    // Validar y guardar la bitácora

    guardar(): void {

        this.exito.set('');

        const idEstudiante = this.idEstudiante();

        if (idEstudiante === null) {
            this.error.set('Selecciona un estudiante.');
            return;
        }

        if (this.temas.trim() === '' || this.avances.trim() === '') {
            this.error.set('Los campos Temas y Avances son obligatorios.');
            return;
        }

        // La calificación es opcional, pero si se escribe debe ser válida

        if (
            this.calificacion !== null &&
            (this.calificacion < MINIMO_CALIFICACION || this.calificacion > MAXIMO_CALIFICACION)
        ) {
            this.error.set(
                'La calificación debe estar entre ' + MINIMO_CALIFICACION +
                ' y ' + MAXIMO_CALIFICACION + '.'
            );
            return;
        }

        // //API: aquí se envía la bitácora al backend (ver DocenteDatos.guardarBitacora)

        this.datos.guardarBitacora({
            idComputo: this.idComputo(),
            idEstudiante,
            temas: this.temas.trim(),
            avances: this.avances.trim(),
            observaciones: this.observaciones.trim() === '' ? null : this.observaciones.trim(),
            calificacion: this.calificacion
        });

        this.error.set('');
        this.exito.set('Bitácora guardada correctamente.');

    }

}
