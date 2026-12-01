
import { DatePipe } from '@angular/common';
import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';

import { DocenteDatos } from '../../../services/docente-datos';

// Panel principal del docente tutor: resumen de su grupo
// y próximas consultas.

@Component({
    selector: 'app-inicio-docente',
    imports: [RouterLink, DatePipe],
    templateUrl: './inicio.html',
    styleUrl: './inicio.css'
})

export class InicioDocente {

    constructor(public datos: DocenteDatos) {}

    // Consulta agendada más próxima

    proximaConsulta = computed(() =>
        this.datos.consultas()
            .filter(c => c.estado === 'AGENDADA')
            .sort((a, b) =>
                (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio)
            )[0] ?? null
    );

    // Cómputo en curso (el más reciente)

    computoActual = computed(() =>
        this.datos.computos()[this.datos.computos().length - 1] ?? null
    );

    // Asistencia del grupo en el cómputo en curso

    asistenciaGrupo = computed(() => {

        const computo = this.computoActual();

        return computo ? this.datos.asistenciaGrupo(computo.id) : null;

    });

}
