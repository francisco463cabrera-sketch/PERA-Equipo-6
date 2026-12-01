
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';

import { EstudianteDatos } from '../../../services/estudiante-datos';

// Asistencias y avances personales por cómputo (RF-16, CU-E09)
// Solo lectura: el estudiante no puede modificar estos registros.

@Component({
    selector: 'app-seguimiento-estudiante',
    imports: [DatePipe],
    templateUrl: './seguimiento.html',
    styleUrl: './seguimiento.css'
})

export class SeguimientoEstudiante {

    datos = inject(EstudianteDatos);

    // Cómputo elegido (null = el más reciente)

    private elegido = signal<number | null>(null);

    idComputo = computed(() => {

        const computos = this.datos.computos();

        return computos.find(c => c.id === this.elegido())?.id
            ?? computos[computos.length - 1]?.id
            ?? 0;

    });

    computo = computed(() =>
        this.datos.computos().find(c => c.id === this.idComputo()) ?? null
    );

    clases = computed(() =>
        this.datos.clases()
            .filter(c => c.idComputo === this.idComputo())
            .sort((a, b) => a.fecha.localeCompare(b.fecha))
    );

    bitacora = computed(() =>
        this.datos.bitacoras().find(b => b.idComputo === this.idComputo()) ?? null
    );

    asistidas = computed(() => this.clases().filter(c => c.asistio).length);

    porcentaje = computed(() => {

        const total = this.clases().length;

        return total === 0 ? 0 : Math.round((this.asistidas() / total) * 100);

    });

    seleccionar(id: number): void {
        this.elegido.set(id);
    }

}
