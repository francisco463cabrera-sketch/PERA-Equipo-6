import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { API_URL } from '../config/api.config';
import { proveedoresPrueba } from '../testing/proveedores';
import { ReportesService } from './reportes';

describe('ReportesService', () => {

    let servicio: ReportesService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: proveedoresPrueba() });
        servicio = TestBed.inject(ReportesService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('calcula porcentajes sin dividir entre cero', () => {
        expect(servicio.calcularPorcentaje(1, 4)).toBe(25);
        expect(servicio.calcularPorcentaje(2, 3)).toBe(67);
        expect(servicio.calcularPorcentaje(5, 0)).toBe(0);
    });

    it('pide los indicadores del ciclo', () => {
        servicio.obtenerIndicadores('II-2026').subscribe();
        const req = http.expectOne(r => r.url === `${API_URL}/reportes/indicadores`);
        expect(req.request.params.get('ciclo')).toBe('II-2026');
        req.flush({});
    });

    it('genera un reporte por tipo', () => {
        servicio.generarReporte('GENERAL').subscribe();
        const req = http.expectOne(r => r.url === `${API_URL}/reportes/generar`);
        expect(req.request.params.get('tipo')).toBe('GENERAL');
        req.flush({});
    });

});
