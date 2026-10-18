// Formato y validación de la copia de seguridad (archivo JSON).
// Documentado en docs/COPIA_SEGURIDAD.md.
//
// La copia guarda las filas de cada tabla tal cual (columnas snake_case de SQLite).
// Antes de restaurar se valida TODO (tipos, valores, ids y referencias) para no
// borrar los datos actuales a cambio de un archivo corrupto.

// Extensión explícita: los tests corren en Node sin bundler.
import { ESTADOS_PEDIDO, TIPOS_ENCAJADO, TIPOS_OPERACION } from './tipos.ts';

export const APP_COPIA = 'magazine';
/**
 * Versión del formato del archivo (independiente del esquema de la BD).
 * 1: solo tablas · 2: + `archivos` (fotos en base64).
 */
export const FORMATO_COPIA = 2;

/**
 * Nombres de archivo de foto permitidos. Restrictivo a propósito: el nombre viene
 * de un archivo externo y se usa para escribir en disco (evita "../" y similares).
 */
export const NOMBRE_ARCHIVO_SEGURO = /^[A-Za-z0-9_-]{1,64}\.(jpg|jpeg|png)$/;

type TipoColumna =
  | 'id'
  | 'entero'
  | 'entero?'
  | 'real'
  | 'texto'
  | 'texto?'
  /** Nombre de archivo de foto (NOMBRE_ARCHIVO_SEGURO) o null. */
  | 'archivo?'
  /** 0, 1 o null (booleano de SQLite). */
  | 'booleano?'
  | { enum: readonly string[]; opcional?: boolean }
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
    columnas: {
      id: 'id',
      codigo: 'texto',
      nombre: 'texto',
      descripcion: 'texto?',
      creado_en: 'texto',
      // v2
      foto: 'archivo?',
      foto_encajado: 'archivo?',
      encajado_tipo: { enum: TIPOS_ENCAJADO, opcional: true },
      encajado_pisos: 'entero?',
      encajado_peines: 'entero?',
      encajado_largos: 'entero?',
      // v3
      encajado_lado_a: 'entero?',
      encajado_lado_b: 'entero?',
      encajado_por_alojamiento: 'entero?',
      // v4
      encajado_con_tapa: 'booleano?',
      // v5
      placas_por_panel: 'entero?',
    },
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
      // v5
      paneles_referencia: 'entero?',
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
  /** Fotos: nombre de archivo → contenido en base64. Vacío en copias de formato 1. */
  archivos: Record<string, string>;
};

export function crearCopia(
  tablas: TablasCopia,
  archivos: Record<string, string>,
  meta: { versionEsquema: number; versionApp: string; ahora: Date },
): CopiaSeguridad {
  return {
    app: APP_COPIA,
    formato: FORMATO_COPIA,
    versionEsquema: meta.versionEsquema,
    versionApp: meta.versionApp,
    creadoEn: meta.ahora.toISOString(),
    tablas,
    archivos,
  };
}

/** Nombres de las fotos a las que hacen referencia las placas. */
export function fotosReferenciadas(tablas: TablasCopia): string[] {
  const nombres = new Set<string>();
  for (const p of tablas.placas ?? []) {
    for (const col of ['foto', 'foto_encajado']) {
      if (typeof p[col] === 'string') nombres.add(p[col] as string);
    }
  }
  return [...nombres];
}

/**
 * Conversión de copias hechas con un esquema anterior. La clave es la versión
 * de origen: MIGRACIONES_COPIA[1] convierte tablas v1 en v2, etc.
 * Al añadir una migración de BD, añadir aquí su equivalente.
 */
const MIGRACIONES_COPIA: Record<number, (tablas: Record<string, unknown>) => void> = {
  1: (tablas) => {
    const placas = tablas.placas;
    if (!Array.isArray(placas)) return; // lo detectará la validación
    for (const p of placas) {
      if (!esObjeto(p)) continue;
      Object.assign(p, {
        foto: null,
        foto_encajado: null,
        encajado_tipo: null,
        encajado_pisos: null,
        encajado_peines: null,
        encajado_largos: null,
      });
    }
  },
  2: (tablas) => {
    const placas = tablas.placas;
    if (!Array.isArray(placas)) return;
    for (const p of placas) {
      if (!esObjeto(p)) continue;
      // Igual que la migración v3 de la BD.
      Object.assign(p, {
        encajado_lado_a: null,
        encajado_lado_b: null,
        encajado_por_alojamiento: p.encajado_tipo === 'peines' ? 1 : null,
      });
    }
  },
  3: (tablas) => {
    const placas = tablas.placas;
    if (!Array.isArray(placas)) return;
    for (const p of placas) {
      if (!esObjeto(p)) continue;
      // Igual que la migración v4 de la BD.
      p.encajado_con_tapa = p.encajado_tipo === 'peines' ? 0 : null;
    }
  },
  4: (tablas) => {
    for (const [tabla, columna] of [
      ['placas', 'placas_por_panel'],
      ['pasos_placa', 'paneles_referencia'],
    ]) {
      const filas = tablas[tabla];
      if (!Array.isArray(filas)) continue;
      for (const f of filas) if (esObjeto(f)) f[columna] = null;
    }
  },
};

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
    if (v === null && tipo.opcional) return null;
    if ('enum' in tipo) return tipo.enum.includes(v as string) ? null : `valor no permitido "${String(v)}"`;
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
    case 'booleano?':
      return v === null || v === 0 || v === 1 ? null : 'debe ser 0, 1 o vacío';
    case 'archivo?':
      return v === null || (typeof v === 'string' && NOMBRE_ARCHIVO_SEGURO.test(v))
        ? null
        : 'nombre de foto no válido';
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
  if (typeof json.creadoEn !== 'string' || !esObjeto(json.tablas)) return mal('Copia incompleta o dañada.');

  const tablas = json.tablas;
  for (let v = json.versionEsquema; v < versionEsquemaActual; v++) {
    const migrar = MIGRACIONES_COPIA[v];
    if (!migrar) return mal(`Copia de datos v${json.versionEsquema} no compatible con v${versionEsquemaActual}.`);
    migrar(tablas);
  }

  // Formato 1 no tenía fotos.
  const archivos = json.archivos ?? {};
  if (!esObjeto(archivos)) return mal('Las fotos de la copia están dañadas.');
  for (const [nombre, contenido] of Object.entries(archivos)) {
    if (!NOMBRE_ARCHIVO_SEGURO.test(nombre) || typeof contenido !== 'string') {
      return mal(`Foto no válida en la copia: "${nombre}".`);
    }
  }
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
  // Mismo CHECK (> 0) que la BD, para avisar antes de borrar nada.
  for (const p of tablas.placas as Fila[]) {
    for (const col of [
      'encajado_pisos',
      'encajado_peines',
      'encajado_largos',
      'encajado_lado_a',
      'encajado_lado_b',
      'encajado_por_alojamiento',
      'placas_por_panel',
    ]) {
      if (p[col] !== null && (p[col] as number) <= 0) return mal(`"${col}" de la placa ${p.codigo} debe ser mayor que 0.`);
    }
  }

  return {
    ok: true,
    copia: {
      app: APP_COPIA,
      formato: json.formato,
      // Ya convertida al esquema actual.
      versionEsquema: versionEsquemaActual,
      versionApp: typeof json.versionApp === 'string' ? json.versionApp : 'desconocida',
      creadoEn: json.creadoEn,
      tablas: tablas as TablasCopia,
      archivos: archivos as Record<string, string>,
    },
  };
}

export type ResumenCopia = { placas: number; pedidos: number; registros: number; entregas: number; fotos: number };

export function resumenCopia(copia: CopiaSeguridad): ResumenCopia {
  const n = (t: string) => copia.tablas[t]?.length ?? 0;
  return {
    placas: n('placas'),
    pedidos: n('pedidos'),
    registros: n('registros_progreso'),
    entregas: n('entregas'),
    fotos: Object.keys(copia.archivos).length,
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
