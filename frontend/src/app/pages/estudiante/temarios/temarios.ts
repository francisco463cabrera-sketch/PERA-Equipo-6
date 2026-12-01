
import { DatePipe } from '@angular/common';
import { Component, signal } from '@angular/core';

import { Temario } from '../../../models/estudiante.models';
import { guardarArchivo } from '../../../services/archivos';
import { EstudianteDatos } from '../../../services/estudiante-datos';
import { mensajeError } from '../../../services/sesion';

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

    descargar(temario: Temario): void {

        this.mensaje.set('');

        this.datos.descargarTemario(temario.id).subscribe({
            next: archivo => guardarArchivo(archivo, temario.titulo),
            error: e => this.mensaje.set(
                mensajeError(e, 'No se pudo descargar "' + temario.titulo + '".')
            )
        });

    }

}
