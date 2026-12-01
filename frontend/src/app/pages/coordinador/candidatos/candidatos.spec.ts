import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { Candidatos } from './candidatos';

describe('Candidatos', () => {

    let fixture: ComponentFixture<Candidatos>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Candidatos],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Candidatos);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
