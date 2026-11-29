
import { DatePipe } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Consulta, EstadoConsulta } from '../../../models/estudiante.models';
import { EstudianteDatos } from '../../../services/estudiante-datos';

// Consultas académicas con el docente tutor
// (RF-19, CU-E04 agendar, CU-E05 disponibilidad, CU-E06 cancelar, CU-E07 historial)

const LONGITUD_MINIMA_MOTIVO = 10;

@Component({
    selector: 'app-consultas-estudiante',
    imports: [FormsModule, DatePipe],
    templateUrl: './consultas.html',
    styleUrl: './consultas.css'
})

export class ConsultasEstudiante {

    // Formulario

    idSeleccionado = signal<number | null>(null);

    motivo: string = '';

    error = signal('');

    exito = signal('');

    constructor(public datos: EstudianteDatos) {}

    // Solo pueden agendar estudiantes incorporados con tutor asignado

    puedeAgendar = computed(() =>
        this.datos.estaIncorporado() && this.datos.tutor() !== null
    );

    // CU-E05: horarios libres, los más próximos primero

    horariosLibres = computed(() =>
        this.datos.disponibilidades()
            .filter(d => !d.reservada)
            .sort((a, b) =>
                (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio)
            )
    );

    // CU-E07: historial, más reciente primero

    historial = computed(() =>
        [...this.datos.consultas()]
            .sort((a, b) =>
                (b.fecha + b.horaInicio).localeCompare(a.fecha + a.horaInicio)
            )
    );

    seleccionar(id: number): void {
        this.idSeleccionado.set(id);
        this.error.set('');
        this.exito.set('');
    }

    // CU-E04: validar y registrar la reservación

    agendar(): void {

        this.exito.set('');

        if (this.idSeleccionado() === null) {
            this.error.set('Selecciona un horario disponible.');
            return;
        }

        if (this.motivo.trim().length < LONGITUD_MINIMA_MOTIVO) {
            this.error.set(
                'Describe el motivo de la consulta (mínimo ' +
                LONGITUD_MINIMA_MOTIVO + ' caracteres).'
            );
            return;
        }

        const agendada = this.datos.agendarConsulta(
            this.idSeleccionado()!,
            this.motivo
        );

        // Flujo 5a: el horario ya fue reservado

        if (!agendada) {
            this.idSeleccionado.set(null);
            this.error.set('Ese horario ya fue reservado. Selecciona otro.');
            return;
        }

        this.idSeleccionado.set(null);
        this.motivo = '';
        this.error.set('');
        this.exito.set('Consulta agendada correctamente.');

    }

    // CU-E06: solo se cancelan consultas agendadas

    cancelar(consulta: Consulta): void {

        if (consulta.estado !== 'AGENDADA') {
            return;
        }

        this.datos.cancelarConsulta(consulta.id);
        this.exito.set('La consulta fue cancelada y el horario quedó libre.');
        this.error.set('');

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
