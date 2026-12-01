
import { DatePipe } from '@angular/common';
import { Component, signal } from '@angular/core';

import { Temario } from '../../../models/estudiante.models';
import { guardarArchivo } from '../../../services/archivos';
import { DocenteDatos } from '../../../services/docente-datos';
import { mensajeError } from '../../../services/sesion';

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
