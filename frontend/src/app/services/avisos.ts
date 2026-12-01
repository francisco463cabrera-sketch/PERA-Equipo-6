import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, throwError } from 'rxjs';
import { Aviso, EstadoAviso, TipoAviso, TipoDestinatario } from '../models/aviso';
import { API_URL } from '../config/api.config';

export interface DestinoEstudiante { idEgresado: number; nombre: string; carnet: string; }
@Injectable({ providedIn: 'root' })
export class AvisosService {
    private http = inject(HttpClient);
    private url = `${API_URL}/avisos`;
    private avisos = signal<Aviso[]>([]);
    readonly estudiantes = signal<DestinoEstudiante[]>([]);
    readonly error = signal('');
    readonly cargando = signal(false);
    constructor() { this.recargar(); }
    recargar(): void {
        this.cargando.set(true); this.error.set('');
        this.http.get<Aviso[]>(this.url).subscribe({
            next: datos => { this.avisos.set(datos); this.cargando.set(false); },
            error: () => { this.error.set('No se pudieron consultar los avisos.'); this.cargando.set(false); }
        });
        this.http.get<DestinoEstudiante[]>(`${API_URL}/expedientes`).subscribe({
            next: datos => this.estudiantes.set(datos),
            error: () => { this.estudiantes.set([]); this.error.set('No se pudieron consultar los destinatarios.'); }
        });
    }
    obtenerAvisos(): Aviso[] { return this.avisos(); }
    obtenerPorEstado(estado: EstadoAviso): Aviso[] { return this.avisos().filter(a => a.estado === estado); }
    private solicitud(titulo: string, contenido: string, tipo: TipoAviso, tipoDestinatario: TipoDestinatario, idDestinatario: number | null) {
        try {
            const u = JSON.parse(sessionStorage.getItem('usuario') ?? 'null');
            if (u?.rol !== 'COORDINADOR' || !Number.isInteger(u.id) || u.id <= 0) return null;
            return { idCoordinador: u.id, titulo, contenido, tipo, tipoDestinatario, idDestinatario };
        } catch { return null; }
    }
    crearAviso(titulo: string, contenido: string, tipo: TipoAviso, destino: TipoDestinatario, idDestino: number | null): Observable<number> {
        const datos = this.solicitud(titulo, contenido, tipo, destino, idDestino);
        if (!datos) return throwError(() => new Error('Inicia sesión como coordinador.'));
        return this.http.post<{id: number}>(this.url, datos).pipe(map(r => r.id));
    }
    editarAviso(id: number, titulo: string, contenido: string, tipo: TipoAviso, destino: TipoDestinatario, idDestino: number | null): Observable<number> {
        const datos = this.solicitud(titulo, contenido, tipo, destino, idDestino);
        if (!datos) return throwError(() => new Error('Inicia sesión como coordinador.'));
        return this.http.put(`${this.url}/${id}`, datos).pipe(map(() => id));
    }
    publicarAviso(id: number): Observable<unknown> { return this.http.put(`${this.url}/${id}/publicar`, {}); }
    eliminarAviso(id: number): Observable<unknown> { return this.http.delete(`${this.url}/${id}`); }
}
