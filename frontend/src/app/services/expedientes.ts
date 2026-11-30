
import { Injectable } from '@angular/core';

import { Estudiante } from '../models/expediente';

@Injectable({

    providedIn: 'root'

})

export class ExpedientesService {

    // Datos provisionales de los estudiantes

    private estudiantes: Estudiante[] = [

        {

            id: 1,
            carnet: 'PS14032',
            nombre: 'Luis Antonio Pérez Sánchez',
            carrera: 'Ingeniería de Sistemas Informáticos',
            estado: 'Plan de estudios completado',
            plan: 1998,
            modalidad: 'Presencial',
            cum: 6.67,
            promedio: 6.5,
            avance: 100,
            cursadas: 53,
            aprobadas: 48,
            reprobadas: 5,
            uv: 192,
            um: 1280.8,
            archivo: '2014-2020_Reprobado_PERA.pdf',

            materias: [

                {
                    ciclo: 'I-2014',
                    codigo: 'MTE115',
                    nombre: 'Métodos Experimentales',
                    matricula: 1,
                    uv: 4,
                    um: 30.4,
                    tipo: 'NM',
                    nota: 7.6,
                    estado: 'AP'
                },

                {
                    ciclo: 'I-2014',
                    codigo: 'MAT115',
                    nombre: 'Matemática I',
                    matricula: 1,
                    uv: 4,
                    um: 17.2,
                    tipo: 'NM',
                    nota: 4.3,
                    estado: 'RP'
                },

                {
                    ciclo: 'I-2014',
                    codigo: 'IAI115',
                    nombre: 'Introducción a la Informática',
                    matricula: 1,
                    uv: 4,
                    um: 28.0,
                    tipo: 'NM',
                    nota: 7.0,
                    estado: 'AP'
                },

                {
                    ciclo: 'I-2014',
                    codigo: 'PSI115',
                    nombre: 'Psicología Social',
                    matricula: 1,
                    uv: 4,
                    um: 24.0,
                    tipo: 'NM',
                    nota: 6.0,
                    estado: 'AP'
                },

                {
                    ciclo: 'II-2014',
                    codigo: 'PRN115',
                    nombre: 'Programación I',
                    matricula: 1,
                    uv: 4,
                    um: 20.8,
                    tipo: 'NM',
                    nota: 5.2,
                    estado: 'RP'
                },

                {
                    ciclo: 'I-2015',
                    codigo: 'MAT115',
                    nombre: 'Matemática I',
                    matricula: 2,
                    uv: 4,
                    um: 26.0,
                    tipo: 'NM',
                    nota: 6.5,
                    estado: 'AP'
                },

                {
                    ciclo: 'II-2015',
                    codigo: 'PRN115',
                    nombre: 'Programación I',
                    matricula: 2,
                    uv: 4,
                    um: 24.0,
                    tipo: 'NM',
                    nota: 6.0,
                    estado: 'AP'
                }

            ]

        },

        {

            id: 2,
            carnet: 'GH14025',
            nombre: 'María Fernanda García Hernández',
            carrera: 'Ingeniería de Sistemas Informáticos',
            estado: 'Egresado',
            plan: 1998,
            modalidad: 'Presencial',
            cum: 7.85,
            promedio: 7.7,
            avance: 100,
            cursadas: 50,
            aprobadas: 48,
            reprobadas: 2,
            uv: 192,
            um: 1507.2,
            archivo: '2014-2019_Aprobado.pdf',

            materias: [

                {
                    ciclo: 'I-2014',
                    codigo: 'MTE115',
                    nombre: 'Métodos Experimentales',
                    matricula: 1,
                    uv: 4,
                    um: 28.0,
                    tipo: 'NM',
                    nota: 7.0,
                    estado: 'AP'
                },

                {
                    ciclo: 'I-2014',
                    codigo: 'MAT115',
                    nombre: 'Matemática I',
                    matricula: 1,
                    uv: 4,
                    um: 29.2,
                    tipo: 'NM',
                    nota: 7.3,
                    estado: 'AP'
                },

                {
                    ciclo: 'I-2014',
                    codigo: 'IAI115',
                    nombre: 'Introducción a la Informática',
                    matricula: 1,
                    uv: 4,
                    um: 26.8,
                    tipo: 'NM',
                    nota: 6.7,
                    estado: 'AP'
                },

                {
                    ciclo: 'II-2014',
                    codigo: 'MAT215',
                    nombre: 'Matemática II',
                    matricula: 1,
                    uv: 4,
                    um: 18.4,
                    tipo: 'NM',
                    nota: 4.6,
                    estado: 'RP'
                },

                {
                    ciclo: 'II-2015',
                    codigo: 'MAT215',
                    nombre: 'Matemática II',
                    matricula: 2,
                    uv: 4,
                    um: 28.4,
                    tipo: 'NM',
                    nota: 7.1,
                    estado: 'AP'
                },

                {
                    ciclo: 'II-2015',
                    codigo: 'ESD115',
                    nombre: 'Estructuras de Datos',
                    matricula: 1,
                    uv: 4,
                    um: 18.8,
                    tipo: 'NM',
                    nota: 4.7,
                    estado: 'RP'
                }

            ]

        }

    ];

    // Obtener todos los estudiantes

    obtenerEstudiantes(): Estudiante[] {

        return this.estudiantes;

    }

    // Obtener un estudiante por su ID

    obtenerEstudiante(id: number): Estudiante | undefined {

        return this.estudiantes.find(
            estudiante => estudiante.id === id
        );

    }

    // Regla RI-03
    // Calcular las UV requeridas para PERA

    calcularUV(cum: number | null): number | null {

        if (cum === null || !Number.isFinite(cum)) {

            return null;

        }

        if (cum >= 6.00 && cum <= 6.33) {

            return 16;

        } else if (cum >= 6.34 && cum <= 6.66) {

            return 12;

        } else if (cum >= 6.67 && cum <= 6.99) {

            return 8;

        }

        return null;

    }

    // Verificar si es candidato preliminar

    esCandidato(estudiante: Estudiante): boolean {

        return this.calcularUV(estudiante.cum) !== null
            && estudiante.avance === 100;

    }

    // Clasificar al estudiante

    clasificar(
        cum: number,
        avance: number = 100
    ): string {

        if (
            this.calcularUV(cum) !== null
            && avance === 100
        ) {

            return 'Candidato';

        }

        if (cum >= 7 && cum <= 10) {

            return 'No candidato';

        }

        return 'Requiere revisión';

    }

    // Obtener solamente los candidatos

    obtenerCandidatos(): Estudiante[] {

        return this.estudiantes.filter(
            estudiante => this.esCandidato(estudiante)
        );

    }

    // Normalizar texto para las busquedas

    normalizar(texto: string): string {

        return texto
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim();

    }

}
