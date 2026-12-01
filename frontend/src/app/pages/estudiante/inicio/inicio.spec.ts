import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { InicioEstudiante } from './inicio';

describe('InicioEstudiante', () => {

    let fixture: ComponentFixture<InicioEstudiante>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [InicioEstudiante],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(InicioEstudiante);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
