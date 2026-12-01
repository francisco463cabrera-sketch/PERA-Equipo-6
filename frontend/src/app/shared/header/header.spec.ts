import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from '../../testing/proveedores';
import { Header } from './header';

describe('Header', () => {

    let fixture: ComponentFixture<Header>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Header],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Header);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
