
import { DatePipe } from '@angular/common';
import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';

import { EstudianteDatos } from '../../../services/estudiante-datos';

// Panel personal del estudiante (RF-15, CU-E08)

@Component({
    selector: 'app-inicio-estudiante',
    imports: [RouterLink, DatePipe],
    templateUrl: './inicio.html',
    styleUrl: './inicio.css'
})

export class InicioEstudiante {

    constructor(public datos: EstudianteDatos) {}

    // Consulta agendada más próxima

    proximaConsulta = computed(() =>
        this.datos.consultas()
            .filter(c => c.estado === 'AGENDADA')
            .sort((a, b) => a.fecha.localeCompare(b.fecha))[0] ?? null
    );

    // Tres avisos más recientes

    avisosRecientes = computed(() =>
        [...this.datos.avisos()]
            .sort((a, b) => b.fechaEmision.localeCompare(a.fechaEmision))
            .slice(0, 3)
    );

    textoEstado(): string {

        switch (this.datos.incorporacion().estado) {
            case 'INCORPORADO': return 'Incorporado';
            case 'NO_ELEGIBLE': return 'No elegible';
            default: return 'Pendiente de revisión';
        }

    }

    claseEstado(): string {

        switch (this.datos.incorporacion().estado) {
            case 'INCORPORADO': return 'ok';
            case 'NO_ELEGIBLE': return 'gris';
            default: return 'alerta';
        }

    }

}
