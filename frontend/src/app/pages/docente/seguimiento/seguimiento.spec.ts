import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { API_URL } from '../../../config/api.config';
import { DocenteDatos } from '../../../services/docente-datos';
import { iniciarSesionPrueba, proveedoresPrueba } from '../../../testing/proveedores';
import { SeguimientoDocente } from './seguimiento';

describe('SeguimientoDocente', () => {

    let fixture: ComponentFixture<SeguimientoDocente>;
    let pagina: SeguimientoDocente;
    let datos: DocenteDatos;
    let http: HttpTestingController;

    beforeEach(async () => {
        iniciarSesionPrueba('DOCENTE', 2);
        await TestBed.configureTestingModule({
            imports: [SeguimientoDocente],
            providers: proveedoresPrueba()
        }).compileComponents();

        datos = TestBed.inject(DocenteDatos);
        datos.estudiantes.set([{ id: 1, nombre: 'Ana', carnet: 'AA12345', correo: '', telefono: null, cum: 6.5, uv: 12 }]);
        datos.computos.set([{ id: 1, numero: 1, fechaInicio: '2026-11-01', fechaFin: '2026-11-30' }]);
        datos.bitacoras.set([{ idComputo: 1, idEstudiante: 1, temas: 'Límites', avances: 'Bien', observaciones: null, calificacion: 7 }]);

        fixture = TestBed.createComponent(SeguimientoDocente);
        pagina = fixture.componentInstance;
        http = TestBed.inject(HttpTestingController);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('al elegir un estudiante carga su bitácora guardada', () => {
        pagina.seleccionarEstudiante(1);
        expect(pagina.temas).toBe('Límites');
        expect(pagina.calificacion).toBe(7);
    });

    it('valida los campos obligatorios y la calificación', () => {
        pagina.guardar();
        expect(pagina.error()).toContain('estudiante');

        pagina.seleccionarEstudiante(1);
        pagina.temas = '';
        pagina.guardar();
        expect(pagina.error()).toContain('obligatorios');

        pagina.temas = 'Derivadas';
        pagina.calificacion = 11;
        pagina.guardar();
        expect(pagina.error()).toContain('entre 0 y 10');
    });

    it('guarda la bitácora', () => {
        pagina.seleccionarEstudiante(1);
        pagina.temas = ' Derivadas ';
        pagina.observaciones = '  ';
        pagina.calificacion = 9;
        pagina.guardar();

        const req = http.expectOne(`${API_URL}/docentes/2/bitacoras`);
        expect(req.request.body).toEqual({ idComputo: 1, idEstudiante: 1, temas: 'Derivadas', avances: 'Bien', observaciones: null, calificacion: 9 });
        req.flush(req.request.body);
        expect(pagina.exito()).toContain('guardada');
        expect(datos.bitacoraDe(1, 1)?.calificacion).toBe(9);
    });

});
