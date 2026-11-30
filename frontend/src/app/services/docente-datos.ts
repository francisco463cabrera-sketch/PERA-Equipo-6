
import { Injectable, computed, signal } from '@angular/core';

import {
    BitacoraEstudiante,
    ClaseGrupo,
    ConsultaDocente,
    DisponibilidadDocente,
    EstudianteGrupo,
    PerfilDocente,
    RegistroAsistencia,
    ResumenAsistencia
} from '../models/docente.models';

import { Computo, Temario } from '../models/estudiante.models';

// Servicio provisional del docente tutor. //API
//
// Mientras no exista la API, entrega datos de ejemplo. Cuando el backend
// esté listo, solo hay que reemplazar el cuerpo de cada método (y la carga
// inicial de cada signal) por una llamada HttpClient: los componentes
// no cambian. Cada punto de reemplazo está marcado con //API.
//
// Los datos de María Fernanda López coinciden con los del servicio del
// estudiante, para que ambos paneles muestren la misma información.

@Injectable({ providedIn: 'root' })
export class DocenteDatos {

    // Perfil de la sesión actual //API: GET del perfil del docente autenticado

    readonly perfil = signal<PerfilDocente>({
        nombre: 'Ing. Carlos Martínez',
        correo: 'carlos.martinez@ues.edu.sv',
        telefono: '7000-1111',
        numeroGrupo: 2,
        ciclo: 'II-2026'
    });

    // Estudiantes del grupo //API: GET de los estudiantes del grupo del docente

    readonly estudiantes = signal<EstudianteGrupo[]>([
        { id: 1, nombre: 'María Fernanda López', carnet: 'LP20001', correo: 'lp20001@ues.edu.sv', telefono: '7000-0000', cum: 6.45, uv: 12 },
        { id: 2, nombre: 'Carlos Andrés Rivas', carnet: 'RV20015', correo: 'rv20015@ues.edu.sv', telefono: '7111-2233', cum: 6.10, uv: 16 },
        { id: 3, nombre: 'Ana Lucía Hernández', carnet: 'HR20023', correo: 'hr20023@ues.edu.sv', telefono: null, cum: 6.80, uv: 8 },
        { id: 4, nombre: 'José Miguel Ramos', carnet: 'RM20008', correo: 'rm20008@ues.edu.sv', telefono: '7222-3344', cum: 6.25, uv: 16 },
        { id: 5, nombre: 'Daniela Sofía Cruz', carnet: 'CC20031', correo: 'cc20031@ues.edu.sv', telefono: '7333-4455', cum: 6.55, uv: 12 }
    ]);

    // Cómputos del ciclo //API: GET de los cómputos del ciclo vigente

    readonly computos: Computo[] = [
        { id: 1, numero: 1, fechaInicio: this.fecha(-45), fechaFin: this.fecha(-8) },
        { id: 2, numero: 2, fechaInicio: this.fecha(-7), fechaFin: this.fecha(30) }
    ];

    // Clases del grupo //API: GET de las clases del grupo

    readonly clases = signal<ClaseGrupo[]>([
        { id: 1, idComputo: 1, fecha: this.fecha(-42), horaInicio: '08:00', horaFin: '10:00' },
        { id: 2, idComputo: 1, fecha: this.fecha(-35), horaInicio: '08:00', horaFin: '10:00' },
        { id: 3, idComputo: 1, fecha: this.fecha(-28), horaInicio: '08:00', horaFin: '10:00' },
        { id: 4, idComputo: 1, fecha: this.fecha(-21), horaInicio: '08:00', horaFin: '10:00' },
        { id: 5, idComputo: 2, fecha: this.fecha(-5), horaInicio: '08:00', horaFin: '10:00' }
    ]);

    // Asistencias //API: GET de las asistencias de las clases del grupo
    // Los números indican los estudiantes que faltaron a la clase.

    readonly asistencias = signal<RegistroAsistencia[]>([
        ...this.asistenciaDeEjemplo(1, []),
        ...this.asistenciaDeEjemplo(2, [3]),
        ...this.asistenciaDeEjemplo(3, [1, 4]),
        ...this.asistenciaDeEjemplo(4, [5]),
        ...this.asistenciaDeEjemplo(5, [2])
    ]);

    // Bitácoras por estudiante y cómputo //API: GET de las bitácoras del grupo

    readonly bitacoras = signal<BitacoraEstudiante[]>([
        {
            idComputo: 1,
            idEstudiante: 1,
            temas: 'Límites, derivadas y aplicaciones.',
            avances: 'Resuelve derivadas con soltura; necesita práctica en optimización.',
            observaciones: 'Se recomienda reforzar problemas de aplicación.',
            calificacion: 7.5
        },
        {
            idComputo: 1,
            idEstudiante: 2,
            temas: 'Límites, derivadas y aplicaciones.',
            avances: 'Buen dominio de límites; dudas con la regla de la cadena.',
            observaciones: null,
            calificacion: 8
        }
    ]);

    // Horarios publicados para consultas //API: GET de las disponibilidades del docente

    readonly disponibilidades = signal<DisponibilidadDocente[]>([
        { id: 90, fecha: this.fecha(-10), horaInicio: '10:00', horaFin: '11:00', reservada: true },
        { id: 1, fecha: this.fecha(2), horaInicio: '14:00', horaFin: '15:00', reservada: false },
        { id: 2, fecha: this.fecha(2), horaInicio: '15:00', horaFin: '16:00', reservada: true },
        { id: 3, fecha: this.fecha(4), horaInicio: '09:00', horaFin: '10:00', reservada: false },
        { id: 4, fecha: this.fecha(5), horaInicio: '16:00', horaFin: '17:00', reservada: false }
    ]);

    // Consultas agendadas por los estudiantes //API: GET de las consultas del docente

    readonly consultas = signal<ConsultaDocente[]>([
        {
            id: 1,
            idDisponibilidad: 90,
            idEstudiante: 1,
            nombreEstudiante: 'María Fernanda López',
            motivo: 'Dudas sobre integrales por partes.',
            estado: 'REALIZADA',
            fecha: this.fecha(-10),
            horaInicio: '10:00',
            horaFin: '11:00'
        },
        {
            id: 2,
            idDisponibilidad: 2,
            idEstudiante: 2,
            nombreEstudiante: 'Carlos Andrés Rivas',
            motivo: 'Necesito repasar la regla de la cadena.',
            estado: 'AGENDADA',
            fecha: this.fecha(2),
            horaInicio: '15:00',
            horaFin: '16:00'
        }
    ]);

    // Temarios publicados por la coordinación //API: GET de los temarios del ciclo

    readonly temarios = signal<Temario[]>([
        { id: 1, titulo: 'Temario general del PERA, ciclo II-2026', fechaPublicacion: this.fecha(-25) },
        { id: 2, titulo: 'Guía de ejercicios, primer cómputo', fechaPublicacion: this.fecha(-40) }
    ]);

    // Valores derivados

    readonly consultasAgendadas = computed(
        () => this.consultas().filter(c => c.estado === 'AGENDADA').length
    );

    // Horarios libres de hoy en adelante

    readonly horariosLibres = computed(
        () => this.disponibilidades().filter(d => !d.reservada && d.fecha >= this.hoy()).length
    );

    // ---------- Asistencia ----------

    // ¿La clase ya tiene la asistencia registrada?

    claseRegistrada(idClase: number): boolean {
        return this.asistencias().some(a => a.idClase === idClase);
    }

    // Asistencia guardada de una clase: id del estudiante -> asistió

    asistenciaDeClase(idClase: number): Record<number, boolean> {

        const resultado: Record<number, boolean> = {};

        for (const a of this.asistencias()) {
            if (a.idClase === idClase) {
                resultado[a.idEstudiante] = a.asistio;
            }
        }

        return resultado;

    }

    // Conteo de asistencia de un estudiante (de un cómputo o de todos)

    resumenAsistencia(idEstudiante: number, idComputo?: number): ResumenAsistencia {

        const idsClases = this.clases()
            .filter(c => idComputo === undefined || c.idComputo === idComputo)
            .map(c => c.id);

        const registros = this.asistencias()
            .filter(a => a.idEstudiante === idEstudiante && idsClases.includes(a.idClase));

        const asistidas = registros.filter(r => r.asistio).length;

        return {
            asistidas,
            total: registros.length,
            porcentaje: registros.length === 0
                ? null
                : Math.round((asistidas / registros.length) * 100)
        };

    }

    // Porcentaje de asistencia de todo el grupo en un cómputo

    asistenciaGrupo(idComputo: number): number | null {

        const idsClases = this.clases()
            .filter(c => c.idComputo === idComputo)
            .map(c => c.id);

        const registros = this.asistencias().filter(a => idsClases.includes(a.idClase));

        if (registros.length === 0) {
            return null;
        }

        return Math.round(
            (registros.filter(r => r.asistio).length / registros.length) * 100
        );

    }

    // Registrar una clase nueva dentro de un cómputo.
    // Devuelve null si se cruza con otra clase del mismo día.

    crearClase(idComputo: number, fecha: string, horaInicio: string, horaFin: string): ClaseGrupo | null {

        //API: POST de la clase; la API responde el conflicto de horario

        const hayCruce = this.clases().some(c =>
            c.fecha === fecha && this.seCruzan(c.horaInicio, c.horaFin, horaInicio, horaFin)
        );

        if (hayCruce) {
            return null;
        }

        const clase: ClaseGrupo = { id: Date.now(), idComputo, fecha, horaInicio, horaFin };

        this.clases.update(lista => [...lista, clase]);

        return clase;

    }

    // Guardar la asistencia de una clase (reemplaza la anterior)

    guardarAsistencia(idClase: number, presentes: Record<number, boolean>): void {

        //API: PUT de la asistencia de la clase con una fila por estudiante

        const nuevos: RegistroAsistencia[] = this.estudiantes().map(e => ({
            idClase,
            idEstudiante: e.id,
            asistio: presentes[e.id] ?? false
        }));

        this.asistencias.update(lista => [
            ...lista.filter(a => a.idClase !== idClase),
            ...nuevos
        ]);

    }

    // ---------- Bitácora ----------

    bitacoraDe(idComputo: number, idEstudiante: number): BitacoraEstudiante | null {

        return this.bitacoras().find(
            b => b.idComputo === idComputo && b.idEstudiante === idEstudiante
        ) ?? null;

    }

    // Crear o actualizar la bitácora de un estudiante en un cómputo

    guardarBitacora(bitacora: BitacoraEstudiante): void {

        //API: PUT de la bitácora (crea o actualiza según exista)

        this.bitacoras.update(lista => [
            ...lista.filter(
                b => !(b.idComputo === bitacora.idComputo && b.idEstudiante === bitacora.idEstudiante)
            ),
            bitacora
        ]);

    }

    // ---------- Consultas ----------

    // Publicar un horario de consulta.
    // Devuelve false si se cruza con otro horario del mismo día.

    agregarDisponibilidad(fecha: string, horaInicio: string, horaFin: string): boolean {

        //API: POST de la disponibilidad; la API responde el conflicto de horario

        const hayCruce = this.disponibilidades().some(d =>
            d.fecha === fecha && this.seCruzan(d.horaInicio, d.horaFin, horaInicio, horaFin)
        );

        if (hayCruce) {
            return false;
        }

        this.disponibilidades.update(lista => [
            ...lista,
            { id: Date.now(), fecha, horaInicio, horaFin, reservada: false }
        ]);

        return true;

    }

    // Modificar un horario libre (RF-18).
    // Devuelve false si ya está reservado o si el nuevo intervalo se cruza con otro horario.

    modificarDisponibilidad(id: number, fecha: string, horaInicio: string, horaFin: string): boolean {

        //API: PUT de la disponibilidad; la API responde el conflicto de horario

        const horario = this.disponibilidades().find(d => d.id === id);

        if (!horario || horario.reservada) {
            return false;
        }

        // El cruce se revisa contra los demás horarios, no contra sí mismo

        const hayCruce = this.disponibilidades().some(d =>
            d.id !== id && d.fecha === fecha && this.seCruzan(d.horaInicio, d.horaFin, horaInicio, horaFin)
        );

        if (hayCruce) {
            return false;
        }

        this.disponibilidades.update(lista =>
            lista.map(d => (d.id === id ? { ...d, fecha, horaInicio, horaFin } : d))
        );

        return true;

    }

    // Retirar un horario. Solo si nadie lo reservó.

    eliminarDisponibilidad(id: number): boolean {

        //API: DELETE de la disponibilidad

        const horario = this.disponibilidades().find(d => d.id === id);

        if (!horario || horario.reservada) {
            return false;
        }

        this.disponibilidades.update(lista => lista.filter(d => d.id !== id));

        return true;

    }

    // Marcar como realizada una consulta agendada

    marcarConsultaRealizada(id: number): void {

        //API: PATCH del estado de la consulta a REALIZADA

        this.consultas.update(lista =>
            lista.map(c => (c.id === id && c.estado === 'AGENDADA' ? { ...c, estado: 'REALIZADA' } : c))
        );

    }

    // Cancelar una consulta. Solo AGENDADA (RI-12); libera el horario.

    cancelarConsulta(id: number): void {

        //API: PATCH del estado a CANCELADA; la API libera el horario y notifica al estudiante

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

    // ---------- Utilidades ----------

    // Fecha de hoy en formato AAAA-MM-DD

    hoy(): string {
        return this.fecha(0);
    }

    // ¿Dos rangos de hora (HH:mm) se cruzan?

    private seCruzan(inicioA: string, finA: string, inicioB: string, finB: string): boolean {
        return inicioA < finB && inicioB < finA;
    }

    // Datos de ejemplo: todos asistieron, excepto los indicados

    private asistenciaDeEjemplo(idClase: number, ausentes: number[]): RegistroAsistencia[] {

        return [1, 2, 3, 4, 5].map(idEstudiante => ({
            idClase,
            idEstudiante,
            asistio: !ausentes.includes(idEstudiante)
        }));

    }

    // Fecha local AAAA-MM-DD relativa a hoy

    private fecha(dias: number): string {

        const f = new Date();

        f.setDate(f.getDate() + dias);

        const mes = String(f.getMonth() + 1).padStart(2, '0');
        const dia = String(f.getDate()).padStart(2, '0');

        return `${f.getFullYear()}-${mes}-${dia}`;

    }

}
