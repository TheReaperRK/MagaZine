// Encajado de una placa: cómo se colocan las placas en la caja y cuántas caben.
// Documentado en docs/REGLAS_NEGOCIO.md (sección Encajado).
//
// Separadores: pisos útiles = separadores − 1 si lleva tapa (el último hace de tapa)
//              placas por caja = pisos útiles × ladoA × ladoB    (16 sep. con tapa × 7 × 7 = 15 × 49 = 735)
// Peines:      filas = peines + 1   (sin peine al principio ni al final de la caja)
//              alojamientos = largos − 1   (los largos hacen de pared, incluidos los extremos)
//              placas por caja = filas × alojamientos × porAlojamiento × pisos
//              (4 peines, 5 largos, 1 por alojamiento, 1 piso → 5 × 4 × 1 × 1 = 20)
//              La tapa no quita piso en peines (solo informativo).

import type { Encajado, TipoEncajado } from './tipos';

/** Columnas de la tabla placas que guardan el encajado. */
export type ColumnasEncajado = {
  encajado_tipo: TipoEncajado | null;
  /** Separadores: nº de separadores. Peines: nº de pisos. */
  encajado_pisos: number | null;
  encajado_peines: number | null;
  encajado_largos: number | null;
  encajado_lado_a: number | null;
  encajado_lado_b: number | null;
  encajado_por_alojamiento: number | null;
  /** 0/1 (SQLite no tiene booleano). */
  encajado_con_tapa: number | null;
};

const SIN_ENCAJADO: ColumnasEncajado = {
  encajado_tipo: null,
  encajado_pisos: null,
  encajado_peines: null,
  encajado_largos: null,
  encajado_lado_a: null,
  encajado_lado_b: null,
  encajado_por_alojamiento: null,
  encajado_con_tapa: null,
};

export function encajadoAColumnas(e: Encajado | null): ColumnasEncajado {
  if (!e) return SIN_ENCAJADO;
  const comunes = { encajado_pisos: e.pisos, encajado_con_tapa: e.conTapa ? 1 : 0 };
  if (e.tipo === 'separadores') {
    return { ...SIN_ENCAJADO, ...comunes, encajado_tipo: 'separadores', encajado_lado_a: e.ladoA, encajado_lado_b: e.ladoB };
  }
  return {
    ...SIN_ENCAJADO,
    ...comunes,
    encajado_tipo: 'peines',
    encajado_peines: e.peines,
    encajado_largos: e.largos,
    encajado_por_alojamiento: e.porAlojamiento,
  };
}

/** Datos incompletos en la BD se tratan como "sin encajado". */
export function encajadoDesdeColumnas(c: ColumnasEncajado): Encajado | null {
  const { encajado_pisos: pisos } = c;
  if (pisos === null || c.encajado_con_tapa === null) return null;
  const conTapa = c.encajado_con_tapa === 1;
  if (c.encajado_tipo === 'separadores' && c.encajado_lado_a !== null && c.encajado_lado_b !== null) {
    return { tipo: 'separadores', pisos, ladoA: c.encajado_lado_a, ladoB: c.encajado_lado_b, conTapa };
  }
  if (
    c.encajado_tipo === 'peines' &&
    c.encajado_peines !== null &&
    c.encajado_largos !== null &&
    c.encajado_por_alojamiento !== null
  ) {
    return {
      tipo: 'peines',
      pisos,
      peines: c.encajado_peines,
      largos: c.encajado_largos,
      porAlojamiento: c.encajado_por_alojamiento,
      conTapa,
    };
  }
  return null;
}

// --- Capacidad -----------------------------------------------------------------

export type Capacidad = {
  /** Pisos que llevan placas (separadores: descontando la tapa). */
  pisosUtiles: number;
  /** Placas en un piso. */
  porPiso: number;
  /** Placas en una caja completa. */
  porCaja: number;
  /** Solo peines. */
  filas?: number;
  alojamientos?: number;
};

export function capacidad(e: Encajado): Capacidad {
  if (e.tipo === 'separadores') {
    const pisosUtiles = Math.max(0, e.pisos - (e.conTapa ? 1 : 0));
    const porPiso = e.ladoA * e.ladoB;
    return { pisosUtiles, porPiso, porCaja: porPiso * pisosUtiles };
  }
  const filas = e.peines + 1;
  const alojamientos = Math.max(0, e.largos - 1);
  const porPiso = filas * alojamientos * e.porAlojamiento;
  return { pisosUtiles: e.pisos, porPiso, porCaja: porPiso * e.pisos, filas, alojamientos };
}

export type Cajas = {
  /** Cajas necesarias (redondeando hacia arriba). */
  cajas: number;
  llenas: number;
  /** Placas en la última caja si no va llena (0 si todas van llenas). */
  enUltima: number;
};

export function cajasNecesarias(placas: number, porCaja: number): Cajas {
  if (porCaja <= 0 || placas <= 0) return { cajas: 0, llenas: 0, enUltima: 0 };
  const llenas = Math.floor(placas / porCaja);
  const enUltima = placas % porCaja;
  return { cajas: llenas + (enUltima > 0 ? 1 : 0), llenas, enUltima };
}

/** "11 cajas (10 llenas + 1 con 20 placas)" · "10 cajas llenas" · "1 caja con 20 placas". */
export function describirCajas(placas: number, e: Encajado | null): string | null {
  if (!e) return null;
  const c = cajasNecesarias(placas, capacidad(e).porCaja);
  if (c.cajas === 0) return '0 cajas';
  const cajas = (n: number) => `${n} ${n === 1 ? 'caja' : 'cajas'}`;
  if (c.enUltima === 0) return `${cajas(c.llenas)} ${c.llenas === 1 ? 'llena' : 'llenas'}`;
  if (c.llenas === 0) return `1 caja con ${c.enUltima} placas`;
  return `${cajas(c.cajas)} (${c.llenas} ${c.llenas === 1 ? 'llena' : 'llenas'} + 1 con ${c.enUltima} placas)`;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const tapa = (e: Encajado) => (e.conTapa ? 'con tapa' : 'sin tapa');

/** "Separadores · 16 separadores · con tapa · 7 × 7" / "Peines · 1 piso · 4 peines · 5 largos · 1 por alojamiento · sin tapa". */
export function describirEncajado(e: Encajado | null): string {
  if (!e) return 'Sin definir';
  if (e.tipo === 'separadores') {
    return `Separadores · ${plural(e.pisos, 'separador', 'separadores')} · ${tapa(e)} · ${e.ladoA} × ${e.ladoB}`;
  }
  return `Peines · ${plural(e.pisos, 'piso', 'pisos')} · ${plural(e.peines, 'peine', 'peines')} · ${plural(e.largos, 'largo', 'largos')} · ${e.porAlojamiento} por alojamiento · ${tapa(e)}`;
}

/** Explica el cálculo, p. ej. "7 × 7 = 49 por piso × 15 pisos útiles (16 separadores − 1 de tapa) = 735 placas por caja". */
export function explicarCapacidad(e: Encajado): string {
  const c = capacidad(e);
  const porCaja = `${c.porCaja} placas por caja`;
  if (e.tipo === 'separadores') {
    const pisos = e.conTapa
      ? `${plural(c.pisosUtiles, 'piso útil', 'pisos útiles')} (${e.pisos} separadores − 1 de tapa)`
      : plural(c.pisosUtiles, 'piso', 'pisos');
    return `${e.ladoA} × ${e.ladoB} = ${c.porPiso} por piso × ${pisos} = ${porCaja}`;
  }
  const base = `${c.filas} filas (${e.peines} peines + 1) × ${c.alojamientos} alojamientos (${e.largos} largos − 1) × ${e.porAlojamiento}`;
  return e.pisos === 1 ? `${base} = ${porCaja}` : `${base} = ${c.porPiso} por piso × ${e.pisos} pisos = ${porCaja}`;
}

// --- Formulario ----------------------------------------------------------------

/** Valores tal como se escriben en el formulario (texto). */
export type FormularioEncajado = {
  tipo: TipoEncajado | null;
  pisos: string;
  ladoA: string;
  ladoB: string;
  peines: string;
  largos: string;
  porAlojamiento: string;
  /** null = aún sin contestar (es obligatorio). */
  conTapa: boolean | null;
};

const FORMULARIO_VACIO: FormularioEncajado = {
  tipo: null,
  pisos: '',
  ladoA: '',
  ladoB: '',
  peines: '',
  largos: '',
  porAlojamiento: '1',
  conTapa: null,
};

export function encajadoAFormulario(e: Encajado | null): FormularioEncajado {
  if (!e) return FORMULARIO_VACIO;
  const comunes = { pisos: String(e.pisos), conTapa: e.conTapa };
  if (e.tipo === 'separadores') {
    return { ...FORMULARIO_VACIO, ...comunes, tipo: 'separadores', ladoA: String(e.ladoA), ladoB: String(e.ladoB) };
  }
  return {
    ...FORMULARIO_VACIO,
    ...comunes,
    tipo: 'peines',
    peines: String(e.peines),
    largos: String(e.largos),
    porAlojamiento: String(e.porAlojamiento),
  };
}

export type ResultadoEncajado = { ok: true; encajado: Encajado | null } | { ok: false; error: string };

function enteroPositivo(texto: string): number | null {
  const t = texto.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

/** Convierte y valida el formulario. Tipo null = sin encajado (válido). */
export function validarFormularioEncajado(f: FormularioEncajado): ResultadoEncajado {
  if (f.tipo === null) return { ok: true, encajado: null };
  const mal = (campo: string): ResultadoEncajado => ({
    ok: false,
    error: `Indica ${campo} (número entero mayor que 0).`,
  });

  const pisos = enteroPositivo(f.pisos);

  if (f.tipo === 'separadores') {
    if (pisos === null) return mal('el número de separadores');
    const ladoA = enteroPositivo(f.ladoA);
    const ladoB = enteroPositivo(f.ladoB);
    if (ladoA === null || ladoB === null) return mal('las placas por lado (p. ej. 7 × 7)');
    if (f.conTapa === null) return { ok: false, error: 'Indica si la caja lleva tapa.' };
    if (f.conTapa && pisos < 2) {
      return { ok: false, error: 'Con tapa hacen falta al menos 2 separadores (uno hace de tapa).' };
    }
    return { ok: true, encajado: { tipo: 'separadores', pisos, ladoA, ladoB, conTapa: f.conTapa } };
  }

  if (pisos === null) return mal('el número de pisos');
  const peines = enteroPositivo(f.peines);
  if (peines === null) return mal('el número de peines');
  const largos = enteroPositivo(f.largos);
  if (largos === null) return mal('el número de largos');
  if (largos < 2) return { ok: false, error: 'Hacen falta al menos 2 largos para formar un alojamiento.' };
  const porAlojamiento = enteroPositivo(f.porAlojamiento);
  if (porAlojamiento === null) return mal('las placas por alojamiento');
  if (f.conTapa === null) return { ok: false, error: 'Indica si la caja lleva tapa.' };
  return { ok: true, encajado: { tipo: 'peines', pisos, peines, largos, porAlojamiento, conTapa: f.conTapa } };
}
