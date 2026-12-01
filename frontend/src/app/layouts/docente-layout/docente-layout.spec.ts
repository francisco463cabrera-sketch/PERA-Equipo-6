import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../testing/proveedores';
import { DocenteLayout } from './docente-layout';

describe('DocenteLayout', () => {

    let fixture: ComponentFixture<DocenteLayout>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [DocenteLayout],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(DocenteLayout);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
