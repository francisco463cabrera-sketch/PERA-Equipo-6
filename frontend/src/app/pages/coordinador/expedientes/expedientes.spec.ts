import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { Expedientes } from './expedientes';

describe('Expedientes', () => {

    let fixture: ComponentFixture<Expedientes>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Expedientes],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Expedientes);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
