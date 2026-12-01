import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { API_URL } from '../../../config/api.config';
import { DocenteDatos } from '../../../services/docente-datos';
import { iniciarSesionPrueba, proveedoresPrueba } from '../../../testing/proveedores';
import { ConsultasDocente } from './consultas';

const BASE = `${API_URL}/docentes/2`;

describe('ConsultasDocente', () => {

    let fixture: ComponentFixture<ConsultasDocente>;
    let pagina: ConsultasDocente;
    let datos: DocenteDatos;
    let http: HttpTestingController;

    beforeEach(async () => {
        iniciarSesionPrueba('DOCENTE', 2);
        await TestBed.configureTestingModule({
            imports: [ConsultasDocente],
            providers: proveedoresPrueba()
        }).compileComponents();

        datos = TestBed.inject(DocenteDatos);
        datos.disponibilidades.set([
            { id: 1, fecha: '2099-01-01', horaInicio: '09:00', horaFin: '10:00', reservada: false },
            { id: 2, fecha: '2099-01-01', horaInicio: '10:00', horaFin: '11:00', reservada: true },
            { id: 3, fecha: '2000-01-01', horaInicio: '10:00', horaFin: '11:00', reservada: false }
        ]);
        datos.consultas.set([
            { id: 5, idDisponibilidad: 2, idEstudiante: 1, nombreEstudiante: 'Ana', motivo: 'm', estado: 'AGENDADA', fecha: '2099-01-01', horaInicio: '10:00', horaFin: '11:00' }
        ]);

        fixture = TestBed.createComponent(ConsultasDocente);
        pagina = fixture.componentInstance;
        http = TestBed.inject(HttpTestingController);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('muestra solo los horarios de hoy en adelante', () => {
        expect(pagina.horarios().map(h => h.id)).toEqual([1, 2]);
    });

    it('valida el horario antes de enviarlo', () => {
        pagina.guardarHorario();
        expect(pagina.error()).toContain('Completa');

        pagina.fecha = '2000-01-01'; pagina.horaInicio = '09:00'; pagina.horaFin = '10:00';
        pagina.guardarHorario();
        expect(pagina.error()).toContain('anterior a hoy');

        pagina.fecha = '2099-02-01'; pagina.horaFin = '08:00';
        pagina.guardarHorario();
        expect(pagina.error()).toContain('posterior');
        http.expectNone(`${BASE}/disponibilidades`);
    });

    it('no permite editar un horario reservado', () => {
        pagina.editarHorario(datos.disponibilidades()[1]);
        expect(pagina.idEdicion()).toBeNull();
        pagina.editarHorario(datos.disponibilidades()[0]);
        expect(pagina.idEdicion()).toBe(1);
        expect(pagina.horaInicio).toBe('09:00');
    });

    it('publica un horario y muestra el cruce que informa la API', () => {
        pagina.fecha = '2099-02-01'; pagina.horaInicio = '09:00'; pagina.horaFin = '10:00';
        pagina.guardarHorario();
        http.expectOne(`${BASE}/disponibilidades`).flush({ mensaje: 'El horario se cruza con otro ya publicado.' }, { status: 409, statusText: 'Conflicto' });
        expect(pagina.error()).toContain('se cruza');

        pagina.guardarHorario();
        http.expectOne(`${BASE}/disponibilidades`).flush({ id: 9, fecha: '2099-02-01', horaInicio: '09:00', horaFin: '10:00', reservada: false });
        expect(pagina.exito()).toContain('publicado');
        expect(pagina.fecha).toBe('');
    });

    it('cancela una consulta agendada', () => {
        pagina.cancelar(datos.consultas()[0]);
        http.expectOne(`${BASE}/consultas/5/cancelar`).flush({ ...datos.consultas()[0], estado: 'CANCELADA' });
        expect(pagina.exito()).toContain('cancelada');
        expect(datos.disponibilidades()[1].reservada).toBe(false);
    });

});
