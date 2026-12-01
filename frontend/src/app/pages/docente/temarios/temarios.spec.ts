import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { TemariosDocente } from './temarios';

describe('TemariosDocente', () => {

    let fixture: ComponentFixture<TemariosDocente>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [TemariosDocente],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(TemariosDocente);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
