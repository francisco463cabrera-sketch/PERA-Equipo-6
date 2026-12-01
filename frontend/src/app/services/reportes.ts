import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../config/api.config';
import { IndicadoresReporte, RangoCum, ReporteGrupo, TipoReporte, DatosReporte } from '../models/reporte';

@Injectable({ providedIn: 'root' })
export class ReportesService {
    private readonly url = `${API_URL}/reportes`;
    constructor(private http: HttpClient) {}

    obtenerIndicadores(ciclo = 'todos') {
        return this.http.get<IndicadoresReporte>(`${this.url}/indicadores`, { params: { ciclo } });
    }
    obtenerRangosCum() {
        return this.http.get<RangoCum[]>(`${this.url}/rangos-cum`);
    }
    obtenerReporteGrupos(ciclo = 'todos') {
        return this.http.get<ReporteGrupo[]>(`${this.url}/grupos`, { params: { ciclo } });
    }
    generarReporte(tipo: TipoReporte, ciclo = 'todos') {
        return this.http.get<DatosReporte>(`${this.url}/generar`, { params: { tipo, ciclo } });
    }

    // Calcular porcentajes

    calcularPorcentaje(
        cantidad: number,
        total: number
    ): number {

        if (total === 0) {

            return 0;

        }

        return Math.round(
            cantidad / total * 100
        );

    }

    // Preparar una celda para CSV

    private prepararCelda(
        valor: string | number
    ): string {

        let texto = String(valor);

        // Evitar interpretacion como formula

        if (
            typeof valor === 'string'
            && /^[\s]*[=+\-@]/.test(texto)
        ) {

            texto = "'" + texto;

        }

        return '"' + texto.replace(/"/g, '""') + '"';

    }

    // Exportar reporte en formato CSV

    exportarCSV(reporte: DatosReporte): void {

        const filas = [

            reporte.encabezados,

            ...reporte.filas

        ];

        const contenido = filas.map(
            fila => fila.map(
                valor => this.prepararCelda(valor)
            ).join(';')
        ).join('\r\n');

        const archivo = new Blob(

            ['\uFEFF', contenido],

            {
                type: 'text/csv;charset=utf-8;'
            }

        );

        const url = URL.createObjectURL(archivo);

        const enlace = document.createElement('a');

        enlace.href = url;

        enlace.download =
            'reporte-pera-'
            + new Date().toISOString().slice(0, 10)
            + '.csv';

        document.body.appendChild(enlace);

        enlace.click();

        enlace.remove();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);

    }

}
