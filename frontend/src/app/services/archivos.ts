import { Observable } from 'rxjs';

// Guarda en el equipo un archivo recibido de la API

export function guardarArchivo(blob: Blob, titulo: string, extension = 'pdf'): void {

    const nombre = titulo.replace(/[\\/:*?"<>|]+/g, '').trim() || 'archivo';

    const url = URL.createObjectURL(blob);

    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `${nombre}.${extension}`;
    enlace.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

}

// Abre en una pestaña nueva un PDF que se descarga con el token de la sesión.
// La pestaña se abre antes de la descarga para que el navegador no la bloquee.

export function abrirArchivo(peticion: Observable<Blob>, titulo = 'documento'): void {

    const ventana = window.open('', '_blank');

    peticion.subscribe({
        next: blob => {
            const pdf = new Blob([blob], { type: 'application/pdf' });
            // Si el navegador bloqueó la pestaña, se descarga en lugar de salir de la aplicación
            if (!ventana) {
                guardarArchivo(pdf, titulo);
                return;
            }
            const url = URL.createObjectURL(pdf);
            ventana.location.href = url;
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        },
        error: () => {
            ventana?.close();
            alert('No se pudo abrir el archivo.');
        }
    });

}
