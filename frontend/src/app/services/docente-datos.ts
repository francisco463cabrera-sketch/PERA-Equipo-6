
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, forkJoin, map, tap } from 'rxjs';

import { API_URL } from '../config/api.config';
import {
    BitacoraEstudiante,
    GrupoDocente,
    ClaseGrupo,
    ConsultaDocente,
    DisponibilidadDocente,
    EstudianteGrupo,
    PerfilDocente,
    RegistroAsistencia,
    ResumenAsistencia
} from '../models/docente.models';
import { Computo, Temario } from '../models/estudiante.models';
import { mensajeError, usuarioSesion } from './sesion';

// Datos del docente tutor con sesión iniciada, obtenidos de la API.
// El layout llama a cargar() al entrar al módulo; los componentes
// leen las signals y las acciones devuelven Observables.
// Los estudiantes se identifican con su id de egresado.

@Injectable({ providedIn: 'root' })
export class DocenteDatos {

    private http = inject(HttpClient);

    // Estado de la carga inicial

    readonly cargando = signal(false);

    readonly errorCarga = signal('');

    // Perfil de la sesión actual

    readonly perfil = signal<PerfilDocente>({
        nombre: '',
        correo: '',
        telefono: null,
        idGrupo: 0,
        numeroGrupo: 0,
        ciclo: ''
    });

    readonly estudiantes = signal<EstudianteGrupo[]>([]);

    readonly computos = signal<Computo[]>([]);

    readonly clases = signal<ClaseGrupo[]>([]);

    readonly asistencias = signal<RegistroAsistencia[]>([]);

    readonly bitacoras = signal<BitacoraEstudiante[]>([]);

    readonly disponibilidades = signal<DisponibilidadDocente[]>([]);

    readonly consultas = signal<ConsultaDocente[]>([]);

    readonly temarios = signal<Temario[]>([]);

    // Valores derivados

    readonly consultasAgendadas = computed(
        () => this.consultas().filter(c => c.estado === 'AGENDADA').length
    );

    // Horarios libres de hoy en adelante

    readonly horariosLibres = computed(
        () => this.disponibilidades().filter(d => !d.reservada && d.fecha >= this.hoy()).length
    );

    // Grupos activos del docente y grupo con el que se trabaja
    // (0 = la API usa el grupo más reciente)

    readonly grupos = signal<GrupoDocente[]>([]);

    readonly idGrupo = signal(0);

    // Ruta del docente con sesión iniciada; siempre indica el grupo elegido

    private ruta(subruta: string): string {
        const base = `${API_URL}/docentes/${usuarioSesion()?.idReferencia ?? 0}/${subruta}`;
        return this.idGrupo() > 0 ? `${base}?idGrupo=${this.idGrupo()}` : base;
    }

    // Entrada al módulo: se parte del grupo más reciente del docente

    iniciar(): void {
        this.idGrupo.set(0);
        this.cargar();
    }

    // Cambiar de grupo recarga todo el módulo

    seleccionarGrupo(idGrupo: number): void {
        this.idGrupo.set(idGrupo);
        this.cargar();
    }

    // Carga inicial de todo el módulo

    cargar(): void {

        this.cargando.set(true);
        this.errorCarga.set('');

        forkJoin({
            grupos: this.http.get<GrupoDocente[]>(this.ruta(`grupos`)),
            perfil: this.http.get<PerfilDocente>(this.ruta(`perfil`)),
            estudiantes: this.http.get<EstudianteGrupo[]>(this.ruta(`estudiantes`)),
            computos: this.http.get<Computo[]>(this.ruta(`computos`)),
            clases: this.http.get<ClaseGrupo[]>(this.ruta(`clases`)),
            asistencias: this.http.get<RegistroAsistencia[]>(this.ruta(`asistencias`)),
            bitacoras: this.http.get<BitacoraEstudiante[]>(this.ruta(`bitacoras`)),
            disponibilidades: this.http.get<DisponibilidadDocente[]>(this.ruta(`disponibilidades`)),
            consultas: this.http.get<ConsultaDocente[]>(this.ruta(`consultas`)),
            temarios: this.http.get<Temario[]>(this.ruta(`temarios`))
        }).pipe(
            finalize(() => this.cargando.set(false))
        ).subscribe({
            next: d => {
                this.perfil.set(d.perfil);
                this.grupos.set(d.grupos);
                this.idGrupo.set(d.perfil.idGrupo);
                this.estudiantes.set(d.estudiantes);
                this.computos.set(d.computos);
                this.clases.set(d.clases);
                this.asistencias.set(d.asistencias);
                this.bitacoras.set(d.bitacoras);
                this.disponibilidades.set(d.disponibilidades);
                this.consultas.set(d.consultas);
                this.temarios.set(d.temarios);
            },
            error: e => this.errorCarga.set(mensajeError(e, 'No se pudieron cargar los datos del grupo.'))
        });

    }

    // ---------- Cómputos ----------

    crearComputo(fechaInicio: string, fechaFin: string): Observable<Computo> {

        return this.http.post<Computo>(this.ruta(`computos`), { fechaInicio, fechaFin }).pipe(
            tap(computo => this.computos.update(lista =>
                [...lista, computo].sort((a, b) => a.numero - b.numero)
            ))
        );

    }

    // ---------- Asistencia ----------

    // ¿La clase ya tiene la asistencia registrada?

    claseRegistrada(idClase: number): boolean {
        return this.asistencias().some(a => a.idClase === idClase);
    }

    // Asistencia guardada de una clase: id del estudiante -> asistió

    asistenciaDeClase(idClase: number): Record<number, boolean> {

        const resultado: Record<number, boolean> = {};

        for (const a of this.asistencias()) {
            if (a.idClase === idClase) {
                resultado[a.idEstudiante] = a.asistio;
            }
        }

        return resultado;

    }

    // Conteo de asistencia de un estudiante (de un cómputo o de todos)

    resumenAsistencia(idEstudiante: number, idComputo?: number): ResumenAsistencia {

        const idsClases = this.clases()
            .filter(c => idComputo === undefined || c.idComputo === idComputo)
            .map(c => c.id);

        const registros = this.asistencias()
            .filter(a => a.idEstudiante === idEstudiante && idsClases.includes(a.idClase));

        const asistidas = registros.filter(r => r.asistio).length;

        return {
            asistidas,
            total: registros.length,
            porcentaje: registros.length === 0
                ? null
                : Math.round((asistidas / registros.length) * 100)
        };

    }

    // Porcentaje de asistencia de todo el grupo en un cómputo

    asistenciaGrupo(idComputo: number): number | null {

        const idsClases = this.clases()
            .filter(c => c.idComputo === idComputo)
            .map(c => c.id);

        const registros = this.asistencias().filter(a => idsClases.includes(a.idClase));

        if (registros.length === 0) {
            return null;
        }

        return Math.round(
            (registros.filter(r => r.asistio).length / registros.length) * 100
        );

    }

    // Registrar una clase nueva dentro de un cómputo.
    // La API responde 409 si se cruza con otra clase del mismo día.

    crearClase(idComputo: number, fecha: string, horaInicio: string, horaFin: string): Observable<ClaseGrupo> {

        return this.http.post<ClaseGrupo>(this.ruta(`clases`), { idComputo, fecha, horaInicio, horaFin }).pipe(
            tap(clase => this.clases.update(lista => [...lista, clase]))
        );

    }

    // Guardar la asistencia de una clase (reemplaza la anterior)

    guardarAsistencia(idClase: number, presentes: Record<number, boolean>): Observable<RegistroAsistencia[]> {

        const cuerpo = {
            presentes: this.estudiantes().map(e => ({
                idEstudiante: e.id,
                asistio: presentes[e.id] ?? false
            }))
        };

        return this.http.put<RegistroAsistencia[]>(this.ruta(`clases/${idClase}/asistencia`), cuerpo).pipe(
            tap(nuevos => this.asistencias.update(lista => [
                ...lista.filter(a => a.idClase !== idClase),
                ...nuevos
            ]))
        );

    }

    // ---------- Bitácora ----------

    bitacoraDe(idComputo: number, idEstudiante: number): BitacoraEstudiante | null {

        return this.bitacoras().find(
            b => b.idComputo === idComputo && b.idEstudiante === idEstudiante
        ) ?? null;

    }

    // Crear o actualizar la bitácora de un estudiante en un cómputo

    guardarBitacora(bitacora: BitacoraEstudiante): Observable<BitacoraEstudiante> {

        return this.http.put<BitacoraEstudiante>(this.ruta(`bitacoras`), bitacora).pipe(
            tap(guardada => this.bitacoras.update(lista => [
                ...lista.filter(
                    b => !(b.idComputo === guardada.idComputo && b.idEstudiante === guardada.idEstudiante)
                ),
                guardada
            ]))
        );

    }

    // ---------- Consultas ----------

    // Publicar un horario de consulta (409 si se cruza con otro)

    agregarDisponibilidad(fecha: string, horaInicio: string, horaFin: string): Observable<DisponibilidadDocente> {

        return this.http.post<DisponibilidadDocente>(this.ruta(`disponibilidades`), { fecha, horaInicio, horaFin }).pipe(
            tap(horario => this.disponibilidades.update(lista => [...lista, horario]))
        );

    }

    // Modificar un horario libre (RF-18). 409 si está reservado o se cruza con otro.

    modificarDisponibilidad(id: number, fecha: string, horaInicio: string, horaFin: string): Observable<DisponibilidadDocente> {

        return this.http.put<DisponibilidadDocente>(this.ruta(`disponibilidades/${id}`), { fecha, horaInicio, horaFin }).pipe(
            tap(horario => this.disponibilidades.update(lista =>
                lista.map(d => (d.id === id ? horario : d))
            ))
        );

    }

    // Retirar un horario. Solo si nadie lo reservó.

    eliminarDisponibilidad(id: number): Observable<void> {

        return this.http.delete(this.ruta(`disponibilidades/${id}`)).pipe(
            tap(() => this.disponibilidades.update(lista => lista.filter(d => d.id !== id))),
            map(() => undefined)
        );

    }

    // Marcar como realizada una consulta agendada

    marcarConsultaRealizada(id: number): Observable<ConsultaDocente> {

        return this.http.patch<ConsultaDocente>(this.ruta(`consultas/${id}/realizada`), null).pipe(
            tap(consulta => this.actualizarConsulta(consulta))
        );

    }

    // Cancelar una consulta. Solo AGENDADA (RI-12);
    // la API libera el horario y avisa al estudiante.

    cancelarConsulta(id: number): Observable<ConsultaDocente> {

        return this.http.patch<ConsultaDocente>(this.ruta(`consultas/${id}/cancelar`), null).pipe(
            tap(consulta => {
                this.actualizarConsulta(consulta);
                this.disponibilidades.update(lista =>
                    lista.map(d => (d.id === consulta.idDisponibilidad ? { ...d, reservada: false } : d))
                );
            })
        );

    }

    private actualizarConsulta(consulta: ConsultaDocente): void {
        this.consultas.update(lista => lista.map(c => (c.id === consulta.id ? consulta : c)));
    }

    // ---------- Temarios ----------

    descargarTemario(id: number): Observable<Blob> {
        return this.http.get(`${API_URL}/temarios/${id}/archivo`, { responseType: 'blob' });
    }

    // ---------- Utilidades ----------

    // Fecha de hoy en formato AAAA-MM-DD (hora local)

    hoy(): string {

        const f = new Date();

        const mes = String(f.getMonth() + 1).padStart(2, '0');
        const dia = String(f.getDate()).padStart(2, '0');

        return `${f.getFullYear()}-${mes}-${dia}`;

    }

}
