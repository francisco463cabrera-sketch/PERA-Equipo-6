
import { Injectable } from '@angular/core';

import {
    Temario,
    EstadoTemario
} from '../models/temario';

@Injectable({

    providedIn: 'root'

})

export class TemariosService {

    // Almacenamiento temporal

    private temarios: Temario[] = [];

    private siguienteId: number = 1;

    // Tamano maximo permitido: 10 MB

    readonly tamanoMaximo = 10 * 1024 * 1024;

    // Obtener todos los temarios

    obtenerTemarios(): Temario[] {

        return this.temarios;

    }

    // Obtener temarios por estado

    obtenerPorEstado(
        estado: EstadoTemario
    ): Temario[] {

        return this.temarios.filter(

            temario => temario.estado === estado

        );

    }

    // Obtener temarios publicados por ciclo

    obtenerPublicados(ciclo: string): Temario[] {

        return this.temarios.filter(

            temario =>
                temario.estado === 'PUBLICADO'
                &&
                temario.ciclo === ciclo

        );

    }

    // Validar archivo PDF

    validarArchivo(archivo: File): string | null {

        const nombre =
            archivo.name.toLowerCase();

        if (!nombre.endsWith('.pdf')) {

            return 'Solo se permiten archivos PDF.';

        }

        if (
            archivo.type !== ''
            &&
            archivo.type !== 'application/pdf'
        ) {

            return 'El archivo seleccionado no es un PDF.';

        }

        if (archivo.size === 0) {

            return 'El archivo está vacío.';

        }

        if (archivo.size > this.tamanoMaximo) {

            return 'El archivo supera los 10 MB permitidos.';

        }

        return null;

    }

    // Validar datos del formulario

    private validarDatos(

        titulo: string,

        descripcion: string,

        ciclo: string

    ): boolean {

        return (

            titulo.trim().length > 0

            &&

            titulo.trim().length <= 120

            &&

            descripcion.length <= 1000

            &&

            /^(I|II)-\d{4}$/.test(ciclo)

        );

    }

    // Crear temario en borrador

    crearTemario(

        titulo: string,

        descripcion: string,

        ciclo: string,

        archivo: File

    ): number | null {

        if (!this.validarDatos(
            titulo,
            descripcion,
            ciclo
        )) {

            return null;

        }

        if (this.validarArchivo(archivo) !== null) {

            return null;

        }

        const id = this.siguienteId++;

        const url = URL.createObjectURL(archivo);

        this.temarios.unshift({

            id: id,

            titulo: titulo.trim(),

            descripcion: descripcion.trim(),

            ciclo: ciclo,

            archivo: archivo,

            nombreArchivo: archivo.name,

            tamano: archivo.size,

            urlArchivo: url,

            estado: 'BORRADOR',

            fechaCreacion: new Date().toISOString(),

            fechaPublicacion: null

        });

        return id;

    }

    // Editar temario en borrador

    editarTemario(

        id: number,

        titulo: string,

        descripcion: string,

        ciclo: string,

        archivo: File | null

    ): boolean {

        const temario = this.temarios.find(

            t => t.id === id

        );

        if (!temario || temario.estado !== 'BORRADOR') {

            return false;

        }

        if (!this.validarDatos(
            titulo,
            descripcion,
            ciclo
        )) {

            return false;

        }

        // Reemplazar archivo si se selecciono uno nuevo

        if (archivo !== null) {

            if (this.validarArchivo(archivo) !== null) {

                return false;

            }

            const nuevaUrl =
                URL.createObjectURL(archivo);

            URL.revokeObjectURL(temario.urlArchivo);

            temario.archivo = archivo;

            temario.nombreArchivo = archivo.name;

            temario.tamano = archivo.size;

            temario.urlArchivo = nuevaUrl;

        }

        temario.titulo = titulo.trim();

        temario.descripcion = descripcion.trim();

        temario.ciclo = ciclo;

        return true;

    }

    // Publicar temario

    publicarTemario(id: number): boolean {

        const temario = this.temarios.find(

            t => t.id === id

        );

        if (!temario || temario.estado !== 'BORRADOR') {

            return false;

        }

        temario.estado = 'PUBLICADO';

        temario.fechaPublicacion =
            new Date().toISOString();

        return true;

    }

    // Eliminar temario en borrador

    eliminarTemario(id: number): boolean {

        const temario = this.temarios.find(

            t => t.id === id

        );

        if (!temario || temario.estado !== 'BORRADOR') {

            return false;

        }

        // Liberar la direccion temporal del archivo

        URL.revokeObjectURL(temario.urlArchivo);

        this.temarios = this.temarios.filter(

            t => t.id !== id

        );

        return true;

    }

}
