import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { API_URL } from '../config/api.config';
import { proveedoresPrueba } from '../testing/proveedores';
import { AvisosService } from './avisos';

describe('AvisosService', () => {

    let servicio: AvisosService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: proveedoresPrueba() });
        servicio = TestBed.inject(AvisosService);
        http = TestBed.inject(HttpTestingController);
    });

    it('carga los avisos al crearse', () => {
        expect(http.match(`${API_URL}/avisos`).length).toBe(1);
    });

    it('publica y elimina avisos', () => {
        servicio.publicarAviso(7).subscribe();
        expect(http.expectOne(`${API_URL}/avisos/7/publicar`).request.method).toBe('PUT');
        servicio.eliminarAviso(7).subscribe();
        expect(http.expectOne(`${API_URL}/avisos/7`).request.method).toBe('DELETE');
    });

});
