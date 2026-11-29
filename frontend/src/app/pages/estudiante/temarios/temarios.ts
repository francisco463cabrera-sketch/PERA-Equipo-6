
import { DatePipe } from '@angular/common';
import { Component, signal } from '@angular/core';

import { Temario } from '../../../models/estudiante.models';
import { EstudianteDatos } from '../../../services/estudiante-datos';

// Descarga de temarios en PDF (RF-17, CU-E10)

@Component({
    selector: 'app-temarios-estudiante',
    imports: [DatePipe],
    templateUrl: './temarios.html',
    styleUrl: './temarios.css'
})

export class TemariosEstudiante {

    mensaje = signal('');

    constructor(public datos: EstudianteDatos) {}

    // Provisional: la descarga real se conecta con la API //API

    descargar(temario: Temario): void {

        this.mensaje.set(
            'Descarga de "' + temario.titulo + '" pendiente de conectar con la API.'
        );

    }

}
