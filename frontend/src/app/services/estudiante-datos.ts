
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, forkJoin, of, tap, throwError } from 'rxjs';

import { API_URL } from '../config/api.config';
import {
    Aviso,
    Bitacora,
    ClaseAsistencia,
    Computo,
    Consulta,
    DatosRegistro,
    Disponibilidad,
    Incorporacion,
    PerfilEstudiante,
    Temario,
    Tutor
} from '../models/estudiante.models';
import { UsuarioSesion, mensajeError, usuarioSesion } from './sesion';

// Datos del estudiante con sesión iniciada, obtenidos de la API.
// El layout llama a cargar() al entrar al módulo; los componentes
// leen las signals y las acciones devuelven Observables.

@Injectable({ providedIn: 'root' })
export class EstudianteDatos {

    private http = inject(HttpClient);

    // Estado de la carga inicial

    readonly cargando = signal(false);

    readonly errorCarga = signal('');

    // Datos de la sesión actual

    readonly perfil = signal<PerfilEstudiante>({
        nombre: '',
        carnet: '',
        correo: '',
        telefono: null,
        cum: null
    });

    readonly incorporacion = signal<Incorporacion>({
        ciclo: '',
        estado: 'PENDIENTE',
        fechaConfirmacion: null
    });

    // null = asignación pendiente
    readonly tutor = signal<Tutor | null>(null);

    readonly avisos = signal<Aviso[]>([]);

    readonly disponibilidades = signal<Disponibilidad[]>([]);

    readonly consultas = signal<Consulta[]>([]);

    readonly computos = signal<Computo[]>([]);

    readonly clases = signal<ClaseAsistencia[]>([]);

    readonly bitacoras = signal<Bitacora[]>([]);

    readonly temarios = signal<Temario[]>([]);

    // Valores derivados

    readonly uv = computed(() => this.calcularUv(this.perfil().cum));

    readonly avisosSinLeer = computed(
        () => this.avisos().filter(a => !a.leido).length
    );

    readonly estaIncorporado = computed(
        () => this.incorporacion().estado === 'INCORPORADO'
    );

    // Regla RI-03: UV derivadas del CUM

    calcularUv(cum: number | null): number | null {

        if (cum === null || cum >= 7 || cum < 6) {
            return null;
        }

        if (cum <= 6.33) return 16;
        if (cum <= 6.66) return 12;

        return 8;

    }

    // Ruta base del estudiante con sesión iniciada

    private get url(): string {
        return `${API_URL}/estudiantes/${usuarioSesion()?.idReferencia ?? 0}`;
    }

    // Carga inicial de todo el módulo

    cargar(): void {

        this.cargando.set(true);
        this.errorCarga.set('');

        forkJoin({
            perfil: this.http.get<PerfilEstudiante>(`${this.url}/perfil`),
            incorporacion: this.http.get<Incorporacion>(`${this.url}/incorporacion`),
            // 404 = todavía no tiene tutor
            tutor: this.http.get<Tutor>(`${this.url}/tutor`).pipe(
                catchError((e: HttpErrorResponse) => e.status === 404 ? of(null) : throwError(() => e))
            ),
            avisos: this.http.get<Aviso[]>(`${this.url}/avisos`),
            disponibilidades: this.http.get<Disponibilidad[]>(`${this.url}/disponibilidades`),
            consultas: this.http.get<Consulta[]>(`${this.url}/consultas`),
            computos: this.http.get<Computo[]>(`${this.url}/computos`),
            clases: this.http.get<ClaseAsistencia[]>(`${this.url}/asistencia`),
            bitacoras: this.http.get<Bitacora[]>(`${this.url}/bitacoras`),
            temarios: this.http.get<Temario[]>(`${this.url}/temarios`)
        }).pipe(
            finalize(() => this.cargando.set(false))
        ).subscribe({
            next: d => {
                this.perfil.set(d.perfil);
                this.incorporacion.set(d.incorporacion);
                this.tutor.set(d.tutor);
                this.avisos.set(d.avisos);
                this.disponibilidades.set(d.disponibilidades);
                this.consultas.set(d.consultas);
                this.computos.set(d.computos);
                this.clases.set(d.clases);
                this.bitacoras.set(d.bitacoras);
                this.temarios.set(d.temarios);
            },
            error: e => this.errorCarga.set(mensajeError(e, 'No se pudieron cargar tus datos.'))
        });

    }

    private recargarDisponibilidades(): void {
        this.http.get<Disponibilidad[]>(`${this.url}/disponibilidades`)
            .subscribe({ next: lista => this.disponibilidades.set(lista), error: () => {} });
    }

    // CU-E01 / CU-E02: registro con el récord en PDF

    registrar(datos: DatosRegistro): Observable<UsuarioSesion> {

        const form = new FormData();
        form.append('nombre', datos.nombre.trim());
        form.append('carnet', datos.carnet.trim());
        form.append('correo', datos.correo.trim().toLowerCase());
        form.append('telefono', datos.telefono.trim());
        form.append('contrasena', datos.contrasena);
        form.append('recordPdf', datos.recordPdf, datos.recordPdf.name);

        return this.http.post<UsuarioSesion>(`${API_URL}/auth/registro`, form);

    }

    // CU-E08: marcar aviso como leído

    marcarLeido(id: number): void {

        this.avisos.update(lista =>
            lista.map(a => (a.id === id ? { ...a, leido: true } : a))
        );

        this.http.post(`${this.url}/avisos/${id}/leido`, null).subscribe({
            error: () => this.avisos.update(lista =>
                lista.map(a => (a.id === id ? { ...a, leido: false } : a))
            )
        });

    }

    // CU-E04: agendar consulta.
    // Si el horario ya fue tomado (flujo 5a) la API responde 409 y se refrescan los horarios.

    agendarConsulta(idDisponibilidad: number, motivo: string): Observable<Consulta> {

        return this.http.post<Consulta>(`${this.url}/consultas`, {
            idDisponibilidad,
            motivo: motivo.trim()
        }).pipe(
            tap(consulta => this.consultas.update(lista => [consulta, ...lista])),
            finalize(() => this.recargarDisponibilidades())
        );

    }

    // CU-E06: cancelar. Solo AGENDADA (RI-12); la API libera el horario.

    cancelarConsulta(id: number): Observable<Consulta> {

        return this.http.patch<Consulta>(`${this.url}/consultas/${id}/cancelar`, null).pipe(
            tap(consulta => this.consultas.update(lista =>
                lista.map(c => (c.id === id ? consulta : c))
            )),
            finalize(() => this.recargarDisponibilidades())
        );

    }

    // CU-E10: descargar un temario publicado

    descargarTemario(id: number): Observable<Blob> {
        return this.http.get(`${API_URL}/temarios/${id}/archivo`, { responseType: 'blob' });
    }

}
