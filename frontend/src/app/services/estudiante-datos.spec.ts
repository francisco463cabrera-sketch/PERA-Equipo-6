import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_URL } from '../config/api.config';
import { iniciarSesionPrueba, proveedoresPrueba } from '../testing/proveedores';
import { EstudianteDatos } from './estudiante-datos';

const BASE = `${API_URL}/estudiantes/7`;

describe('EstudianteDatos', () => {

    let datos: EstudianteDatos;
    let http: HttpTestingController;

    // Responde la carga inicial del módulo
    function responderCarga(tutor: object | null = { nombre: 'Ing. Tutor', correo: 't@ues.edu.sv', numeroGrupo: 2 }): void {
        http.expectOne(`${BASE}/perfil`).flush({ nombre: 'Ana', carnet: 'AA12345', correo: 'a@ues.edu.sv', telefono: null, cum: 6.5 });
        http.expectOne(`${BASE}/incorporacion`).flush({ ciclo: 'II-2026', estado: 'INCORPORADO', fechaConfirmacion: '2026-11-01' });
        const reqTutor = http.expectOne(`${BASE}/tutor`);
        if (tutor) reqTutor.flush(tutor);
        else reqTutor.flush({ mensaje: 'Sin tutor' }, { status: 404, statusText: 'No encontrado' });
        http.expectOne(`${BASE}/avisos`).flush([
            { id: 1, titulo: 'A', contenido: 'x', tipo: 'GENERAL', fechaEmision: '2026-11-01T10:00:00', remitente: 'C', leido: false },
            { id: 2, titulo: 'B', contenido: 'y', tipo: 'DIRIGIDO', fechaEmision: '2026-11-02T10:00:00', remitente: 'C', leido: true }
        ]);
        http.expectOne(`${BASE}/disponibilidades`).flush([{ id: 5, fecha: '2026-12-10', horaInicio: '09:00', horaFin: '10:00', reservada: false }]);
        http.expectOne(`${BASE}/consultas`).flush([]);
        http.expectOne(`${BASE}/computos`).flush([{ id: 1, numero: 1, fechaInicio: '2026-11-01', fechaFin: '2026-12-01' }]);
        http.expectOne(`${BASE}/asistencia`).flush([]);
        http.expectOne(`${BASE}/bitacoras`).flush([]);
        http.expectOne(`${BASE}/temarios`).flush([]);
    }

    beforeEach(() => {
        iniciarSesionPrueba('ESTUDIANTE', 7);
        TestBed.configureTestingModule({ providers: proveedoresPrueba() });
        datos = TestBed.inject(EstudianteDatos);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        http.verify();
        sessionStorage.clear();
    });

    it('calcula las UV según el CUM (RI-03)', () => {
        expect(datos.calcularUv(6.2)).toBe(16);
        expect(datos.calcularUv(6.5)).toBe(12);
        expect(datos.calcularUv(6.8)).toBe(8);
        expect(datos.calcularUv(7.2)).toBeNull();
        expect(datos.calcularUv(null)).toBeNull();
    });

    it('carga todos los datos del estudiante de la sesión', () => {
        datos.cargar();
        expect(datos.cargando()).toBe(true);
        responderCarga();

        expect(datos.cargando()).toBe(false);
        expect(datos.perfil().nombre).toBe('Ana');
        expect(datos.uv()).toBe(12);
        expect(datos.estaIncorporado()).toBe(true);
        expect(datos.tutor()?.numeroGrupo).toBe(2);
        expect(datos.avisosSinLeer()).toBe(1);
        expect(datos.computos().length).toBe(1);
    });

    it('un 404 del tutor significa asignación pendiente, no error', () => {
        datos.cargar();
        responderCarga(null);
        expect(datos.tutor()).toBeNull();
        expect(datos.errorCarga()).toBe('');
    });

    it('muestra un error si la API falla', () => {
        datos.cargar();
        http.expectOne(`${BASE}/perfil`).flush({ mensaje: 'Falla' }, { status: 500, statusText: 'Error' });
        // forkJoin cancela el resto de las peticiones al primer error
        expect(http.match(() => true).every(r => r.cancelled)).toBe(true);
        expect(datos.errorCarga()).toBe('Falla');
    });

    it('marca un aviso como leído y lo revierte si la API falla', () => {
        datos.cargar();
        responderCarga();

        datos.marcarLeido(1);
        expect(datos.avisosSinLeer()).toBe(0);
        http.expectOne(`${BASE}/avisos/1/leido`).flush(null, { status: 500, statusText: 'Error' });
        expect(datos.avisosSinLeer()).toBe(1);
    });

    it('agenda una consulta y refresca los horarios', () => {
        datos.agendarConsulta(5, '  Repasar derivadas  ').subscribe();

        const req = http.expectOne(`${BASE}/consultas`);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual({ idDisponibilidad: 5, motivo: 'Repasar derivadas' });
        req.flush({ id: 9, idDisponibilidad: 5, motivo: 'Repasar derivadas', estado: 'AGENDADA', fechaReserva: '', fecha: '2026-12-10', horaInicio: '09:00', horaFin: '10:00' });

        expect(datos.consultas()[0].id).toBe(9);
        http.expectOne(`${BASE}/disponibilidades`).flush([]);
    });

    it('si el horario ya fue tomado (409) también refresca los horarios', () => {
        let error = 0;
        datos.agendarConsulta(5, 'Motivo de prueba').subscribe({ error: e => error = e.status });
        http.expectOne(`${BASE}/consultas`).flush({ mensaje: 'Ocupado' }, { status: 409, statusText: 'Conflicto' });
        expect(error).toBe(409);
        http.expectOne(`${BASE}/disponibilidades`).flush([]);
    });

    it('cancela una consulta', () => {
        datos.consultas.set([{ id: 9, idDisponibilidad: 5, motivo: 'm', estado: 'AGENDADA', fechaReserva: '', fecha: '2026-12-10', horaInicio: '09:00', horaFin: '10:00' }]);
        datos.cancelarConsulta(9).subscribe();
        const req = http.expectOne(`${BASE}/consultas/9/cancelar`);
        expect(req.request.method).toBe('PATCH');
        req.flush({ ...datos.consultas()[0], estado: 'CANCELADA' });
        expect(datos.consultas()[0].estado).toBe('CANCELADA');
        http.expectOne(`${BASE}/disponibilidades`).flush([]);
    });

    it('registra al estudiante enviando el formulario con el PDF', () => {
        const pdf = new File(['%PDF-'], 'record.pdf', { type: 'application/pdf' });
        datos.registrar({ nombre: ' Ana ', carnet: 'aa12345', correo: 'A@UES.EDU.SV', telefono: '', contrasena: 'Secreta123', recordPdf: pdf }).subscribe();

        const req = http.expectOne(`${API_URL}/auth/registro`);
        const form = req.request.body as FormData;
        expect(form.get('nombre')).toBe('Ana');
        expect(form.get('correo')).toBe('a@ues.edu.sv');
        expect(form.get('recordPdf')).toBeInstanceOf(File);
        req.flush({});
    });

});
