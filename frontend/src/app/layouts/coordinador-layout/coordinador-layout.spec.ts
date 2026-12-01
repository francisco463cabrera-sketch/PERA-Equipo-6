import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../testing/proveedores';
import { CoordinadorLayout } from './coordinador-layout';

describe('CoordinadorLayout', () => {

    let fixture: ComponentFixture<CoordinadorLayout>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [CoordinadorLayout],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(CoordinadorLayout);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
