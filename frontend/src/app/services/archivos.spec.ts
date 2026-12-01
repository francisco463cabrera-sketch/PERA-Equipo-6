import { of, throwError } from 'rxjs';

import { abrirArchivo, guardarArchivo } from './archivos';

describe('archivos', () => {

    let descargados: string[];

    beforeEach(() => {
        descargados = [];
        // jsdom no implementa URL.createObjectURL ni la navegación de enlaces
        URL.createObjectURL = vi.fn(() => 'blob:prueba');
        URL.revokeObjectURL = vi.fn();
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
            descargados.push(this.download);
        });
    });

    afterEach(() => vi.restoreAllMocks());

    it('guarda el archivo con un nombre seguro', () => {
        guardarArchivo(new Blob(['x']), 'Temario: ciclo II/2026?');
        expect(descargados).toEqual(['Temario ciclo II2026.pdf']);
    });

    it('abre el PDF en la pestaña nueva', () => {
        const ventana = { location: { href: '' }, close: vi.fn() };
        vi.spyOn(window, 'open').mockReturnValue(ventana as unknown as Window);

        abrirArchivo(of(new Blob(['%PDF-'])), 'doc');
        expect(ventana.location.href).toBe('blob:prueba');
        expect(descargados).toEqual([]);
    });

    it('si el navegador bloquea la pestaña, descarga el archivo sin salir de la aplicación', () => {
        vi.spyOn(window, 'open').mockReturnValue(null);
        const antes = window.location.href;

        abrirArchivo(of(new Blob(['%PDF-'])), 'record');
        expect(descargados).toEqual(['record.pdf']);
        expect(window.location.href).toBe(antes);
    });

    it('si la descarga falla, cierra la pestaña y avisa', () => {
        const ventana = { location: { href: '' }, close: vi.fn() };
        vi.spyOn(window, 'open').mockReturnValue(ventana as unknown as Window);
        const alerta = vi.spyOn(window, 'alert').mockImplementation(() => {});

        abrirArchivo(throwError(() => new Error('403')));
        expect(ventana.close).toHaveBeenCalled();
        expect(alerta).toHaveBeenCalled();
    });

});
