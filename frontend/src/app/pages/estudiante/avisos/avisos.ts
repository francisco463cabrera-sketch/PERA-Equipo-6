
import { DatePipe } from '@angular/common';
import { Component, computed } from '@angular/core';

import { Aviso, TipoAviso } from '../../../models/estudiante.models';
import { EstudianteDatos } from '../../../services/estudiante-datos';

// Avisos y notificación de incorporación (RF-5, RF-7)

@Component({
    selector: 'app-avisos-estudiante',
    imports: [DatePipe],
    templateUrl: './avisos.html',
    styleUrl: './avisos.css'
})

export class AvisosEstudiante {

    constructor(public datos: EstudianteDatos) {}

    // Más recientes primero

    avisosOrdenados = computed(() =>
        [...this.datos.avisos()]
            .sort((a, b) => b.fechaEmision.localeCompare(a.fechaEmision))
    );

    etiqueta(tipo: TipoAviso): string {

        switch (tipo) {
            case 'INCORPORACION': return 'Incorporación';
            case 'DIRIGIDO': return 'Dirigido';
            default: return 'General';
        }

    }

    // Marca el aviso como leído

    abrir(aviso: Aviso): void {

        if (!aviso.leido) {
            this.datos.marcarLeido(aviso.id);
        }

    }

}
