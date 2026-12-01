import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../testing/proveedores';
import { Sidebar } from './sidebar';

describe('Sidebar', () => {

    let fixture: ComponentFixture<Sidebar>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Sidebar],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Sidebar);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
