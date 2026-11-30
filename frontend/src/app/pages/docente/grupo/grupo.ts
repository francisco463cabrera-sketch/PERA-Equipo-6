
import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { DocenteDatos } from '../../../services/docente-datos';

// Consulta de los estudiantes asignados al docente (RF-9, solo lectura).

@Component({
    selector: 'app-grupo-docente',
    imports: [FormsModule],
    templateUrl: './grupo.html',
    styleUrl: './grupo.css'
})

export class GrupoDocente {

    // Texto del buscador

    filtro = signal('');

    constructor(public datos: DocenteDatos) {}

    // Estudiantes que coinciden con el buscador (nombre o carnet)

    estudiantesFiltrados = computed(() => {

        const texto = this.filtro().trim().toLowerCase();

        return this.datos.estudiantes()
            .filter(e =>
                e.nombre.toLowerCase().includes(texto) ||
                e.carnet.toLowerCase().includes(texto)
            )
            .sort((a, b) => a.nombre.localeCompare(b.nombre));

    });

}
