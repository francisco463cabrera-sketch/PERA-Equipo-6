
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ClaseGrupo } from '../../../models/docente.models';
import { DocenteDatos } from '../../../services/docente-datos';

// Registro de asistencia por clase (RF-12).

@Component({
    selector: 'app-asistencia-docente',
    imports: [FormsModule, DatePipe],
    templateUrl: './asistencia.html',
    styleUrl: './asistencia.css'
})

export class AsistenciaDocente {

    datos = inject(DocenteDatos);

    // Cómputo mostrado (por defecto, el más reciente)

    idComputo = signal<number>(
        this.datos.computos[this.datos.computos.length - 1]?.id ?? 0
    );

    // Clase abierta para registrar asistencia

    idClase = signal<number | null>(null);

    // Asistencia en edición: id del estudiante -> asistió
    // No se guarda hasta pulsar "Guardar asistencia"

    presentes = signal<Record<number, boolean>>({});

    // Formulario de nueva clase

    fecha: string = '';
    horaInicio: string = '';
    horaFin: string = '';

    // Mensajes

    error = signal('');
    exito = signal('');

    computo = computed(() =>
        this.datos.computos.find(c => c.id === this.idComputo()) ?? null
    );

    // Clases del cómputo, de la más antigua a la más reciente

    clases = computed(() =>
        this.datos.clases()
            .filter(c => c.idComputo === this.idComputo())
            .sort((a, b) =>
                (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio)
            )
    );

    claseAbierta = computed(() =>
        this.clases().find(c => c.id === this.idClase()) ?? null
    );

    // Cambiar de cómputo cierra la clase abierta

    seleccionarComputo(id: number): void {
        this.idComputo.set(id);
        this.idClase.set(null);
        this.limpiarMensajes();
    }

    // Abrir una clase: carga la asistencia guardada.
    // Si todavía no tiene registro, todos inician como presentes.

    abrirClase(clase: ClaseGrupo): void {

        this.limpiarMensajes();

        this.idClase.set(clase.id);

        if (this.datos.claseRegistrada(clase.id)) {

            this.presentes.set(this.datos.asistenciaDeClase(clase.id));

        } else {

            const todos: Record<number, boolean> = {};

            for (const e of this.datos.estudiantes()) {
                todos[e.id] = true;
            }

            this.presentes.set(todos);

        }

    }

    // Cambiar la asistencia de un estudiante

    alternar(idEstudiante: number): void {

        this.exito.set('');

        this.presentes.update(p => ({ ...p, [idEstudiante]: !p[idEstudiante] }));

    }

    // Marcar a todos como presentes o ausentes

    marcarTodos(valor: boolean): void {

        this.exito.set('');

        const todos: Record<number, boolean> = {};

        for (const e of this.datos.estudiantes()) {
            todos[e.id] = valor;
        }

        this.presentes.set(todos);

    }

    // Guardar la asistencia de la clase abierta

    guardar(): void {

        const id = this.idClase();

        if (id === null) {
            return;
        }

        // //API: aquí se envía la asistencia al backend (ver DocenteDatos.guardarAsistencia)

        this.datos.guardarAsistencia(id, this.presentes());

        this.error.set('');
        this.exito.set('Asistencia guardada correctamente.');

    }

    // Registrar una clase nueva en el cómputo

    crearClase(): void {

        this.exito.set('');

        if (!this.fecha || !this.horaInicio || !this.horaFin) {
            this.error.set('Completa la fecha, la hora de inicio y la hora de fin.');
            return;
        }

        if (this.horaFin <= this.horaInicio) {
            this.error.set('La hora de fin debe ser posterior a la hora de inicio.');
            return;
        }

        const computo = this.computo();

        // La clase debe caer dentro de las fechas del cómputo

        if (computo && (this.fecha < computo.fechaInicio || this.fecha > computo.fechaFin)) {
            this.error.set('La fecha debe estar dentro del período del cómputo.');
            return;
        }

        // //API: aquí se envía la clase al backend (ver DocenteDatos.crearClase)

        const clase = this.datos.crearClase(
            this.idComputo(),
            this.fecha,
            this.horaInicio,
            this.horaFin
        );

        if (!clase) {
            this.error.set('Ya existe una clase que se cruza con ese horario.');
            return;
        }

        this.fecha = '';
        this.horaInicio = '';
        this.horaFin = '';

        // Se abre la clase nueva para registrar la asistencia de inmediato

        this.abrirClase(clase);

        this.exito.set('Clase registrada. Marca la asistencia y guarda.');

    }

    private limpiarMensajes(): void {
        this.error.set('');
        this.exito.set('');
    }

}
