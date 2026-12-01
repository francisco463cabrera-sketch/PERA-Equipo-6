import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { API_URL } from '../config/api.config';
import { proveedoresPrueba } from '../testing/proveedores';
import { GruposService } from './grupos';

describe('GruposService', () => {

    let servicio: GruposService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: proveedoresPrueba() });
        servicio = TestBed.inject(GruposService);
        http = TestBed.inject(HttpTestingController);
    });

    it('crea un grupo con POST', () => {
        servicio.crearGrupo(3, 'II-2026', 2).subscribe();
        const req = http.expectOne(r => r.url === `${API_URL}/grupos` && r.method === 'POST');
        expect(req.request.body).toEqual({ numero: 3, ciclo: 'II-2026', idDocente: 2 });
    });

    it('asigna y retira estudiantes', () => {
        servicio.asignarEstudiante(1, 9).subscribe();
        const asignar = http.expectOne(`${API_URL}/grupos/1/estudiantes`);
        expect(asignar.request.method).toBe('POST');
        expect(asignar.request.body).toEqual({ idIncorporacion: 9 });

        servicio.retirarEstudiante(1, 9).subscribe();
        expect(http.expectOne(`${API_URL}/grupos/1/estudiantes/9`).request.method).toBe('DELETE');
    });

});
