import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Observable, map, of, switchMap } from 'rxjs';
import { Temario } from '../../../models/temario';
import { TemariosService } from '../../../services/temarios';
import { GruposService } from '../../../services/grupos';
import { abrirArchivo, guardarArchivo } from '../../../services/archivos';

@Component({ selector: 'app-temarios', imports: [FormsModule, DatePipe], templateUrl: './temarios.html', styleUrl: './temarios.css' })
export class Temarios {
    readonly servicio = inject(TemariosService);
    private gruposService = inject(GruposService);
    mostrarFormulario = false;
    idTemarioEditar: number | null = null;
    titulo = '';
    idGrupo = 0;
    archivoSeleccionado: File | null = null;
    archivoActual = '';
    errorArchivo = '';
    busqueda = '';
    filtroCiclo = 'todos';
    filtroEstado = 'todos';
    mensaje = '';
    tipoMensaje = '';
    ocupado = false;
    temarioSeleccionado: Temario | null = null;
    get grupos() { return this.gruposService.obtenerGrupos(); }
    get ciclos(): string[] { return [...new Set([...this.grupos.map(g => g.ciclo), ...this.temarios.map(t => t.ciclo)])].sort(); }
    get temarios() { return this.servicio.obtenerTemarios(); }
    get totalPublicados() { return this.servicio.obtenerPorEstado('PUBLICADO').length; }
    get totalBorradores() { return this.servicio.obtenerPorEstado('BORRADOR').length; }
    get temariosFiltrados() {
        const texto = this.busqueda.trim().toLowerCase();
        return this.temarios.filter(t => (this.filtroCiclo === 'todos' || t.ciclo === this.filtroCiclo)
          && (this.filtroEstado === 'todos' || t.estado === this.filtroEstado)
          && `${t.titulo} ${t.nombreArchivo} ${t.ciclo} ${t.numeroGrupo}`.toLowerCase().includes(texto));
    }
    limpiarFiltros() { this.busqueda = ''; this.filtroCiclo = 'todos'; this.filtroEstado = 'todos'; this.servicio.recargar(); this.gruposService.recargar(); }
    nuevoTemario() { this.cerrarFormulario(); this.mostrarFormulario = true; this.mensaje = ''; }
    cerrarFormulario() { this.mostrarFormulario = false; this.idTemarioEditar = null; this.titulo = ''; this.idGrupo = 0; this.archivoSeleccionado = null; this.archivoActual = ''; this.errorArchivo = ''; }
    seleccionarArchivo(event: Event) {
        const input = event.target as HTMLInputElement;
        const archivo = input.files?.[0];
        this.archivoSeleccionado = null;
        this.errorArchivo = '';
        if (!archivo) return;
        const error = this.servicio.validarArchivo(archivo);
        if (error) { this.errorArchivo = error; input.value = ''; return; }
        this.archivoSeleccionado = archivo;
    }
    quitarArchivo() { this.archivoSeleccionado = null; this.errorArchivo = ''; }
    formatearTamano(bytes: number | null): string {
        if (bytes === null) return 'No disponible';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }
    get formularioValido() { return !!this.titulo.trim() && this.titulo.trim().length <= 180 && this.grupos.some(g => g.id === this.idGrupo) && !!(this.archivoSeleccionado || (this.idTemarioEditar !== null && this.archivoActual)) && !this.errorArchivo; }
    private coordinador(): number {
        try { const u = JSON.parse(sessionStorage.getItem('usuario') || 'null'); return u?.rol === 'COORDINADOR' && Number.isInteger(u.id) ? u.id : 0; } catch { return 0; }
    }
    private notificar(mensaje: string, tipo: string) { this.mensaje = mensaje; this.tipoMensaje = tipo; }
    private ejecutar(operacion: Observable<unknown>, mensaje: string, cerrar = false) {
        this.ocupado = true;
        operacion.subscribe({ next: () => { this.ocupado = false; if (cerrar) this.cerrarFormulario(); this.cerrarDetalle(); this.servicio.recargar(); this.notificar(mensaje, 'exito'); }, error: e => { this.ocupado = false; this.servicio.recargar(); this.notificar(e?.error?.mensaje || 'No se pudo completar la operacion.', 'error'); } });
    }
    guardarBorrador() { this.guardar(false); }
    publicarDesdeFormulario() { this.guardar(true); }
    private guardar(publicar: boolean) {
        if (this.ocupado || !this.formularioValido) return;
        const coordinador = this.coordinador();
        if (!coordinador) { this.notificar('Inicia sesion como coordinador.', 'error'); return; }
        const id = this.idTemarioEditar;
        const guardar = id === null
            ? this.servicio.crearTemario(this.titulo, this.idGrupo, coordinador, this.archivoSeleccionado!).pipe(map(r => r.id))
            : this.servicio.editarTemario(id, this.titulo, this.idGrupo, coordinador, this.archivoSeleccionado).pipe(map(() => id));
        const operacion = guardar.pipe(switchMap(nuevoId => {
            this.idTemarioEditar = nuevoId;
            this.archivoActual = this.archivoSeleccionado?.name || this.archivoActual;
            return publicar ? this.servicio.publicarTemario(nuevoId) : of(nuevoId);
        }));
        this.ejecutar(operacion, publicar ? 'Temario publicado.' : 'Borrador guardado.', true);
    }
    editarTemario(t: Temario) { if (t.estado !== 'BORRADOR' || this.ocupado) return; this.nuevoTemario(); this.idTemarioEditar = t.id; this.titulo = t.titulo; this.idGrupo = t.idGrupo; this.archivoActual = t.nombreArchivo; }
    publicarTemario(t: Temario) { if (!this.ocupado && t.estado === 'BORRADOR' && confirm('¿Publicar este temario?')) this.ejecutar(this.servicio.publicarTemario(t.id), 'Temario publicado.'); }
    eliminarTemario(t: Temario) { if (!this.ocupado && t.estado === 'BORRADOR' && confirm('¿Eliminar este borrador?')) this.ejecutar(this.servicio.eliminarTemario(t.id), 'Borrador eliminado.'); }
    verDetalle(t: Temario) { this.temarioSeleccionado = t; }
    cerrarDetalle() { this.temarioSeleccionado = null; }
    // Los PDF se piden con el token de la sesión
    verPdf(t: Temario): void { abrirArchivo(this.servicio.archivo(t.id), t.titulo); }
    descargarPdf(t: Temario): void {
        this.servicio.archivo(t.id).subscribe({ next: b => guardarArchivo(b, t.titulo), error: () => alert('No se pudo descargar el PDF.') });
    }
}
