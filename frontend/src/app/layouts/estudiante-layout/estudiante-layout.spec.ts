import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../testing/proveedores';
import { EstudianteLayout } from './estudiante-layout';

describe('EstudianteLayout', () => {

    let fixture: ComponentFixture<EstudianteLayout>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [EstudianteLayout],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(EstudianteLayout);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
