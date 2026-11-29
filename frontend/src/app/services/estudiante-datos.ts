
import { Injectable, computed, signal } from '@angular/core';

import {
    Aviso,
    Bitacora,
    ClaseAsistencia,
    Computo,
    Consulta,
    DatosRegistro,
    Disponibilidad,
    Incorporacion,
    PerfilEstudiante,
    Temario,
    Tutor
} from '../models/estudiante.models';

// Servicio provisional del estudiante. //API
//
// Mientras no exista la API, entrega datos de ejemplo. Cuando el backend
// esté listo, solo hay que reemplazar el cuerpo de cada método por una
// llamada HttpClient: los componentes no cambian.
//
// Para probar los flujos alternos del documento (CU-E08 3a y 3b), cambia
// "incorporacion" o "tutor" por el estado correspondiente.

@Injectable({ providedIn: 'root' })
export class EstudianteDatos {

    // Perfil de la sesión actual

    readonly perfil = signal<PerfilEstudiante>({
        nombre: 'María Fernanda López',
        carnet: 'LP20001',
        correo: 'lp20001@ues.edu.sv',
        telefono: '7000-0000',
        cum: 6.45
    });

    readonly incorporacion = signal<Incorporacion>({
        ciclo: 'II-2026',
        estado: 'INCORPORADO',
        fechaConfirmacion: this.fecha(-20)
    });

    // null = asignación pendiente
    readonly tutor = signal<Tutor | null>({
        nombre: 'Ing. Carlos Martínez',
        correo: 'carlos.martinez@ues.edu.sv',
        numeroGrupo: 2
    });

    readonly avisos = signal<Aviso[]>([
        {
            id: 1,
            titulo: 'Incorporación confirmada al PERA',
            contenido: 'La coordinación confirmó tu incorporación al PERA en el ciclo II-2026. ' +
                'Revisa tu tutor asignado y los horarios de consulta disponibles.',
            tipo: 'INCORPORACION',
            fechaEmision: this.fecha(-20),
            remitente: 'Coordinación de carrera',
            leido: false
        },
        {
            id: 2,
            titulo: 'Inicio del segundo cómputo',
            contenido: 'El segundo cómputo inicia la próxima semana. Se recomienda repasar ' +
                'los temas del primer cómputo.',
            tipo: 'DIRIGIDO',
            fechaEmision: this.fecha(-6),
            remitente: 'Coordinación de carrera',
            leido: false
        },
        {
            id: 3,
            titulo: 'Horario de atención de coordinación',
            contenido: 'La coordinación atenderá de lunes a viernes en horario de oficina.',
            tipo: 'GENERAL',
            fechaEmision: this.fecha(-30),
            remitente: 'Coordinación de carrera',
            leido: true
        }
    ]);

    readonly disponibilidades = signal<Disponibilidad[]>([
        { id: 1, fecha: this.fecha(2), horaInicio: '14:00', horaFin: '15:00', reservada: false },
        { id: 2, fecha: this.fecha(2), horaInicio: '15:00', horaFin: '16:00', reservada: true },
        { id: 3, fecha: this.fecha(4), horaInicio: '09:00', horaFin: '10:00', reservada: false },
        { id: 4, fecha: this.fecha(5), horaInicio: '16:00', horaFin: '17:00', reservada: false }
    ]);

    readonly consultas = signal<Consulta[]>([
        {
            id: 1,
            idDisponibilidad: 90,
            motivo: 'Dudas sobre integrales por partes.',
            estado: 'REALIZADA',
            fechaReserva: this.fecha(-12),
            fecha: this.fecha(-10),
            horaInicio: '10:00',
            horaFin: '11:00'
        }
    ]);

    readonly computos: Computo[] = [
        { id: 1, numero: 1, fechaInicio: this.fecha(-45), fechaFin: this.fecha(-8) },
        { id: 2, numero: 2, fechaInicio: this.fecha(-7), fechaFin: this.fecha(30) }
    ];

    readonly clases: ClaseAsistencia[] = [
        { id: 1, idComputo: 1, fecha: this.fecha(-42), horaInicio: '08:00', horaFin: '10:00', asistio: true },
        { id: 2, idComputo: 1, fecha: this.fecha(-35), horaInicio: '08:00', horaFin: '10:00', asistio: true },
        { id: 3, idComputo: 1, fecha: this.fecha(-28), horaInicio: '08:00', horaFin: '10:00', asistio: false },
        { id: 4, idComputo: 1, fecha: this.fecha(-21), horaInicio: '08:00', horaFin: '10:00', asistio: true },
        { id: 5, idComputo: 2, fecha: this.fecha(-5), horaInicio: '08:00', horaFin: '10:00', asistio: true }
    ];

    readonly bitacoras: Bitacora[] = [
        {
            idComputo: 1,
            temas: 'Límites, derivadas y aplicaciones.',
            avances: 'Resuelve derivadas con soltura; necesita práctica en optimización.',
            observaciones: 'Se recomienda reforzar problemas de aplicación.',
            calificacion: 7.5
        }
    ];

    readonly temarios = signal<Temario[]>([
        { id: 1, titulo: 'Temario general del PERA, ciclo II-2026', fechaPublicacion: this.fecha(-25) },
        { id: 2, titulo: 'Guía de ejercicios, primer cómputo', fechaPublicacion: this.fecha(-40) }
    ]);

    // Valores derivados

    readonly uv = computed(() => this.calcularUv(this.perfil().cum));

    readonly avisosSinLeer = computed(
        () => this.avisos().filter(a => !a.leido).length
    );

    readonly estaIncorporado = computed(
        () => this.incorporacion().estado === 'INCORPORADO'
    );

    // Regla RI-03: UV derivadas del CUM

    calcularUv(cum: number | null): number | null {

        if (cum === null || cum >= 7 || cum < 6) {
            return null;
        }

        if (cum <= 6.33) return 16;
        if (cum <= 6.66) return 12;

        return 8;

    }

    // CU-E01 / CU-E02: registro (provisional) //API

    private correosRegistrados = ['demo@ues.edu.sv', 'lp20001@ues.edu.sv'];

    correoYaRegistrado(correo: string): boolean {
        return this.correosRegistrados.includes(correo.trim().toLowerCase());
    }

    registrar(datos: DatosRegistro): void {
        this.correosRegistrados.push(datos.correo.trim().toLowerCase());
    }

    // CU-E08: marcar aviso como leído

    marcarLeido(id: number): void {
        this.avisos.update(lista =>
            lista.map(a => (a.id === id ? { ...a, leido: true } : a))
        );
    }

    // CU-E04: agendar consulta

    // Devuelve false si el horario ya no está disponible (flujo 5a).
    agendarConsulta(idDisponibilidad: number, motivo: string): boolean {

        const horario = this.disponibilidades().find(d => d.id === idDisponibilidad);

        if (!horario || horario.reservada) {
            return false;
        }

        this.disponibilidades.update(lista =>
            lista.map(d => (d.id === idDisponibilidad ? { ...d, reservada: true } : d))
        );

        this.consultas.update(lista => [
            {
                id: Date.now(),
                idDisponibilidad,
                motivo: motivo.trim(),
                estado: 'AGENDADA',
                fechaReserva: this.fecha(0),
                fecha: horario.fecha,
                horaInicio: horario.horaInicio,
                horaFin: horario.horaFin
            },
            ...lista
        ]);

        return true;

    }

    // CU-E06: cancelar. Solo AGENDADA (RI-12); libera el horario.

    cancelarConsulta(id: number): void {

        const consulta = this.consultas().find(c => c.id === id);

        if (!consulta || consulta.estado !== 'AGENDADA') {
            return;
        }

        this.consultas.update(lista =>
            lista.map(c => (c.id === id ? { ...c, estado: 'CANCELADA' } : c))
        );

        this.disponibilidades.update(lista =>
            lista.map(d => (d.id === consulta.idDisponibilidad ? { ...d, reservada: false } : d))
        );

    }

    // Utilidad: fecha local AAAA-MM-DD relativa a hoy

    private fecha(dias: number): string {

        const f = new Date();

        f.setDate(f.getDate() + dias);

        const mes = String(f.getMonth() + 1).padStart(2, '0');
        const dia = String(f.getDate()).padStart(2, '0');

        return `${f.getFullYear()}-${mes}-${dia}`;

    }

}
