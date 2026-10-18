// Conversión de filas de Excel a pasos de placa.
//
// PROVISIONAL: el formato real de los Excel aún no está definido (ver
// docs/IMPORTACION_EXCEL.md). Este parser acepta dos formas razonables:
//
//  A) Tabla con cabeceras, p. ej.  | Paso | Placas | Minutos |
//  B) Una celda con texto libre,   "Puntear electrolítico; 10 placas = 54 min"
//
// Cuando se conozca el formato definitivo, ajustar aquí y en los tests.

import type { TipoOperacion } from './tipos';

export type PasoImportado = {
  orden: number;
  nombre: string;
  tipo: TipoOperacion;
  componente: string | null;
  loteReferencia: number;
  minutosLote: number;
};

export type ErrorImportacion = { fila: number; mensaje: string };

export type ResultadoImportacion = {
  pasos: PasoImportado[];
  errores: ErrorImportacion[];
};

type Celda = string | number | boolean | null | undefined;

const CABECERAS = {
  nombre: ['paso', 'proceso', 'operacion', 'descripcion', 'tarea'],
  lote: ['placas', 'lote', 'cantidad', 'unidades', 'uds'],
  minutos: ['minutos', 'min', 'tiempo', 'duracion'],
  componente: ['componente', 'pieza', 'elemento'],
};

// "Puntear electrolitico; 10 placas = 54 min"  (separador ; : , o -)
const PATRON_TEXTO =
  /^\s*(.+?)\s*[;:,\-]\s*(\d+(?:[.,]\d+)?)\s*(?:placas?|uds?|unidades?)?\s*=\s*(\d+(?:[.,]\d+)?)\s*(?:min(?:utos?)?)?\s*$/i;

const VERBOS: { prefijo: string; tipo: TipoOperacion }[] = [
  { prefijo: 'punte', tipo: 'punteado' },
  { prefijo: 'sold', tipo: 'soldadura' },
  { prefijo: 'cort', tipo: 'corte' },
  { prefijo: 'mont', tipo: 'montaje' },
  { prefijo: 'insp', tipo: 'inspeccion' },
  { prefijo: 'revis', tipo: 'inspeccion' },
];

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** Deduce tipo de operación y componente a partir del nombre del paso. */
export function interpretarNombre(nombre: string): { tipo: TipoOperacion; componente: string | null } {
  const palabras = nombre.trim().split(/\s+/);
  const primera = normalizar(palabras[0] ?? '');
  const verbo = VERBOS.find((v) => primera.startsWith(v.prefijo));
  if (!verbo) return { tipo: 'otro', componente: null };
  // "cortar pata electrolitico" -> componente "pata electrolitico"
  const resto = palabras.slice(1).join(' ').trim();
  return { tipo: verbo.tipo, componente: resto === '' ? null : resto };
}

function aNumero(celda: Celda): number | null {
  if (typeof celda === 'number') return Number.isFinite(celda) ? celda : null;
  if (typeof celda !== 'string') return null;
  const m = celda.replace(',', '.').match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function aTexto(celda: Celda): string {
  return celda === null || celda === undefined ? '' : String(celda).trim();
}

function crearPaso(
  orden: number,
  nombre: string,
  lote: number | null,
  minutos: number | null,
  componenteExplicito: string | null,
  fila: number,
): PasoImportado | ErrorImportacion {
  if (nombre === '') return { fila, mensaje: 'Falta el nombre del paso.' };
  if (lote === null || lote <= 0 || !Number.isInteger(lote)) {
    return { fila, mensaje: `Cantidad de placas no válida en "${nombre}".` };
  }
  if (minutos === null || minutos < 0) {
    return { fila, mensaje: `Minutos no válidos en "${nombre}".` };
  }
  const { tipo, componente } = interpretarNombre(nombre);
  return {
    orden,
    nombre,
    tipo,
    componente: componenteExplicito || componente,
    loteReferencia: lote,
    minutosLote: minutos,
  };
}

function buscarCabecera(filas: Celda[][]) {
  for (let i = 0; i < Math.min(filas.length, 20); i++) {
    const celdas = filas[i].map((c) => normalizar(aTexto(c)));
    const indice = (claves: string[]) => celdas.findIndex((c) => claves.some((k) => c.startsWith(k)));
    const nombre = indice(CABECERAS.nombre);
    const lote = indice(CABECERAS.lote);
    const minutos = indice(CABECERAS.minutos);
    if (nombre >= 0 && lote >= 0 && minutos >= 0) {
      return { fila: i, nombre, lote, minutos, componente: indice(CABECERAS.componente) };
    }
  }
  return null;
}

/**
 * Convierte las filas de una hoja (array de arrays, como devuelve
 * XLSX.utils.sheet_to_json(hoja, { header: 1 })) en pasos de placa.
 * Los números de fila de los errores son 1-based, como en Excel.
 */
export function parsearFilas(filas: Celda[][]): ResultadoImportacion {
  const pasos: PasoImportado[] = [];
  const errores: ErrorImportacion[] = [];
  const cabecera = buscarCabecera(filas);

  const agregar = (r: PasoImportado | ErrorImportacion) => {
    if ('mensaje' in r) errores.push(r);
    else pasos.push(r);
  };

  if (cabecera) {
    for (let i = cabecera.fila + 1; i < filas.length; i++) {
      const fila = filas[i] ?? [];
      if (fila.every((c) => aTexto(c) === '')) continue;
      agregar(
        crearPaso(
          pasos.length + 1,
          aTexto(fila[cabecera.nombre]),
          aNumero(fila[cabecera.lote]),
          aNumero(fila[cabecera.minutos]),
          cabecera.componente >= 0 ? aTexto(fila[cabecera.componente]) || null : null,
          i + 1,
        ),
      );
    }
    return { pasos, errores };
  }

  // Sin cabecera: buscar en cada fila una celda con el formato de texto libre.
  for (let i = 0; i < filas.length; i++) {
    const fila = filas[i] ?? [];
    if (fila.every((c) => aTexto(c) === '')) continue;
    const texto = fila.map(aTexto).find((t) => PATRON_TEXTO.test(t));
    if (!texto) {
      errores.push({ fila: i + 1, mensaje: `Formato no reconocido: "${fila.map(aTexto).join(' | ')}"` });
      continue;
    }
    const m = texto.match(PATRON_TEXTO)!;
    agregar(crearPaso(pasos.length + 1, m[1], aNumero(m[2]), aNumero(m[3]), null, i + 1));
  }
  return { pasos, errores };
}
