import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { AvisosEstudiante } from './avisos';

describe('AvisosEstudiante', () => {

    let fixture: ComponentFixture<AvisosEstudiante>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [AvisosEstudiante],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(AvisosEstudiante);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
