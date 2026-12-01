import { Component, OnInit, ChangeDetectorRef, inject, DestroyRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { API_URL } from '../../../config/api.config';

interface Indicador { titulo: string; cantidad: number; icono: string; }
interface RangoCum { rango: string; uv: number; cantidad: number; }
interface Actividad { id: string; titulo: string; descripcion: string; fecha: string; icono: string; }
interface DatosDashboard { indicadores: Indicador[]; rangosCum: RangoCum[]; actividades: Actividad[]; }

@Component({
    selector: 'app-inicio',
    imports: [RouterLink],
    templateUrl: './inicio.html',
    styleUrl: './inicio.css'
})
export class Inicio implements OnInit {
    private http = inject(HttpClient);
    private cd = inject(ChangeDetectorRef);
    private destroyRef = inject(DestroyRef);

    indicadores: Indicador[] = [];
    rangosCum: RangoCum[] = [];
    actividades: Actividad[] = [];
    cargando = false;
    datosDisponibles = false;
    error = '';

    accesos = [

        {
            titulo: 'Consultar expedientes',
            icono: 'bi-folder2-open',
            ruta: '/coordinador/expedientes'
        },

        {
            titulo: 'Consultar candidatos',
            icono: 'bi-people',
            ruta: '/coordinador/candidatos'
        },

        {
            titulo: 'Gestionar incorporaciones',
            icono: 'bi-person-check',
            ruta: '/coordinador/incorporaciones'
        },

        {
            titulo: 'Gestionar grupos',
            icono: 'bi-diagram-3',
            ruta: '/coordinador/grupos'
        },

        {
            titulo: 'Publicar aviso',
            icono: 'bi-megaphone',
            ruta: '/coordinador/avisos'
        },

        {
            titulo: 'Consultar reportes',
            icono: 'bi-bar-chart',
            ruta: '/coordinador/reportes'
        }

    ];

    ngOnInit(): void {
        this.cargarDashboard();
    }

    cargarDashboard(): void {
        if (this.cargando) return;
        this.cargando = true;
        this.error = '';
        this.http.get<DatosDashboard>(`${API_URL}/dashboard`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: datos => {
                    this.indicadores = datos.indicadores;
                    this.rangosCum = datos.rangosCum;
                    this.actividades = datos.actividades;
                    this.datosDisponibles = true;
                    this.cargando = false;
                    this.cd.markForCheck();
                },
                error: () => {
                    this.error = this.datosDisponibles
                        ? 'No se pudieron actualizar los datos. Se muestra la ultima consulta exitosa.'
                        : 'No se pudo consultar el dashboard. Verifica que la API este ejecutandose.';
                    this.cargando = false;
                    this.cd.markForCheck();
                }
            });
    }

    calcularPorcentaje(cantidad: number): number {
        const total = this.rangosCum.reduce((suma, rango) => suma + rango.cantidad, 0);
        return total > 0 ? cantidad / total * 100 : 0;
    }
}
