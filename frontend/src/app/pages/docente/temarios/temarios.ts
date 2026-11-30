
import { DatePipe } from '@angular/common';
import { Component, signal } from '@angular/core';

import { Temario } from '../../../models/estudiante.models';
import { DocenteDatos } from '../../../services/docente-datos';

// Consulta y descarga de temarios en PDF (RF-17).

@Component({
    selector: 'app-temarios-docente',
    imports: [DatePipe],
    templateUrl: './temarios.html',
    styleUrl: './temarios.css'
})

export class TemariosDocente {

    mensaje = signal('');

    constructor(public datos: DocenteDatos) {}

    // Provisional: la descarga real se conecta con la API //API

    descargar(temario: Temario): void {

        this.mensaje.set(
            'Descarga de "' + temario.titulo + '" pendiente de conectar con la API.'
        );

    }

}
