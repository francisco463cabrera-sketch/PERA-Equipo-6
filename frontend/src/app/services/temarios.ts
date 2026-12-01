import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Temario, EstadoTemario } from '../models/temario';
import { API_URL } from '../config/api.config';

@Injectable({ providedIn: 'root' })
export class TemariosService {
    private http = inject(HttpClient);
    private url = `${API_URL}/temarios`;
    private datos = signal<Temario[]>([]);
    readonly cargando = signal(false);
    readonly error = signal('');
    readonly tamanoMaximo = 10 * 1024 * 1024;
    constructor() { this.recargar(); }
    recargar(): void {
        this.cargando.set(true);
        this.error.set('');
        this.http.get<Temario[]>(this.url).subscribe({
            next: lista => {
                this.datos.set(lista.map(t => ({ ...t, urlArchivo: `${this.url}/${t.id}/archivo` })));
                this.cargando.set(false);
            },
            error: () => { this.error.set('No se pudieron consultar los temarios.'); this.cargando.set(false); }
        });
    }
    archivo(id: number): Observable<Blob> { return this.http.get(`${this.url}/${id}/archivo`, { responseType: 'blob' }); }
    obtenerTemarios(): Temario[] { return this.datos(); }
    obtenerPorEstado(estado: EstadoTemario): Temario[] { return this.datos().filter(t => t.estado === estado); }
    obtenerPublicados(ciclo: string): Temario[] { return this.obtenerPorEstado('PUBLICADO').filter(t => t.ciclo === ciclo); }
    validarArchivo(archivo: File): string | null {
        if (!archivo.name.toLowerCase().endsWith('.pdf') || (archivo.type && archivo.type !== 'application/pdf')) return 'Solo se permiten archivos PDF.';
        if (!archivo.size) return 'El archivo esta vacio.';
        if (archivo.size > this.tamanoMaximo) return 'El archivo supera 10 MB.';
        return null;
    }
    private formulario(titulo: string, idGrupo: number, idCoordinador: number, archivo: File | null): FormData {
        const datos = new FormData();
        datos.append('titulo', titulo.trim());
        datos.append('idGrupo', String(idGrupo));
        datos.append('idCoordinador', String(idCoordinador));
        if (archivo) datos.append('archivo', archivo);
        return datos;
    }
    crearTemario(titulo: string, idGrupo: number, idCoordinador: number, archivo: File): Observable<{id: number}> {
        return this.http.post<{id: number}>(this.url, this.formulario(titulo, idGrupo, idCoordinador, archivo));
    }
    editarTemario(id: number, titulo: string, idGrupo: number, idCoordinador: number, archivo: File | null): Observable<unknown> {
        return this.http.put(`${this.url}/${id}`, this.formulario(titulo, idGrupo, idCoordinador, archivo));
    }
    publicarTemario(id: number): Observable<unknown> { return this.http.put(`${this.url}/${id}/publicar`, {}); }
    eliminarTemario(id: number): Observable<unknown> { return this.http.delete(`${this.url}/${id}`); }
}
