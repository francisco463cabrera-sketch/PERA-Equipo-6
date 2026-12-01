
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import { ClaseGrupo } from '../../../models/docente.models';
import { DocenteDatos } from '../../../services/docente-datos';
import { mensajeError } from '../../../services/sesion';

// Registro de cómputos, clases y asistencia por clase (RF-12).

@Component({
    selector: 'app-asistencia-docente',
    imports: [FormsModule, DatePipe],
    templateUrl: './asistencia.html',
    styleUrl: './asistencia.css'
})

export class AsistenciaDocente {

    datos = inject(DocenteDatos);

    // Cómputo elegido (null = el más reciente)

    private elegido = signal<number | null>(null);

    idComputo = computed(() => {

        const computos = this.datos.computos();

        return computos.find(c => c.id === this.elegido())?.id
            ?? computos[computos.length - 1]?.id
            ?? 0;

    });

    // Clase abierta para registrar asistencia

    idClase = signal<number | null>(null);

    // Asistencia en edición: id del estudiante -> asistió
    // No se guarda hasta pulsar "Guardar asistencia"

    presentes = signal<Record<number, boolean>>({});

    // Formulario de nuevo cómputo

    computoInicio: string = '';
    computoFin: string = '';

    // Formulario de nueva clase

    fecha: string = '';
    horaInicio: string = '';
    horaFin: string = '';

    // Mensajes y estado

    error = signal('');
    errorComputo = signal('');
    errorAsistencia = signal('');
    exito = signal('');
    enviando = signal(false);

    sinGrupo = computed(() =>
        !this.datos.cargando() && this.datos.perfil().numeroGrupo === 0
    );

    computo = computed(() =>
        this.datos.computos().find(c => c.id === this.idComputo()) ?? null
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
        this.elegido.set(id);
        this.idClase.set(null);
        this.limpiarMensajes();
    }

    // Registrar un cómputo nuevo; queda seleccionado

    crearComputo(): void {

        this.limpiarMensajes();

        if (!this.computoInicio || !this.computoFin) {
            this.errorComputo.set('Completa la fecha de inicio y la de fin.');
            return;
        }

        if (this.computoFin < this.computoInicio) {
            this.errorComputo.set('La fecha de fin debe ser posterior a la de inicio.');
            return;
        }

        this.enviando.set(true);

        this.datos.crearComputo(this.computoInicio, this.computoFin)
            .pipe(finalize(() => this.enviando.set(false)))
            .subscribe({
                next: computo => {
                    this.computoInicio = '';
                    this.computoFin = '';
                    this.seleccionarComputo(computo.id);
                    this.exito.set('Cómputo ' + computo.numero + ' registrado.');
                },
                error: e => this.errorComputo.set(mensajeError(e, 'No se pudo registrar el cómputo.'))
            });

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

        this.limpiarMensajes();
        this.enviando.set(true);

        this.datos.guardarAsistencia(id, this.presentes())
            .pipe(finalize(() => this.enviando.set(false)))
            .subscribe({
                next: () => this.exito.set('Asistencia guardada correctamente.'),
                error: e => this.errorAsistencia.set(mensajeError(e, 'No se pudo guardar la asistencia.'))
            });

    }

    // Registrar una clase nueva en el cómputo

    crearClase(): void {

        this.limpiarMensajes();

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

        this.enviando.set(true);

        // La API responde 409 si la clase se cruza con otra del mismo día

        this.datos.crearClase(this.idComputo(), this.fecha, this.horaInicio, this.horaFin)
            .pipe(finalize(() => this.enviando.set(false)))
            .subscribe({
                next: clase => {

                    this.fecha = '';
                    this.horaInicio = '';
                    this.horaFin = '';

                    // Se abre la clase nueva para registrar la asistencia de inmediato

                    this.abrirClase(clase);

                    this.exito.set('Clase registrada. Marca la asistencia y guarda.');

                },
                error: e => this.error.set(mensajeError(e, 'No se pudo registrar la clase.'))
            });

    }

    private limpiarMensajes(): void {
        this.error.set('');
        this.errorComputo.set('');
        this.errorAsistencia.set('');
        this.exito.set('');
    }

}
