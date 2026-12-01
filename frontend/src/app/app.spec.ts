import { ComponentFixture, TestBed } from '@angular/core/testing';

import { proveedoresPrueba } from './testing/proveedores';
import { App } from './app';

describe('App', () => {

    let fixture: ComponentFixture<App>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [App],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(App);
        await fixture.whenStable();
    });

    afterEach(() => sessionStorage.clear());

    it('se crea', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });

});
