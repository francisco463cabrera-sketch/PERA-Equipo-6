import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { API_URL } from '../../config/api.config';
import { usuarioSesion } from '../../services/sesion';
import { proveedoresPrueba } from '../../testing/proveedores';
import { Login } from './login';

describe('Login', () => {

    let fixture: ComponentFixture<Login>;
    let login: Login;
    let http: HttpTestingController;
    let navegar: ReturnType<typeof vi.spyOn>;

    const respuesta = { id: 4, idReferencia: 1, nombre: 'Ana', correo: 'a@ues.edu.sv', rol: 'ESTUDIANTE', expira: '2099-01-01T00:00:00Z' };

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Login],
            providers: proveedoresPrueba()
        }).compileComponents();

        fixture = TestBed.createComponent(Login);
        login = fixture.componentInstance;
        http = TestBed.inject(HttpTestingController);
        navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        await fixture.whenStable();
    });

    afterEach(() => {
        http.verify();
        sessionStorage.clear();
    });

    it('pide completar los campos', () => {
        login.iniciarSesion();
        expect(login.mensaje).toBe('Completa todos los campos.');
        http.expectNone(`${API_URL}/auth/login`);
    });

    it('inicia sesión, guarda el perfil (sin token) y entra al panel del rol', () => {
        login.correo = ' A@UES.EDU.SV ';
        login.contrasena = 'Secreta123';
        login.rol = 'ESTUDIANTE';
        login.iniciarSesion();

        const req = http.expectOne(`${API_URL}/auth/login`);
        expect(req.request.body).toEqual({ correo: 'a@ues.edu.sv', contrasena: 'Secreta123' });
        expect(req.request.withCredentials).toBe(true);
        req.flush(respuesta);

        expect(usuarioSesion()?.idReferencia).toBe(1);
        expect(sessionStorage.getItem('usuario')).not.toContain('token');
        expect(navegar).toHaveBeenCalledWith(['/estudiante/inicio']);
    });

    it('rechaza si el rol elegido no coincide con la cuenta', () => {
        login.correo = 'a@ues.edu.sv';
        login.contrasena = 'Secreta123';
        login.rol = 'DOCENTE';
        login.iniciarSesion();
        http.expectOne(`${API_URL}/auth/login`).flush(respuesta);

        expect(login.mensaje).toContain('tipo de usuario');
        expect(navegar).not.toHaveBeenCalled();
    });

    it('muestra el error de credenciales', () => {
        login.correo = 'a@ues.edu.sv';
        login.contrasena = 'mala';
        login.iniciarSesion();
        http.expectOne(`${API_URL}/auth/login`).flush({}, { status: 401, statusText: 'No autorizado' });
        expect(login.mensaje).toBe('Correo o contraseña incorrectos.');
    });

});
