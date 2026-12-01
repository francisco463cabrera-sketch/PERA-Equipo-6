
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, finalize } from 'rxjs';

import { ConsultaDocente, DisponibilidadDocente } from '../../../models/docente.models';
import { EstadoConsulta } from '../../../models/estudiante.models';
import { DocenteDatos } from '../../../services/docente-datos';
import { mensajeError } from '../../../services/sesion';

// Consultas académicas con los estudiantes del grupo:
// gestionar horarios disponibles (RF-18: registrar y modificar),
// consultar las sesiones agendadas y registrar su realización (RF-19).

@Component({
    selector: 'app-consultas-docente',
    imports: [FormsModule, DatePipe],
    templateUrl: './consultas.html',
    styleUrl: './consultas.css'
})

export class ConsultasDocente {

    datos = inject(DocenteDatos);

    // Fecha de hoy: límite mínimo del calendario

    hoy = this.datos.hoy();

    // Formulario de nuevo horario

    fecha: string = '';
    horaInicio: string = '';
    horaFin: string = '';

    // Horario que se está modificando (null = se está registrando uno nuevo)

    idEdicion = signal<number | null>(null);

    // Mensajes

    error = signal('');
    exito = signal('');

    enviando = signal(false);

    // Horarios de hoy en adelante, los más próximos primero

    horarios = computed(() =>
        this.datos.disponibilidades()
            .filter(d => d.fecha >= this.hoy)
            .sort((a, b) =>
                (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio)
            )
    );

    // Consultas del grupo, la más reciente primero

    historial = computed(() =>
        [...this.datos.consultas()]
            .sort((a, b) =>
                (b.fecha + b.horaInicio).localeCompare(a.fecha + a.horaInicio)
            )
    );

    // Cargar un horario libre en el formulario para modificarlo (RF-18)

    editarHorario(horario: DisponibilidadDocente): void {

        if (horario.reservada) {
            return;
        }

        this.idEdicion.set(horario.id);
        this.fecha = horario.fecha;
        this.horaInicio = horario.horaInicio;
        this.horaFin = horario.horaFin;
        this.error.set('');
        this.exito.set('');

    }

    // Salir de la modificación y limpiar el formulario

    cancelarEdicion(): void {

        this.idEdicion.set(null);
        this.fecha = '';
        this.horaInicio = '';
        this.horaFin = '';
        this.error.set('');

    }

    // Registrar un horario nuevo o guardar los cambios del que se modifica

    guardarHorario(): void {

        this.exito.set('');

        if (!this.fecha || !this.horaInicio || !this.horaFin) {
            this.error.set('Completa la fecha, la hora de inicio y la hora de fin.');
            return;
        }

        if (this.fecha < this.hoy) {
            this.error.set('La fecha no puede ser anterior a hoy.');
            return;
        }

        if (this.horaFin <= this.horaInicio) {
            this.error.set('La hora de fin debe ser posterior a la hora de inicio.');
            return;
        }

        const idEdicion = this.idEdicion();

        // La API responde 409 si el horario se cruza con otro o ya fue reservado

        const solicitud = idEdicion === null
            ? this.datos.agregarDisponibilidad(this.fecha, this.horaInicio, this.horaFin)
            : this.datos.modificarDisponibilidad(idEdicion, this.fecha, this.horaInicio, this.horaFin);

        this.enviando.set(true);

        solicitud.pipe(finalize(() => this.enviando.set(false))).subscribe({
            next: () => {
                this.idEdicion.set(null);
                this.fecha = '';
                this.horaInicio = '';
                this.horaFin = '';
                this.error.set('');
                this.exito.set(
                    idEdicion === null
                        ? 'Horario publicado correctamente.'
                        : 'Horario modificado correctamente.'
                );
            },
            error: e => this.error.set(mensajeError(e, 'No se pudo guardar el horario.'))
        });

    }

    // Retirar un horario. Los reservados no se pueden retirar.

    eliminarHorario(horario: DisponibilidadDocente): void {

        if (horario.reservada) {
            return;
        }

        // Si se estaba modificando este mismo horario, se sale de la edición

        if (this.idEdicion() === horario.id) {
            this.cancelarEdicion();
        }

        this.ejecutar(
            this.datos.eliminarDisponibilidad(horario.id),
            'Horario retirado.',
            'No se pudo retirar el horario.'
        );

    }

    // Marcar una consulta como realizada

    marcarRealizada(consulta: ConsultaDocente): void {

        if (consulta.estado !== 'AGENDADA') {
            return;
        }

        this.ejecutar(
            this.datos.marcarConsultaRealizada(consulta.id),
            'La consulta fue marcada como realizada.',
            'No se pudo actualizar la consulta.'
        );

    }

    // Cancelar una consulta agendada (RI-12).
    // La API libera el horario y notifica al estudiante.

    cancelar(consulta: ConsultaDocente): void {

        if (consulta.estado !== 'AGENDADA') {
            return;
        }

        this.ejecutar(
            this.datos.cancelarConsulta(consulta.id),
            'La consulta fue cancelada y el horario quedó libre.',
            'No se pudo cancelar la consulta.'
        );

    }

    // Envía una acción a la API y muestra el resultado

    private ejecutar(accion: Observable<unknown>, exito: string, porDefecto: string): void {

        this.enviando.set(true);

        accion.pipe(finalize(() => this.enviando.set(false))).subscribe({
            next: () => {
                this.error.set('');
                this.exito.set(exito);
            },
            error: e => {
                this.exito.set('');
                this.error.set(mensajeError(e, porDefecto));
            }
        });

    }

    textoEstado(estado: EstadoConsulta): string {

        switch (estado) {
            case 'AGENDADA': return 'Agendada';
            case 'REALIZADA': return 'Realizada';
            default: return 'Cancelada';
        }

    }

    claseEstado(estado: EstadoConsulta): string {

        switch (estado) {
            case 'AGENDADA': return 'alerta';
            case 'REALIZADA': return 'ok';
            default: return 'gris';
        }

    }

}
