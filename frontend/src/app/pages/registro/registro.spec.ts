import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { API_URL } from '../../config/api.config';
import { proveedoresPrueba } from '../../testing/proveedores';
import { Registro } from './registro';

describe('Registro', () => {

    let fixture: ComponentFixture<Registro>;
    let registro: Registro;
    let http: HttpTestingController;

    function llenarFormulario(): void {
        registro.nombre = 'Ana López';
        registro.carnet = 'AL12345';
        registro.correo = 'al12345@ues.edu.sv';
        registro.telefono = '';
        registro.contrasena = 'Secreta123';
        registro.confirmacion = 'Secreta123';
        registro.recordPdf = new File(['%PDF-'], 'record.pdf', { type: 'application/pdf' });
    }

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Registro],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Registro);
        registro = fixture.componentInstance;
        http = TestBed.inject(HttpTestingController);
        await fixture.whenStable();
    });

    afterEach(() => http.verify());

    it('valida los campos antes de enviar', () => {
        registro.carnet = '123';
        registro.correo = 'no-es-correo';
        registro.contrasena = 'corta';
        registro.confirmacion = 'otra';
        registro.registrar();

        expect(registro.errores['nombre']).toBeTruthy();
        expect(registro.errores['carnet']).toBeTruthy();
        expect(registro.errores['correo']).toBeTruthy();
        expect(registro.errores['contrasena']).toBeTruthy();
        expect(registro.errores['confirmacion']).toBeTruthy();
        expect(registro.errores['recordPdf']).toBeTruthy();
        http.expectNone(`${API_URL}/auth/registro`);
    });

    it('rechaza archivos que no son PDF', () => {
        const entrada = document.createElement('input');
        Object.defineProperty(entrada, 'files', { value: [new File(['x'], 'foto.png', { type: 'image/png' })] });
        registro.seleccionarArchivo({ target: entrada } as unknown as Event);
        expect(registro.recordPdf).toBeNull();
        expect(registro.errores['recordPdf']).toContain('PDF');
    });

    it('registra la cuenta', () => {
        llenarFormulario();
        registro.registrar();
        http.expectOne(`${API_URL}/auth/registro`).flush({}, { status: 201, statusText: 'Creado' });
        expect(registro.registrado).toBe(true);
        expect(registro.contrasena).toBe('');
    });

    it('indica si el carnet ya está registrado (409)', () => {
        llenarFormulario();
        registro.registrar();
        http.expectOne(`${API_URL}/auth/registro`).flush(
            { mensaje: 'Ese carnet ya está registrado.', campo: 'carnet' },
            { status: 409, statusText: 'Conflicto' });
        expect(registro.registrado).toBe(false);
        expect(registro.errores['carnet']).toContain('carnet');
        expect(registro.mensaje).toContain('Inicia sesión');
    });

    it('muestra los errores de validación del servidor', () => {
        llenarFormulario();
        registro.registrar();
        http.expectOne(`${API_URL}/auth/registro`).flush(
            { mensaje: 'Revisa los datos del formulario.', errores: { recordPdf: 'El archivo seleccionado no es un PDF.' } },
            { status: 400, statusText: 'Solicitud incorrecta' });
        expect(registro.errores['recordPdf']).toContain('no es un PDF');
        expect(registro.mensaje).toBe('Revisa los datos del formulario.');
    });

});
