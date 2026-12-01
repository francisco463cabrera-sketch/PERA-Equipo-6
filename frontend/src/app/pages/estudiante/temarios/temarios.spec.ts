import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { TemariosEstudiante } from './temarios';

describe('TemariosEstudiante', () => {

    let fixture: ComponentFixture<TemariosEstudiante>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [TemariosEstudiante],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(TemariosEstudiante);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
