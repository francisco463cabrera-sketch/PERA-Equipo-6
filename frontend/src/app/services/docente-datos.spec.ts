import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_URL } from '../config/api.config';
import { iniciarSesionPrueba, proveedoresPrueba } from '../testing/proveedores';
import { DocenteDatos } from './docente-datos';

const BASE = `${API_URL}/docentes/2`;

describe('DocenteDatos', () => {

    let datos: DocenteDatos;
    let http: HttpTestingController;

    // Responde la carga inicial; sufijo = '' (grupo por defecto) o '?idGrupo=N'
    function responderCarga(sufijo = '', idGrupo = 1, numero = 2): void {
        http.expectOne(`${BASE}/grupos${sufijo}`).flush([
            { id: 1, numero: 2, ciclo: 'II-2026', estudiantes: 2 },
            { id: 3, numero: 5, ciclo: 'II-2026', estudiantes: 0 }
        ]);
        http.expectOne(`${BASE}/perfil${sufijo}`).flush({ idGrupo, nombre: 'Ing. Docente', correo: 'd@ues.edu.sv', telefono: null, numeroGrupo: numero, ciclo: 'II-2026' });
        http.expectOne(`${BASE}/estudiantes${sufijo}`).flush([
            { id: 1, nombre: 'Ana', carnet: 'AA12345', correo: 'a@ues.edu.sv', telefono: null, cum: 6.5, uv: 12 },
            { id: 2, nombre: 'Beto', carnet: 'BB12345', correo: 'b@ues.edu.sv', telefono: null, cum: 6.1, uv: 16 }
        ]);
        http.expectOne(`${BASE}/computos${sufijo}`).flush([{ id: 1, numero: 1, fechaInicio: '2026-11-01', fechaFin: '2026-12-01' }]);
        http.expectOne(`${BASE}/clases${sufijo}`).flush([
            { id: 10, idComputo: 1, fecha: '2026-11-05', horaInicio: '08:00', horaFin: '10:00' },
            { id: 11, idComputo: 1, fecha: '2026-11-12', horaInicio: '08:00', horaFin: '10:00' }
        ]);
        http.expectOne(`${BASE}/asistencias${sufijo}`).flush([
            { idClase: 10, idEstudiante: 1, asistio: true },
            { idClase: 10, idEstudiante: 2, asistio: false },
            { idClase: 11, idEstudiante: 1, asistio: true },
            { idClase: 11, idEstudiante: 2, asistio: true }
        ]);
        http.expectOne(`${BASE}/bitacoras${sufijo}`).flush([]);
        http.expectOne(`${BASE}/disponibilidades${sufijo}`).flush([
            { id: 1, fecha: '2099-01-01', horaInicio: '09:00', horaFin: '10:00', reservada: false },
            { id: 2, fecha: '2099-01-01', horaInicio: '10:00', horaFin: '11:00', reservada: true },
            { id: 3, fecha: '2000-01-01', horaInicio: '10:00', horaFin: '11:00', reservada: false }
        ]);
        http.expectOne(`${BASE}/consultas${sufijo}`).flush([
            { id: 5, idDisponibilidad: 2, idEstudiante: 1, nombreEstudiante: 'Ana', motivo: 'm', estado: 'AGENDADA', fecha: '2099-01-01', horaInicio: '10:00', horaFin: '11:00' }
        ]);
        http.expectOne(`${BASE}/temarios${sufijo}`).flush([]);
    }

    beforeEach(() => {
        iniciarSesionPrueba('DOCENTE', 2);
        TestBed.configureTestingModule({ providers: proveedoresPrueba() });
        datos = TestBed.inject(DocenteDatos);
        http = TestBed.inject(HttpTestingController);
        datos.iniciar();
        responderCarga();
    });

    afterEach(() => {
        http.verify();
        sessionStorage.clear();
    });

    it('carga los datos del grupo por defecto', () => {
        expect(datos.idGrupo()).toBe(1);
        expect(datos.grupos().length).toBe(2);
        expect(datos.estudiantes().length).toBe(2);
        expect(datos.consultasAgendadas()).toBe(1);
        expect(datos.horariosLibres()).toBe(1); // ignora el reservado y el del pasado
    });

    it('resume la asistencia por estudiante y por grupo', () => {
        expect(datos.resumenAsistencia(2)).toEqual({ asistidas: 1, total: 2, porcentaje: 50 });
        expect(datos.resumenAsistencia(1, 1)).toEqual({ asistidas: 2, total: 2, porcentaje: 100 });
        expect(datos.resumenAsistencia(1, 99)).toEqual({ asistidas: 0, total: 0, porcentaje: null });
        expect(datos.asistenciaGrupo(1)).toBe(75);
        expect(datos.asistenciaGrupo(99)).toBeNull();
        expect(datos.claseRegistrada(10)).toBe(true);
        expect(datos.asistenciaDeClase(10)).toEqual({ 1: true, 2: false });
    });

    it('al cambiar de grupo, todas las peticiones indican el grupo elegido', () => {
        datos.seleccionarGrupo(3);
        responderCarga('?idGrupo=3', 3, 5);
        expect(datos.perfil().numeroGrupo).toBe(5);
    });

    it('crea un cómputo y lo agrega ordenado', () => {
        datos.crearComputo('2026-12-02', '2026-12-30').subscribe();
        const req = http.expectOne(`${BASE}/computos?idGrupo=1`);
        expect(req.request.body).toEqual({ fechaInicio: '2026-12-02', fechaFin: '2026-12-30' });
        req.flush({ id: 2, numero: 2, fechaInicio: '2026-12-02', fechaFin: '2026-12-30' });
        expect(datos.computos().map(c => c.numero)).toEqual([1, 2]);
    });

    it('guarda la asistencia con una fila por estudiante (los no marcados quedan ausentes)', () => {
        datos.guardarAsistencia(11, { 1: true }).subscribe();
        const req = http.expectOne(`${BASE}/clases/11/asistencia?idGrupo=1`);
        expect(req.request.method).toBe('PUT');
        expect(req.request.body).toEqual({ presentes: [{ idEstudiante: 1, asistio: true }, { idEstudiante: 2, asistio: false }] });
        req.flush([{ idClase: 11, idEstudiante: 1, asistio: true }, { idClase: 11, idEstudiante: 2, asistio: false }]);
        expect(datos.asistenciaDeClase(11)).toEqual({ 1: true, 2: false });
    });

    it('guarda la bitácora reemplazando la anterior', () => {
        const bitacora = { idComputo: 1, idEstudiante: 1, temas: 'T', avances: 'A', observaciones: null, calificacion: 8 };
        datos.guardarBitacora(bitacora).subscribe();
        http.expectOne(`${BASE}/bitacoras?idGrupo=1`).flush(bitacora);
        datos.guardarBitacora({ ...bitacora, calificacion: 9 }).subscribe();
        http.expectOne(`${BASE}/bitacoras?idGrupo=1`).flush({ ...bitacora, calificacion: 9 });
        expect(datos.bitacoras().length).toBe(1);
        expect(datos.bitacoraDe(1, 1)?.calificacion).toBe(9);
    });

    it('administra los horarios de consulta', () => {
        datos.agregarDisponibilidad('2099-02-01', '08:00', '09:00').subscribe();
        http.expectOne(`${BASE}/disponibilidades?idGrupo=1`).flush({ id: 9, fecha: '2099-02-01', horaInicio: '08:00', horaFin: '09:00', reservada: false });
        expect(datos.disponibilidades().some(d => d.id === 9)).toBe(true);

        datos.modificarDisponibilidad(9, '2099-02-01', '09:00', '10:00').subscribe();
        http.expectOne(`${BASE}/disponibilidades/9?idGrupo=1`).flush({ id: 9, fecha: '2099-02-01', horaInicio: '09:00', horaFin: '10:00', reservada: false });
        expect(datos.disponibilidades().find(d => d.id === 9)?.horaInicio).toBe('09:00');

        datos.eliminarDisponibilidad(9).subscribe();
        http.expectOne(`${BASE}/disponibilidades/9?idGrupo=1`).flush(null);
        expect(datos.disponibilidades().some(d => d.id === 9)).toBe(false);
    });

    it('cancelar una consulta libera el horario', () => {
        datos.cancelarConsulta(5).subscribe();
        http.expectOne(`${BASE}/consultas/5/cancelar?idGrupo=1`).flush({ ...datos.consultas()[0], estado: 'CANCELADA' });
        expect(datos.consultas()[0].estado).toBe('CANCELADA');
        expect(datos.disponibilidades().find(d => d.id === 2)?.reservada).toBe(false);
    });

    it('marca una consulta como realizada', () => {
        datos.marcarConsultaRealizada(5).subscribe();
        http.expectOne(`${BASE}/consultas/5/realizada?idGrupo=1`).flush({ ...datos.consultas()[0], estado: 'REALIZADA' });
        expect(datos.consultasAgendadas()).toBe(0);
    });

});
