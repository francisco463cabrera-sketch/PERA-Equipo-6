import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { API_URL } from '../config/api.config';
import { proveedoresPrueba } from '../testing/proveedores';
import { TemariosService } from './temarios';

describe('TemariosService', () => {

    let servicio: TemariosService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: proveedoresPrueba() });
        servicio = TestBed.inject(TemariosService);
        http = TestBed.inject(HttpTestingController);
    });

    it('carga los temarios y arma la URL del PDF', () => {
        http.expectOne(`${API_URL}/temarios`).flush([
            { id: 4, titulo: 'T', estado: 'PUBLICADO', ciclo: 'II-2026' },
            { id: 5, titulo: 'B', estado: 'BORRADOR', ciclo: 'II-2026' }
        ]);
        expect(servicio.obtenerTemarios()[0].urlArchivo).toBe(`${API_URL}/temarios/4/archivo`);
        expect(servicio.obtenerPorEstado('BORRADOR').length).toBe(1);
        expect(servicio.obtenerPublicados('II-2026').map(t => t.id)).toEqual([4]);
    });

    it('valida que el archivo sea un PDF no vacío', () => {
        expect(servicio.validarArchivo(new File(['x'], 'a.txt', { type: 'text/plain' }))).toContain('PDF');
        expect(servicio.validarArchivo(new File([], 'a.pdf', { type: 'application/pdf' }))).toContain('vacio');
        expect(servicio.validarArchivo(new File(['%PDF-'], 'a.pdf', { type: 'application/pdf' }))).toBeNull();
    });

    it('descarga el PDF con la sesión', () => {
        servicio.archivo(4).subscribe();
        const req = http.expectOne(`${API_URL}/temarios/4/archivo`);
        expect(req.request.responseType).toBe('blob');
        expect(req.request.withCredentials).toBe(true);
    });

});
