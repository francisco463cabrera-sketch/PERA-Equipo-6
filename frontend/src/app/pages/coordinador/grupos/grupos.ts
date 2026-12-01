import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { Grupo, DocenteTutor } from '../../../models/grupo';
import { Incorporacion } from '../../../models/incorporacion';
import { GruposService } from '../../../services/grupos';
import { ExpedientesService } from '../../../services/expedientes';

@Component({ selector: 'app-grupos', imports: [FormsModule, RouterLink], templateUrl: './grupos.html', styleUrl: './grupos.css' })
export class Grupos {
    busqueda = ''; filtroCiclo = 'todos'; mensaje = ''; tipoMensaje = '';
    mostrarFormulario = false; idGrupoEditar: number | null = null;
    numeroGrupo: number | null = null; cicloGrupo = ''; idDocente: number | null = null;
    private idGrupoSeleccionado = signal<number | null>(null);
    mostrarAsignacion = false; idEstudianteSeleccionado: number | null = null;
    ocupado = signal(false);
    constructor(public gruposService: GruposService, private expedientesService: ExpedientesService) { this.recargar(); }
    recargar(): void { this.gruposService.recargar(); }
    get ciclos(): string[] { return [...new Set(['II-2026', 'I-2027', 'II-2027', ...this.grupos.map(g => g.ciclo), ...this.gruposService.obtenerIncorporados().map(r => r.ciclo).filter((c): c is string => !!c)])]; }
    get grupos(): Grupo[] { return this.gruposService.obtenerGrupos(); }
    get docentes(): DocenteTutor[] { return this.gruposService.obtenerDocentes(); }
    get totalDocentesAsignados(): number { return new Set(this.grupos.map(g => g.idDocente)).size; }
    get estudiantesSinGrupo(): Incorporacion[] { return this.gruposService.obtenerSinGrupo(); }
    nombreDocente(id: number): string { return this.gruposService.obtenerDocente(id)?.nombre ?? 'Sin docente'; }
    get gruposFiltrados(): Grupo[] {
        const texto = this.expedientesService.normalizar(this.busqueda);
        return this.grupos.filter(g => (this.expedientesService.normalizar(this.nombreDocente(g.idDocente)).includes(texto) || `grupo ${g.numero}`.includes(texto)) && (this.filtroCiclo === 'todos' || g.ciclo === this.filtroCiclo));
    }
    limpiarFiltros(): void { this.busqueda = ''; this.filtroCiclo = 'todos'; }
    nuevoGrupo(): void { this.cerrarFormulario(); this.mostrarFormulario = true; this.mensaje = ''; }
    editarGrupo(g: Grupo): void { this.idGrupoEditar = g.id; this.numeroGrupo = g.numero; this.cicloGrupo = g.ciclo; this.idDocente = g.idDocente; this.mostrarFormulario = true; this.mensaje = ''; }
    get puedeGuardar(): boolean { return this.numeroGrupo !== null && Number.isInteger(this.numeroGrupo) && this.numeroGrupo > 0 && this.ciclos.includes(this.cicloGrupo) && this.docentes.some(d => d.id === this.idDocente); }
    guardarGrupo(): void {
        if (this.ocupado() || !this.puedeGuardar || this.numeroGrupo === null || this.idDocente === null) return;
        const solicitud = this.idGrupoEditar === null ? this.gruposService.crearGrupo(this.numeroGrupo, this.cicloGrupo, this.idDocente) : this.gruposService.editarGrupo(this.idGrupoEditar, this.numeroGrupo, this.cicloGrupo, this.idDocente);
        this.ejecutar(solicitud, 'Grupo guardado correctamente.', () => { this.cerrarFormulario(); this.limpiarFiltros(); });
    }
    cerrarFormulario(): void { this.mostrarFormulario = false; this.idGrupoEditar = null; this.numeroGrupo = null; this.cicloGrupo = ''; this.idDocente = null; }
    eliminarGrupo(g: Grupo): void {
        if (this.ocupado()) return;
        if (g.estudiantes.length) { this.mostrarMensaje('El grupo tiene estudiantes asignados.', 'error'); return; }
        if (!window.confirm(`¿Deseas desactivar el grupo ${g.numero}?`)) return;
        this.ejecutar(this.gruposService.eliminarGrupo(g.id), 'Grupo desactivado.', () => { if (this.grupoSeleccionado?.id === g.id) this.cerrarDetalle(); if (this.idGrupoEditar === g.id) this.cerrarFormulario(); });
    }
    get grupoSeleccionado(): Grupo | null { return this.grupos.find(g => g.id === this.idGrupoSeleccionado()) ?? null; }
    verGrupo(g: Grupo, asignar: boolean): void { this.idGrupoSeleccionado.set(g.id); this.mostrarAsignacion = asignar; this.idEstudianteSeleccionado = null; }
    cerrarDetalle(): void { this.idGrupoSeleccionado.set(null); this.mostrarAsignacion = false; this.idEstudianteSeleccionado = null; }
    get integrantes(): Incorporacion[] { return this.grupoSeleccionado ? this.gruposService.obtenerIntegrantes(this.grupoSeleccionado.id) : []; }
    get estudiantesDisponibles(): Incorporacion[] { return this.grupoSeleccionado ? this.gruposService.obtenerDisponibles(this.grupoSeleccionado.id) : []; }
    asignarEstudiante(): void {
        if (this.ocupado() || !this.grupoSeleccionado || this.idEstudianteSeleccionado === null) return;
        this.ejecutar(this.gruposService.asignarEstudiante(this.grupoSeleccionado.id, this.idEstudianteSeleccionado), 'Estudiante asignado correctamente.', () => { this.idEstudianteSeleccionado = null; });
    }
    retirarEstudiante(r: Incorporacion): void {
        if (this.ocupado() || !this.grupoSeleccionado || !window.confirm(`¿Deseas retirar a ${r.estudiante.nombre} de este grupo?`)) return;
        this.ejecutar(this.gruposService.retirarEstudiante(this.grupoSeleccionado.id, r.id), 'Estudiante retirado del grupo.');
    }
    formato(valor: number, decimales = 0): string { return Number.isFinite(valor) ? valor.toFixed(decimales) : '—'; }
    mostrarMensaje(mensaje: string, tipo: string): void { this.mensaje = mensaje; this.tipoMensaje = tipo; }
    private ejecutar(solicitud: Observable<unknown>, mensaje: string, exito?: () => void): void {
        this.ocupado.set(true);
        solicitud.subscribe({ next: () => { this.ocupado.set(false); exito?.(); this.recargar(); this.mostrarMensaje(mensaje, 'exito'); }, error: e => { this.ocupado.set(false); this.mostrarMensaje(e.error?.mensaje ?? 'No se pudo completar la operación.', 'error'); } });
    }
}
