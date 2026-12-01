import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../../testing/proveedores';
import { Grupos } from './grupos';

describe('Grupos', () => {

    let fixture: ComponentFixture<Grupos>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Grupos],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Grupos);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
