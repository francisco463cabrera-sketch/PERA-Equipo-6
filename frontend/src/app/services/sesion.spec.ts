import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';

import { API_URL } from '../config/api.config';
import { iniciarSesionPrueba, proveedoresPrueba } from '../testing/proveedores';
import { SesionService, cerrarSesion, mensajeError, rolGuard, usuarioSesion } from './sesion';

describe('sesion', () => {

    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: proveedoresPrueba() });
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        http.verify();
        sessionStorage.clear();
    });

    describe('usuarioSesion', () => {

        it('devuelve null sin sesión o con datos inválidos', () => {
            expect(usuarioSesion()).toBeNull();
            sessionStorage.setItem('usuario', '{no es json');
            expect(usuarioSesion()).toBeNull();
            sessionStorage.setItem('usuario', JSON.stringify({ rol: 'ESTUDIANTE' }));
            expect(usuarioSesion()).toBeNull();
        });

        it('lee la sesión guardada y cerrarSesion la borra', () => {
            iniciarSesionPrueba('ESTUDIANTE', 7);
            expect(usuarioSesion()?.idReferencia).toBe(7);
            cerrarSesion();
            expect(usuarioSesion()).toBeNull();
        });

    });

    describe('rolGuard', () => {

        const ejecutar = (rol: 'ESTUDIANTE' | 'DOCENTE') =>
            TestBed.runInInjectionContext(() => rolGuard(rol)({} as never, {} as never));

        it('permite el paso al rol correcto', () => {
            iniciarSesionPrueba('ESTUDIANTE', 1);
            expect(ejecutar('ESTUDIANTE')).toBe(true);
        });

        it('redirige al login con otro rol, sin sesión o con la sesión vencida', () => {
            const login = TestBed.inject(Router).createUrlTree(['/login']).toString();

            iniciarSesionPrueba('DOCENTE', 2);
            expect((ejecutar('ESTUDIANTE') as UrlTree).toString()).toBe(login);

            sessionStorage.clear();
            expect((ejecutar('ESTUDIANTE') as UrlTree).toString()).toBe(login);

            sessionStorage.setItem('usuario', JSON.stringify({
                id: 1, idReferencia: 1, nombre: '', correo: '', rol: 'ESTUDIANTE',
                expira: new Date(Date.now() - 1000).toISOString()
            }));
            expect((ejecutar('ESTUDIANTE') as UrlTree).toString()).toBe(login);
        });

    });

    describe('mensajeError', () => {

        it('usa el mensaje de la API, el de conexión o el de respaldo', () => {
            expect(mensajeError(new HttpErrorResponse({ status: 409, error: { mensaje: 'Ocupado' } }), 'x')).toBe('Ocupado');
            expect(mensajeError(new HttpErrorResponse({ status: 0 }), 'x')).toContain('No se pudo conectar');
            expect(mensajeError(new Error('otro'), 'Respaldo')).toBe('Respaldo');
        });

    });

    describe('credencialesInterceptor', () => {

        it('envía la cookie solo a la API', () => {
            const cliente = TestBed.inject(HttpClient);
            cliente.get(`${API_URL}/grupos`).subscribe();
            cliente.get('https://otro.sitio/datos').subscribe();
            expect(http.expectOne(`${API_URL}/grupos`).request.withCredentials).toBe(true);
            expect(http.expectOne('https://otro.sitio/datos').request.withCredentials).toBe(false);
        });

        it('ante un 401 cierra la sesión y vuelve al login', () => {
            iniciarSesionPrueba('ESTUDIANTE', 1);
            const router = TestBed.inject(Router);
            const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);

            TestBed.inject(HttpClient).get(`${API_URL}/estudiantes/1/perfil`).subscribe({ error: () => {} });
            http.expectOne(`${API_URL}/estudiantes/1/perfil`).flush(null, { status: 401, statusText: 'No autorizado' });

            expect(usuarioSesion()).toBeNull();
            expect(navegar).toHaveBeenCalledWith(['/login']);
        });

        it('un 401 del login no cierra nada (credenciales incorrectas)', () => {
            const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');
            TestBed.inject(HttpClient).post(`${API_URL}/auth/login`, {}).subscribe({ error: () => {} });
            http.expectOne(`${API_URL}/auth/login`).flush(null, { status: 401, statusText: 'No autorizado' });
            expect(navegar).not.toHaveBeenCalled();
        });

    });

    describe('SesionService', () => {

        it('no renueva si a la sesión le queda tiempo', () => {
            iniciarSesionPrueba('ESTUDIANTE', 1);
            TestBed.inject(SesionService).actividad();
            http.expectNone(`${API_URL}/auth/renovar`);
        });

        it('renueva la sesión cuando está por vencer y guarda la nueva hora', () => {
            sessionStorage.setItem('usuario', JSON.stringify({
                id: 1, idReferencia: 1, nombre: '', correo: '', rol: 'ESTUDIANTE',
                expira: new Date(Date.now() + 5 * 60 * 1000).toISOString()
            }));
            const servicio = TestBed.inject(SesionService);

            servicio.actividad();
            servicio.actividad(); // no duplica la petición mientras renueva

            const nueva = new Date(Date.now() + 30 * 60 * 1000).toISOString();
            http.expectOne(`${API_URL}/auth/renovar`).flush({ expira: nueva });
            expect(usuarioSesion()?.expira).toBe(nueva);
        });

        it('salir borra la sesión local y la cookie en la API', () => {
            iniciarSesionPrueba('DOCENTE', 2);
            TestBed.inject(SesionService).salir();
            expect(usuarioSesion()).toBeNull();
            expect(http.expectOne(`${API_URL}/auth/salir`).request.method).toBe('POST');
        });

    });

});
