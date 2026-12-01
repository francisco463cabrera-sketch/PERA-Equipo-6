
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { provideRouter } from '@angular/router';

import { credencialesInterceptor } from '../services/sesion';

// Proveedores comunes de las pruebas unitarias: HttpClient simulado
// (HttpTestingController) con el interceptor real y un router vacío.

export function proveedoresPrueba(): (Provider | EnvironmentProviders)[] {
    return [
        provideHttpClient(withInterceptors([credencialesInterceptor])),
        provideHttpClientTesting(),
        provideRouter([])
    ];
}

// Simula una sesión iniciada en sessionStorage

export function iniciarSesionPrueba(rol: 'COORDINADOR' | 'DOCENTE' | 'ESTUDIANTE', idReferencia: number, id = 10): void {
    sessionStorage.setItem('usuario', JSON.stringify({
        id,
        idReferencia,
        nombre: 'Usuario de prueba',
        correo: 'prueba@ues.edu.sv',
        rol,
        expira: new Date(Date.now() + 30 * 60 * 1000).toISOString()
    }));
}
