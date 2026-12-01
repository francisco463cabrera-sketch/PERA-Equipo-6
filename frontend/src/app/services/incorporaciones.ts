import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, throwError } from 'rxjs';
import { Incorporacion, EstadoIncorporacion } from '../models/incorporacion';
import { API_URL } from '../config/api.config';

export interface CandidatoApi {
    idEgresado: number; idExpediente: number; nombre: string; carnet: string;
    cum: number | null; uvRequeridas: number | null; clasificacion: string;
}
interface IncorporacionApi extends CandidatoApi {
    id: number; ciclo: string; estado: EstadoIncorporacion; fechaConfirmacion: string | null;
}
@Injectable({ providedIn: 'root' })
export class IncorporacionesService {
    private http = inject(HttpClient);
    private url = `${API_URL}/incorporaciones`;
    private registros = signal<Incorporacion[]>([]);
    readonly candidatos = signal<CandidatoApi[]>([]);
    readonly cargando = signal(false);
    readonly error = signal('');
    constructor() { this.recargar(); }
    recargar(): void {
        this.cargando.set(true);
        this.error.set('');
        this.http.get<IncorporacionApi[]>(this.url).subscribe({
            next: datos => {
                this.registros.set(datos.map(r => ({
                    id: r.id, ciclo: r.ciclo, estado: r.estado,
                    uvRequeridas: r.uvRequeridas ?? NaN,
                    fechaConfirmacion: r.fechaConfirmacion,
                    expedienteVerificado: r.estado === 'INCORPORADO',
                    requisitosVerificados: r.estado === 'INCORPORADO', observaciones: '',
                    estudiante: { id: r.idExpediente, nombre: r.nombre, carnet: r.carnet,
                        cum: r.cum ?? NaN, estado: r.clasificacion, carrera: '—', plan: NaN,
                        modalidad: '—', promedio: NaN, avance: NaN, cursadas: NaN,
                        aprobadas: NaN, reprobadas: NaN, uv: NaN, um: NaN,
                        archivo: 'Récord académico PDF', materias: [] }
                })));
                this.http.get<CandidatoApi[]>(`${API_URL}/expedientes/candidatos`).subscribe({
                    next: c => { this.candidatos.set(c); this.cargando.set(false); },
                    error: () => { this.candidatos.set([]); this.error.set('No se pudieron cargar los candidatos.'); this.cargando.set(false); }
                });
            },
            error: () => { this.registros.set([]); this.error.set('No se pudieron consultar las incorporaciones.'); this.cargando.set(false); }
        });
    }
    obtenerIncorporaciones(): Incorporacion[] { return this.registros(); }
    obtenerPorEstado(estado: EstadoIncorporacion): Incorporacion[] { return this.registros().filter(r => r.estado === estado); }
    obtenerIncorporados(): Incorporacion[] { return this.obtenerPorEstado('INCORPORADO'); }
    crear(idEgresado: number, ciclo: string): Observable<unknown> {
        return this.http.post(this.url, { idEgresado, ciclo }).pipe(tap(() => this.recargar()));
    }
    private coordinador(): number | null {
        try {
            const u = JSON.parse(sessionStorage.getItem('usuario') ?? 'null');
            return u?.rol === 'COORDINADOR' && Number.isInteger(u.id) && u.id > 0 ? u.id : null;
        } catch { return null; }
    }
    confirmarIncorporacion(id: number, ciclo: string, expedienteVerificado: boolean, requisitosVerificados: boolean, observaciones = ''): Observable<unknown> {
        const idCoordinador = this.coordinador();
        if (!idCoordinador) return throwError(() => new Error('Inicia sesión como coordinador.'));
        return this.http.put(`${this.url}/${id}/confirmar`, { idCoordinador, expedienteVerificado, requisitosVerificados }).pipe(tap(() => this.recargar()));
    }
    marcarNoElegible(id: number, observaciones = ''): Observable<unknown> {
        const idCoordinador = this.coordinador();
        if (!idCoordinador) return throwError(() => new Error('Inicia sesión como coordinador.'));
        return this.http.put(`${this.url}/${id}/no-elegible`, { idCoordinador }).pipe(tap(() => this.recargar()));
    }
}
