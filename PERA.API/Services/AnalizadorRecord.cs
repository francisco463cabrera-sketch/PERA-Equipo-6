using PERA.API.Models;
using System;
using System.IO;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using UglyToad.PdfPig;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;

namespace PERA.API.Services
{
    public static class AnalizadorRecord
    {
        // Extraer el texto de todas las páginas del PDF
        public static string ExtraerTexto(Stream archivo)
        {
            using var documento = PdfDocument.Open(archivo);

            var texto = new StringBuilder();

            foreach (var pagina in documento.GetPages())
            {
                texto.AppendLine(
                    ContentOrderTextExtractor.GetText(pagina)
                );
            }

            return texto.ToString();
        }

        // Extraer el carnet del estudiante
        public static string? ExtraerCarnet(string texto)
        {
            var resultado = Regex.Match(
                texto,
                @"\b[A-Z]{2}\d{5}\b",
                RegexOptions.IgnoreCase
            );

            return resultado.Success
                ? resultado.Value.ToUpperInvariant()
                : null;
        }

        // Extraer el CUM general del resumen académico
        public static decimal? ExtraerCum(string texto)
        {
            var resultado = Regex.Match(
                texto,
                @"Cursadas\s+Retiradas\s+Aprobadas\s+Reprobadas\s+UV\s+UM\s+Avance\s+Promedio\s+CUM\s+\d+\s+\d+\s+\d+\s+\d+\s+\d+\s+[\d.,]+\s+[\d.,]+\s*%\s+[\d.,]+\s+([\d.,]+)",
                RegexOptions.IgnoreCase
            );

            if (!resultado.Success)
                return null;

            string valor = resultado.Groups[1].Value
                .Replace(',', '.');

            if (decimal.TryParse(
                valor,
                NumberStyles.Number,
                CultureInfo.InvariantCulture,
                out decimal cum))
            {
                if (cum >= 0 && cum <= 10)
                    return cum;
            }

            return null;
        }

        // Analiza el resumen general y los intentos de cada ciclo, sin confundirlos con el CUM relativo.
        public static RecordAcademico Analizar(string texto)
        {
            texto = Regex.Replace(texto, @"\s+", " ");
            var resumen = Regex.Match(texto, @"Cursadas\s+Retiradas\s+Aprobadas\s+Reprobadas\s+UV\s+UM\s+Avance\s+Promedio\s+CUM\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+([\d.,]+)\s+([\d.,]+)\s*%\s+([\d.,]+)\s+([\d.,]+)", RegexOptions.IgnoreCase);
            var carnet = ExtraerCarnet(texto);
            var cum = ExtraerCum(texto);
            if (!resumen.Success || carnet is null || cum is null)
                throw new InvalidDataException("No se identificó el resumen académico.");
            var record = new RecordAcademico
            {
                Carnet = carnet, Cum = cum.Value,
                Cursadas = int.Parse(resumen.Groups[1].Value),
                Retiradas = int.Parse(resumen.Groups[2].Value),
                Aprobadas = int.Parse(resumen.Groups[3].Value),
                Reprobadas = int.Parse(resumen.Groups[4].Value),
                UV = int.Parse(resumen.Groups[5].Value),
                UM = Numero(resumen.Groups[6].Value),
                Avance = Numero(resumen.Groups[7].Value),
                Promedio = Numero(resumen.Groups[8].Value)
            };
            var info = Regex.Match(texto, @"Carrera\s+Plan\s+Modalidad\s+(.+?)\s+(\d{4})\s+(.+?)\s+Cursadas", RegexOptions.IgnoreCase);
            if (info.Success)
            {
                record.Carrera = info.Groups[1].Value.Trim();
                record.Plan = int.Parse(info.Groups[2].Value);
                record.Modalidad = info.Groups[3].Value.Trim();
            }
            var estado = Regex.Match(texto, @"Estado\s+" + Regex.Escape(carnet) + @"\s+.+?\s+(Egresado|Graduado|Activo)\s+Carrera", RegexOptions.IgnoreCase);
            if (estado.Success) record.EstadoAcademico = estado.Groups[1].Value.ToUpperInvariant();
            var ciclos = Regex.Matches(texto, @"Ciclo\s+académico:\s*(I{1,2}\s*-\s*\d{4})", RegexOptions.IgnoreCase);
            for (int i = 0; i < ciclos.Count; i++)
            {
                var c = ciclos[i];
                int inicio = c.Index + c.Length;
                int fin = i + 1 < ciclos.Count ? ciclos[i + 1].Index : texto.Length;
                string bloque = texto.Substring(inicio, fin - inicio);
                foreach (Match m in Regex.Matches(bloque, @"\b([A-Z]{2,5}\d{2,5}\*?)\s+(.+?)\s+(\d+)\s+(\d+)\s+(\d+(?:[.,]\d+)?)\s+([A-Z]{2})\s+(AP|RP)\s+(\d+(?:[.,]\d+)?)(?![\d.,])(?:\s+(C\.A\.))?"))
                {
                    var materia = new MateriaCursada
                    {
                        Ciclo = c.Groups[1].Value.Replace(" ", ""),
                        Codigo = m.Groups[1].Value,
                        Nombre = (m.Groups[2].Value + (m.Groups[9].Success ? " " + m.Groups[9].Value : "")).Trim(),
                        Matricula = int.Parse(m.Groups[3].Value),
                        Uv = short.Parse(m.Groups[4].Value),
                        Um = Numero(m.Groups[5].Value), Tipo = m.Groups[6].Value,
                        Estado = m.Groups[7].Value, Nota = Numero(m.Groups[8].Value)
                    };
                    if (materia.Nota < 0 || materia.Nota > 10 || materia.Uv <= 0 || materia.Nombre.Length > 150)
                        throw new InvalidDataException("Se encontró una asignatura inválida.");
                    record.Materias.Add(materia);
                }
            }
            if (record.Materias.Count != record.Cursadas || record.Materias.Count(m => m.Estado == "AP") != record.Aprobadas || record.Materias.Count(m => m.Estado == "RP") != record.Reprobadas)
                throw new InvalidDataException("El historial extraído no coincide con el resumen del PDF.");
            return record;
        }

        private static decimal Numero(string valor) => decimal.Parse(valor.Replace(',', '.'), CultureInfo.InvariantCulture);
    }
}