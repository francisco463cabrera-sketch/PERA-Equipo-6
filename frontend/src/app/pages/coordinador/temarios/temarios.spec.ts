import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { Temarios } from './temarios';

describe('Temarios', () => {

    let fixture: ComponentFixture<Temarios>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Temarios],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Temarios);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
