import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { Inicio } from './inicio';

describe('Inicio', () => {

    let fixture: ComponentFixture<Inicio>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Inicio],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Inicio);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
