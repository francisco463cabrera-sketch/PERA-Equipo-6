import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { GrupoDocente } from './grupo';

describe('GrupoDocente', () => {

    let fixture: ComponentFixture<GrupoDocente>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [GrupoDocente],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(GrupoDocente);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
