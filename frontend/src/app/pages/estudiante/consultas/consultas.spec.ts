import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { API_URL } from '../../../config/api.config';
import { EstudianteDatos } from '../../../services/estudiante-datos';
import { iniciarSesionPrueba, proveedoresPrueba } from '../../../testing/proveedores';
import { ConsultasEstudiante } from './consultas';

const BASE = `${API_URL}/estudiantes/7`;

describe('ConsultasEstudiante', () => {

    let fixture: ComponentFixture<ConsultasEstudiante>;
    let pagina: ConsultasEstudiante;
    let datos: EstudianteDatos;
    let http: HttpTestingController;

    beforeEach(async () => {
        iniciarSesionPrueba('ESTUDIANTE', 7);
        await TestBed.configureTestingModule({
            imports: [ConsultasEstudiante],
            providers: proveedoresPrueba()
        }).compileComponents();

        datos = TestBed.inject(EstudianteDatos);
        datos.incorporacion.set({ ciclo: 'II-2026', estado: 'INCORPORADO', fechaConfirmacion: null });
        datos.tutor.set({ nombre: 'Tutor', correo: 't@ues.edu.sv', numeroGrupo: 2 });
        datos.disponibilidades.set([
            { id: 2, fecha: '2099-01-02', horaInicio: '09:00', horaFin: '10:00', reservada: false },
            { id: 1, fecha: '2099-01-01', horaInicio: '09:00', horaFin: '10:00', reservada: false },
            { id: 3, fecha: '2099-01-01', horaInicio: '11:00', horaFin: '12:00', reservada: true }
        ]);

        fixture = TestBed.createComponent(ConsultasEstudiante);
        pagina = fixture.componentInstance;
        http = TestBed.inject(HttpTestingController);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('lista solo los horarios libres, del más próximo al más lejano', () => {
        expect(pagina.puedeAgendar()).toBe(true);
        expect(pagina.horariosLibres().map(h => h.id)).toEqual([1, 2]);
    });

    it('exige elegir horario y un motivo de al menos 10 caracteres', () => {
        pagina.agendar();
        expect(pagina.error()).toContain('Selecciona');

        pagina.seleccionar(1);
        pagina.motivo = 'corto';
        pagina.agendar();
        expect(pagina.error()).toContain('mínimo');
        http.expectNone(`${BASE}/consultas`);
    });

    it('agenda la consulta', () => {
        pagina.seleccionar(1);
        pagina.motivo = 'Necesito repasar derivadas';
        pagina.agendar();

        http.expectOne(`${BASE}/consultas`).flush({ id: 9, idDisponibilidad: 1, motivo: 'Necesito repasar derivadas', estado: 'AGENDADA', fechaReserva: '', fecha: '2099-01-01', horaInicio: '09:00', horaFin: '10:00' });
        http.expectOne(`${BASE}/disponibilidades`).flush([]);

        expect(pagina.exito()).toContain('agendada');
        expect(pagina.motivo).toBe('');
        expect(pagina.historial()[0].id).toBe(9);
    });

    it('avisa si el horario ya fue reservado por otro estudiante (flujo 5a)', () => {
        pagina.seleccionar(1);
        pagina.motivo = 'Necesito repasar derivadas';
        pagina.agendar();

        http.expectOne(`${BASE}/consultas`).flush({ mensaje: 'Ocupado' }, { status: 409, statusText: 'Conflicto' });
        http.expectOne(`${BASE}/disponibilidades`).flush([]);

        expect(pagina.error()).toContain('ya fue reservado');
        expect(pagina.idSeleccionado()).toBeNull();
    });

});
