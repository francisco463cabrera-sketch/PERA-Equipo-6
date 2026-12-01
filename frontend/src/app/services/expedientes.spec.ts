import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { API_URL } from '../config/api.config';
import { proveedoresPrueba } from '../testing/proveedores';
import { ExpedientesService } from './expedientes';

describe('ExpedientesService', () => {

    let servicio: ExpedientesService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: proveedoresPrueba() });
        servicio = TestBed.inject(ExpedientesService);
        http = TestBed.inject(HttpTestingController);
    });

    it('carga los expedientes al crearse', () => {
        const peticiones = http.match(r => r.url.startsWith(`${API_URL}/expedientes`));
        expect(peticiones.length).toBeGreaterThan(0);
    });

    it('calcula las UV según el CUM (RI-03)', () => {
        expect(servicio.calcularUV(6.0)).toBe(16);
        expect(servicio.calcularUV(6.33)).toBe(16);
        expect(servicio.calcularUV(6.5)).toBe(12);
        expect(servicio.calcularUV(6.99)).toBe(8);
        expect(servicio.calcularUV(7)).toBeNull();
        expect(servicio.calcularUV(5.99)).toBeNull();
        expect(servicio.calcularUV(null)).toBeNull();
    });

    it('clasifica el expediente', () => {
        expect(servicio.clasificar(6.5)).toBe('Candidato');
        expect(servicio.clasificar(8)).toBe('No candidato');
        expect(servicio.clasificar(4)).toBe('Requiere revisión');
    });

    it('normaliza texto para las búsquedas', () => {
        expect(servicio.normalizar('  Ingeniería ÁÉ ')).toBe('ingenieria ae');
    });

    it('evalúa un expediente con PUT y envía la cookie de sesión', () => {
        servicio.evaluar(3, 6.45).subscribe();
        const req = http.expectOne(`${API_URL}/expedientes/3/evaluar`);
        expect(req.request.method).toBe('PUT');
        expect(req.request.body).toEqual({ cum: 6.45 });
        expect(req.request.withCredentials).toBe(true);
    });

    it('descarga el récord como Blob', () => {
        servicio.record(3).subscribe();
        const req = http.expectOne(`${API_URL}/expedientes/3/record`);
        expect(req.request.responseType).toBe('blob');
    });

});
