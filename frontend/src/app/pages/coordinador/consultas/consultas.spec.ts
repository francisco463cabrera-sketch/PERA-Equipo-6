import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { Consultas } from './consultas';

describe('Consultas', () => {

    let fixture: ComponentFixture<Consultas>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Consultas],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Consultas);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
