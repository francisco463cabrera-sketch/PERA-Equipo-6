import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { InicioDocente } from './inicio';

describe('InicioDocente', () => {

    let fixture: ComponentFixture<InicioDocente>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [InicioDocente],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(InicioDocente);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
