import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, Observable } from 'rxjs';
import { Grupo, DocenteTutor } from '../models/grupo';
import { Incorporacion } from '../models/incorporacion';
import { IncorporacionesService } from './incorporaciones';
import { API_URL } from '../config/api.config';

@Injectable({ providedIn: 'root' })
export class GruposService {
    private http = inject(HttpClient);
    private incorporaciones = inject(IncorporacionesService);
    private url = `${API_URL}/grupos`;
    private grupos = signal<Grupo[]>([]);
    private docentes = signal<DocenteTutor[]>([]);
    readonly cargando = signal(false);
    readonly error = signal('');
    constructor() { this.recargar(); }
    recargar(): void {
        this.cargando.set(true);
        this.error.set('');
        this.incorporaciones.recargar();
        forkJoin({ grupos: this.http.get<Grupo[]>(this.url), docentes: this.http.get<DocenteTutor[]>(`${this.url}/docentes`) }).subscribe({
            next: r => { this.grupos.set(r.grupos); this.docentes.set(r.docentes); this.cargando.set(false); },
            error: () => { this.error.set('No se pudieron consultar grupos y docentes.'); this.cargando.set(false); }
        });
    }
    obtenerGrupos(): Grupo[] { return this.grupos(); }
    obtenerDocentes(): DocenteTutor[] { return this.docentes(); }
    obtenerDocente(id: number) { return this.docentes().find(d => d.id === id); }
    obtenerIncorporados(): Incorporacion[] { return this.incorporaciones.obtenerIncorporados(); }
    obtenerIntegrantes(id: number): Incorporacion[] {
        const grupo = this.grupos().find(g => g.id === id);
        return this.obtenerIncorporados().filter(r => grupo?.estudiantes.includes(r.id));
    }
    obtenerSinGrupo(): Incorporacion[] {
        return this.obtenerIncorporados().filter(r => !this.grupos().some(g => g.estudiantes.includes(r.id)));
    }
    obtenerDisponibles(id: number): Incorporacion[] {
        const grupo = this.grupos().find(g => g.id === id);
        return grupo ? this.obtenerSinGrupo().filter(r => r.ciclo === grupo.ciclo) : [];
    }
    crearGrupo(numero: number, ciclo: string, idDocente: number): Observable<unknown> {
        return this.http.post(this.url, { numero, ciclo, idDocente });
    }
    editarGrupo(id: number, numero: number, ciclo: string, idDocente: number): Observable<unknown> {
        return this.http.put(`${this.url}/${id}`, { numero, ciclo, idDocente });
    }
    eliminarGrupo(id: number): Observable<unknown> { return this.http.delete(`${this.url}/${id}`); }
    asignarEstudiante(id: number, idIncorporacion: number): Observable<unknown> {
        return this.http.post(`${this.url}/${id}/estudiantes`, { idIncorporacion });
    }
    retirarEstudiante(id: number, idIncorporacion: number): Observable<unknown> {
        return this.http.delete(`${this.url}/${id}/estudiantes/${idIncorporacion}`);
    }
}
