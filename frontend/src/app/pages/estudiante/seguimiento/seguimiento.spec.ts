import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { SeguimientoEstudiante } from './seguimiento';

describe('SeguimientoEstudiante', () => {

    let fixture: ComponentFixture<SeguimientoEstudiante>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [SeguimientoEstudiante],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(SeguimientoEstudiante);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
