import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { Reportes } from './reportes';

describe('Reportes', () => {

    let fixture: ComponentFixture<Reportes>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Reportes],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Reportes);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
