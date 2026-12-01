import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { Estudiante, Materia } from '../models/expediente';
import { API_URL } from '../config/api.config';

interface ExpedienteApi {
    idExpediente: number;
    idEgresado: number;
    carnet: string;
    nombre: string;
    correo: string;
    cum: number | null;
    uvRequeridas: number | null;
    fechaRegistro: string;
    clasificacion: string;
}
interface MateriaApi {
    ciclo: string; codigo: string; nombre: string; nota: number; uv: number;
    matricula?: number | null; um?: number | null; tipo?: string | null; estado?: string | null;
}
interface ResumenApi {
    carrera?: string | null; plan?: number | null; modalidad?: string | null; estadoAcademico?: string | null;
    promedio: number; avance: number; cursadas: number; aprobadas: number; reprobadas: number; uv: number; um: number;
}
interface DetalleApi { expediente: ExpedienteApi; materias: MateriaApi[]; resumen?: ResumenApi | null; advertencia?: string | null; }

@Injectable({ providedIn: 'root' })
export class ExpedientesService {
    private http = inject(HttpClient);
    private url = `${API_URL}/expedientes`;
    private estudiantes = signal<Estudiante[]>([]);
    private candidatos = signal<Estudiante[]>([]);
    readonly cargando = signal(false);
    readonly error = signal('');
    private clasificaciones = new Map<number, string>();

    constructor() { this.recargar(); }

    // NaN representa un dato numerico no disponible en el modelo anterior.
    // No se guarda ni se envia a PostgreSQL.
    private convertir(e: ExpedienteApi, materias?: MateriaApi[], r?: ResumenApi | null, advertencia?: string | null): Estudiante {
        this.clasificaciones.set(e.idExpediente, e.clasificacion);
        const lista: Materia[] = (materias ?? []).map(m => ({
            ciclo: m.ciclo, codigo: m.codigo, nombre: m.nombre,
            matricula: m.matricula ?? NaN, uv: m.uv, um: m.um ?? NaN, tipo: m.tipo ?? '—', nota: m.nota, estado: m.estado ?? '—'
        }));
        return {
            id: e.idExpediente, carnet: e.carnet, nombre: e.nombre,
            carrera: r?.carrera ?? '—', estado: r?.estadoAcademico ?? '—', plan: r?.plan ?? NaN, modalidad: r?.modalidad ?? '—',
            cum: e.cum ?? NaN, promedio: r?.promedio ?? NaN, avance: r?.avance ?? NaN,
            cursadas: r?.cursadas ?? (lista.length ? lista.length : NaN),
            aprobadas: r?.aprobadas ?? NaN, reprobadas: r?.reprobadas ?? NaN, uv: r?.uv ?? NaN, um: r?.um ?? NaN,
            archivo: 'Récord académico PDF', materias: lista, advertencia: advertencia ?? undefined
        };
    }

    recargar(): void {
        this.cargando.set(true);
        this.error.set('');
        // Las dos consultas respetan los filtros del backend.
        this.http.get<ExpedienteApi[]>(this.url).subscribe({
            next: datos => {
                this.estudiantes.set(datos.map(e => this.convertir(e)));
                this.http.get<ExpedienteApi[]>(`${this.url}/candidatos`).subscribe({
                    next: candidatos => {
                        this.candidatos.set(candidatos.map(e => this.convertir(e)));
                        this.cargando.set(false);
                    },
                    error: () => { this.candidatos.set([]); this.error.set('No se pudieron consultar los candidatos.'); this.cargando.set(false); }
                });
            },
            error: () => { this.estudiantes.set([]); this.candidatos.set([]); this.error.set('No se pudieron consultar los expedientes.'); this.cargando.set(false); }
        });
    }
    obtenerEstudiantes(): Estudiante[] { return this.estudiantes(); }
    obtenerEstudiante(id: number): Estudiante | undefined { return this.estudiantes().find(e => e.id === id); }
    obtenerCandidatos(): Estudiante[] { return this.candidatos(); }
    obtenerDetalle(id: number): Observable<Estudiante> {
        return this.http.get<DetalleApi>(`${this.url}/${id}`).pipe(map(d => this.convertir(d.expediente, d.materias, d.resumen, d.advertencia)));
    }
    evaluar(id: number, cum: number): Observable<unknown> {
        return this.http.put(`${this.url}/${id}/evaluar`, { cum }).pipe(tap(() => this.recargar()));
    }
    urlRecord(id: number): string { return `${this.url}/${id}/record`; }
    record(id: number): Observable<Blob> { return this.http.get(this.urlRecord(id), { responseType: 'blob' }); }
    calcularUV(cum: number | null): number | null {
        if (cum === null || !Number.isFinite(cum)) return null;
        if (cum >= 6 && cum <= 6.33) return 16;
        if (cum >= 6.34 && cum <= 6.66) return 12;
        if (cum >= 6.67 && cum <= 6.99) return 8;
        return null;
    }
    esCandidato(e: Estudiante): boolean { return this.candidatos().some(c => c.id === e.id); }
    clasificar(cum: number, avance: number = 100): string {
        // El avance no existe en el esquema actual: la clasificacion es preliminar.
        if (this.calcularUV(cum) !== null) return 'Candidato';
        if (Number.isFinite(cum) && cum >= 7 && cum <= 10) return 'No candidato';
        return 'Requiere revisión';
    }
    normalizar(texto: string): string {
        return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    }
}
