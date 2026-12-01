import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { API_URL } from '../../../config/api.config';
import { DocenteDatos } from '../../../services/docente-datos';
import { iniciarSesionPrueba, proveedoresPrueba } from '../../../testing/proveedores';
import { AsistenciaDocente } from './asistencia';

const BASE = `${API_URL}/docentes/2`;

describe('AsistenciaDocente', () => {

    let fixture: ComponentFixture<AsistenciaDocente>;
    let pagina: AsistenciaDocente;
    let datos: DocenteDatos;
    let http: HttpTestingController;

    beforeEach(async () => {
        iniciarSesionPrueba('DOCENTE', 2);
        await TestBed.configureTestingModule({
            imports: [AsistenciaDocente],
            providers: proveedoresPrueba()
        }).compileComponents();

        datos = TestBed.inject(DocenteDatos);
        datos.perfil.set({ idGrupo: 1, nombre: 'D', correo: 'd@ues.edu.sv', telefono: null, numeroGrupo: 2, ciclo: 'II-2026' });
        datos.idGrupo.set(1);
        datos.estudiantes.set([
            { id: 1, nombre: 'Ana', carnet: 'AA12345', correo: '', telefono: null, cum: 6.5, uv: 12 },
            { id: 2, nombre: 'Beto', carnet: 'BB12345', correo: '', telefono: null, cum: 6.1, uv: 16 }
        ]);
        datos.computos.set([
            { id: 1, numero: 1, fechaInicio: '2026-10-01', fechaFin: '2026-10-31' },
            { id: 2, numero: 2, fechaInicio: '2026-11-01', fechaFin: '2026-11-30' }
        ]);

        fixture = TestBed.createComponent(AsistenciaDocente);
        pagina = fixture.componentInstance;
        http = TestBed.inject(HttpTestingController);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('muestra por defecto el cómputo más reciente', () => {
        expect(pagina.idComputo()).toBe(2);
        pagina.seleccionarComputo(1);
        expect(pagina.computo()?.numero).toBe(1);
    });

    it('valida el período del cómputo nuevo', () => {
        pagina.crearComputo();
        expect(pagina.errorComputo()).toContain('Completa');
        pagina.computoInicio = '2026-12-10';
        pagina.computoFin = '2026-12-01';
        pagina.crearComputo();
        expect(pagina.errorComputo()).toContain('posterior');
        http.expectNone(`${BASE}/computos?idGrupo=1`);
    });

    it('registra un cómputo y lo deja seleccionado', () => {
        pagina.computoInicio = '2026-12-01';
        pagina.computoFin = '2026-12-31';
        pagina.crearComputo();
        http.expectOne(`${BASE}/computos?idGrupo=1`).flush({ id: 3, numero: 3, fechaInicio: '2026-12-01', fechaFin: '2026-12-31' });
        expect(pagina.idComputo()).toBe(3);
        expect(pagina.exito()).toContain('Cómputo 3');
    });

    it('la clase debe caer dentro del cómputo y la hora de fin ser posterior', () => {
        pagina.fecha = '2026-11-10'; pagina.horaInicio = '10:00'; pagina.horaFin = '09:00';
        pagina.crearClase();
        expect(pagina.error()).toContain('posterior');

        pagina.fecha = '2026-12-15'; pagina.horaFin = '11:00';
        pagina.crearClase();
        expect(pagina.error()).toContain('período');
    });

    it('registra la clase, la abre con todos presentes y guarda la asistencia', () => {
        pagina.fecha = '2026-11-10'; pagina.horaInicio = '08:00'; pagina.horaFin = '10:00';
        pagina.crearClase();
        http.expectOne(`${BASE}/clases?idGrupo=1`).flush({ id: 20, idComputo: 2, fecha: '2026-11-10', horaInicio: '08:00', horaFin: '10:00' });

        expect(pagina.claseAbierta()?.id).toBe(20);
        expect(pagina.presentes()).toEqual({ 1: true, 2: true });

        pagina.alternar(2);
        pagina.guardar();
        const req = http.expectOne(`${BASE}/clases/20/asistencia?idGrupo=1`);
        expect(req.request.body.presentes).toEqual([{ idEstudiante: 1, asistio: true }, { idEstudiante: 2, asistio: false }]);
        req.flush([{ idClase: 20, idEstudiante: 1, asistio: true }, { idClase: 20, idEstudiante: 2, asistio: false }]);
        expect(pagina.exito()).toContain('guardada');
    });

    it('muestra el error de la API si la clase se cruza con otra', () => {
        pagina.fecha = '2026-11-10'; pagina.horaInicio = '08:00'; pagina.horaFin = '10:00';
        pagina.crearClase();
        http.expectOne(`${BASE}/clases?idGrupo=1`).flush({ mensaje: 'La clase se cruza con otra del mismo día.' }, { status: 409, statusText: 'Conflicto' });
        expect(pagina.error()).toBe('La clase se cruza con otra del mismo día.');
    });

});
