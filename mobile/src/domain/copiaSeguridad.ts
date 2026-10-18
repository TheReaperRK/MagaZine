// Formato y validación de la copia de seguridad (archivo JSON).
// Documentado en docs/COPIA_SEGURIDAD.md.
//
// La copia guarda las filas de cada tabla tal cual (columnas snake_case de SQLite).
// Antes de restaurar se valida TODO (tipos, valores, ids y referencias) para no
// borrar los datos actuales a cambio de un archivo corrupto.

// Extensión explícita: los tests corren en Node sin bundler.
import { ESTADOS_PEDIDO, TIPOS_OPERACION } from './tipos.ts';

export const APP_COPIA = 'magazine';
/** Versión del formato del archivo (independiente del esquema de la BD). */
export const FORMATO_COPIA = 1;

type TipoColumna =
  | 'id'
  | 'entero'
  | 'entero?'
  | 'real'
  | 'texto'
  | 'texto?'
  | { enum: readonly string[] }
  | { ref: string; opcional?: boolean };

export type DefinicionTabla = { nombre: string; columnas: Record<string, TipoColumna> };

/**
 * Tablas en orden padre → hijo (orden de inserción; el borrado va al revés).
 * DEBE coincidir con el esquema de src/db/migraciones.ts. Si se añade una
 * migración que cambia columnas, actualizar aquí y subir versionEsquema.
 */
export const TABLAS_COPIA: DefinicionTabla[] = [
  {
    nombre: 'placas',
    columnas: { id: 'id', codigo: 'texto', nombre: 'texto', descripcion: 'texto?', creado_en: 'texto' },
  },
  {
    nombre: 'pasos_placa',
    columnas: {
      id: 'id',
      placa_id: { ref: 'placas' },
      orden: 'entero',
      nombre: 'texto',
      tipo: { enum: TIPOS_OPERACION },
      componente: 'texto?',
      lote_referencia: 'entero',
      minutos_lote: 'real',
    },
  },
  {
    nombre: 'pedidos',
    columnas: {
      id: 'id',
      placa_id: { ref: 'placas' },
      referencia: 'texto',
      cliente: 'texto?',
      cantidad: 'entero',
      fecha_objetivo: 'texto?',
      estado: { enum: ESTADOS_PEDIDO },
      notas: 'texto?',
      creado_en: 'texto',
    },
  },
  {
    nombre: 'pasos_pedido',
    columnas: {
      id: 'id',
      pedido_id: { ref: 'pedidos' },
      paso_placa_id: { ref: 'pasos_placa', opcional: true },
      orden: 'entero',
      nombre: 'texto',
      tipo: { enum: TIPOS_OPERACION },
      componente: 'texto?',
      lote_referencia: 'entero',
      minutos_lote: 'real',
    },
  },
  {
    nombre: 'registros_progreso',
    columnas: {
      id: 'id',
      paso_pedido_id: { ref: 'pasos_pedido' },
      cantidad: 'entero',
      fecha: 'texto',
      nota: 'texto?',
      origen: { enum: ['manual', 'finalizar', 'excel'] },
    },
  },
  {
    nombre: 'entregas',
    columnas: { id: 'id', pedido_id: { ref: 'pedidos' }, cantidad: 'entero', fecha: 'texto', nota: 'texto?' },
  },
  {
    nombre: 'ajustes',
    columnas: { clave: 'texto', valor: 'texto' },
  },
];

export type Fila = Record<string, string | number | null>;
export type TablasCopia = Record<string, Fila[]>;

export type CopiaSeguridad = {
  app: typeof APP_COPIA;
  formato: number;
  versionEsquema: number;
  versionApp: string;
  creadoEn: string;
  tablas: TablasCopia;
};

export function crearCopia(
  tablas: TablasCopia,
  meta: { versionEsquema: number; versionApp: string; ahora: Date },
): CopiaSeguridad {
  return {
    app: APP_COPIA,
    formato: FORMATO_COPIA,
    versionEsquema: meta.versionEsquema,
    versionApp: meta.versionApp,
    creadoEn: meta.ahora.toISOString(),
    tablas,
  };
}

/** "magazine-copia-2026-10-18-1930.json" (hora local). */
export function nombreArchivoCopia(fecha: Date): string {
  const d = (n: number) => String(n).padStart(2, '0');
  return `magazine-copia-${fecha.getFullYear()}-${d(fecha.getMonth() + 1)}-${d(fecha.getDate())}-${d(fecha.getHours())}${d(fecha.getMinutes())}.json`;
}

export type ResultadoValidacionCopia = { ok: true; copia: CopiaSeguridad } | { ok: false; error: string };

const esObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function validarValor(tipo: TipoColumna, v: unknown): string | null {
  if (typeof tipo === 'object') {
    if ('enum' in tipo) return tipo.enum.includes(v as string) ? null : `valor no permitido "${String(v)}"`;
    if (v === null && tipo.opcional) return null;
    return Number.isInteger(v) ? null : 'referencia no válida';
  }
  switch (tipo) {
    case 'id':
    case 'entero':
      return Number.isInteger(v) ? null : 'debe ser un entero';
    case 'entero?':
      return v === null || Number.isInteger(v) ? null : 'debe ser un entero o vacío';
    case 'real':
      return typeof v === 'number' && Number.isFinite(v) ? null : 'debe ser un número';
    case 'texto':
      return typeof v === 'string' ? null : 'debe ser texto';
    case 'texto?':
      return v === null || typeof v === 'string' ? null : 'debe ser texto o vacío';
  }
}

/**
 * Comprueba que `json` (ya parseado) es una copia válida y restaurable en
 * una app con esquema `versionEsquemaActual`.
 */
export function validarCopia(json: unknown, versionEsquemaActual: number): ResultadoValidacionCopia {
  const mal = (error: string): ResultadoValidacionCopia => ({ ok: false, error });

  if (!esObjeto(json) || json.app !== APP_COPIA) return mal('El archivo no es una copia de seguridad de MagaZine.');
  if (typeof json.formato !== 'number' || json.formato > FORMATO_COPIA) {
    return mal('La copia se hizo con una versión más nueva de la app. Actualiza la app antes de restaurarla.');
  }
  if (typeof json.versionEsquema !== 'number' || !Number.isInteger(json.versionEsquema)) {
    return mal('La copia no indica la versión de los datos.');
  }
  if (json.versionEsquema > versionEsquemaActual) {
    return mal('La copia se hizo con una versión más nueva de la app. Actualiza la app antes de restaurarla.');
  }
  if (json.versionEsquema < versionEsquemaActual) {
    // Aquí irá la conversión de copias antiguas cuando exista la versión 2 del esquema.
    return mal(`Copia de datos v${json.versionEsquema} no compatible con v${versionEsquemaActual}.`);
  }
  if (typeof json.creadoEn !== 'string' || !esObjeto(json.tablas)) return mal('Copia incompleta o dañada.');

  const tablas = json.tablas;
  const ids = new Map<string, Set<number>>();

  for (const def of TABLAS_COPIA) {
    const filas = tablas[def.nombre];
    if (!Array.isArray(filas)) return mal(`Falta la tabla "${def.nombre}" en la copia.`);
    const vistos = new Set<number>();
    const claves = new Set<string>();

    for (let i = 0; i < filas.length; i++) {
      const fila = filas[i];
      const donde = `${def.nombre}, fila ${i + 1}`;
      if (!esObjeto(fila)) return mal(`Dato dañado en ${donde}.`);

      for (const [col, tipo] of Object.entries(def.columnas)) {
        if (!(col in fila)) return mal(`Falta "${col}" en ${donde}.`);
        const error = validarValor(tipo, fila[col]);
        if (error) return mal(`"${col}" en ${donde}: ${error}.`);
        if (typeof tipo === 'object' && 'ref' in tipo && fila[col] !== null) {
          // Las tablas padre ya se han validado (orden de TABLAS_COPIA).
          if (!ids.get(tipo.ref)?.has(fila[col] as number)) {
            return mal(`"${col}" en ${donde} apunta a un registro que no existe.`);
          }
        }
      }

      if ('id' in def.columnas) {
        const id = fila.id as number;
        if (vistos.has(id)) return mal(`Id repetido (${id}) en ${def.nombre}.`);
        vistos.add(id);
      } else {
        const clave = String(fila.clave);
        if (claves.has(clave)) return mal(`Clave repetida "${clave}" en ${def.nombre}.`);
        claves.add(clave);
      }
    }
    ids.set(def.nombre, vistos);
  }

  if (!(tablas.placas as Fila[]).every((p, i, arr) => arr.findIndex((q) => q.codigo === p.codigo) === i)) {
    return mal('Hay códigos de placa repetidos en la copia.');
  }

  return { ok: true, copia: json as CopiaSeguridad };
}

export type ResumenCopia = { placas: number; pedidos: number; registros: number; entregas: number };

export function resumenCopia(copia: CopiaSeguridad): ResumenCopia {
  const n = (t: string) => copia.tablas[t]?.length ?? 0;
  return {
    placas: n('placas'),
    pedidos: n('pedidos'),
    registros: n('registros_progreso'),
    entregas: n('entregas'),
  };
}

/** Días a partir de los cuales se recuerda hacer una copia. */
export const DIAS_AVISO_COPIA = 7;

/** ¿Hay que recordar al usuario que haga una copia? */
export function necesitaCopia(ultimaCopia: string | null, hayDatos: boolean, ahora: Date): boolean {
  if (!hayDatos) return false;
  if (!ultimaCopia) return true;
  const t = Date.parse(ultimaCopia);
  if (Number.isNaN(t)) return true;
  return ahora.getTime() - t > DIAS_AVISO_COPIA * 24 * 60 * 60 * 1000;
}
