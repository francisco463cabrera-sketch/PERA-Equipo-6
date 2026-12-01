import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { Incorporaciones } from './incorporaciones';

describe('Incorporaciones', () => {

    let fixture: ComponentFixture<Incorporaciones>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Incorporaciones],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Incorporaciones);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
