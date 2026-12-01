import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { Avisos } from './avisos';

describe('Avisos', () => {

    let fixture: ComponentFixture<Avisos>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Avisos],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Avisos);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
