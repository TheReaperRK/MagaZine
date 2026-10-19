// Planificación conjunta: varios pedidos que comparten los mismos operarios.
// ¿Cuántas cajas de cada pedido puedo tener listas para tal día a tal hora?
// Documentado en docs/REGLAS_NEGOCIO.md (sección Planificación conjunta).
//
// Cada pedido es una escalera de NIVELES: nivel k = tener k cajas listas para entregar,
// es decir, min(entregadas + k × porCaja, cantidad) placas terminadas. El coste de un nivel
// son los minutos que faltan para llegar (W(N) de planificacion.ts, ya cuenta lo hecho).
// La caja de pico (última, incompleta) solo es un nivel cuando cierra el pedido: mientras el
// pedido no se acabe, no se entrega.
// Como el trabajo de un nivel contiene el del anterior, cualquier reparto que quepa en los
// minutos disponibles se consigue terminando caja a caja, pedido a pedido.

import { instanteTrasMinutos, type Horario } from './horario.ts';
import { minutosParaTerminadas, terminadasAhora, type PasoConProgreso } from './planificacion.ts';

/** Máximo de pedidos que se planifican juntos (el nº de combinaciones crece muy deprisa). */
export const MAX_PEDIDOS_CONJUNTOS = 3;

export type PedidoConjunto = {
  pasos: PasoConProgreso[];
  cantidad: number;
  entregadas: number;
  /** Placas por caja (obligatorio: sin encajado no hay cajas que repartir). */
  porCaja: number;
};

export type NivelCajas = {
  /** Cajas listas para entregar (sin contar las ya entregadas), incluida la de pico si cierra el pedido. */
  cajas: number;
  /** Placas en esas cajas. */
  placas: number;
  /** Placas terminadas que hay que tener (incluidas las entregadas). */
  objetivo: number;
  /** true = con este nivel el pedido queda terminado (la última caja puede ir incompleta). */
  cierraPedido: boolean;
  /** Minutos de trabajo que faltan para llegar a este nivel (de una persona). */
  minutos: number;
};

/** Niveles posibles de un pedido, de menos a más cajas. El primero es lo que ya hay (0 min). */
export function nivelesDeCajas(p: PedidoConjunto): NivelCajas[] {
  const pendientes = Math.max(0, p.cantidad - p.entregadas);
  const terminadas = terminadasAhora(p.pasos, p.cantidad);
  const nivel = (k: number): NivelCajas => {
    const objetivo = Math.min(p.entregadas + k * p.porCaja, p.cantidad);
    return {
      cajas: k,
      placas: objetivo - p.entregadas,
      objetivo,
      cierraPedido: objetivo >= p.cantidad,
      minutos: minutosParaTerminadas(p.pasos, objetivo),
    };
  };
  const totalCajas = Math.ceil(pendientes / p.porCaja);
  // Cajas ya listas: las completas con lo terminado y sin entregar; si el pedido está acabado, también la de pico.
  const yaListas =
    terminadas >= p.cantidad ? totalCajas : Math.floor(Math.max(0, terminadas - p.entregadas) / p.porCaja);
  const niveles: NivelCajas[] = [];
  for (let k = yaListas; k <= totalCajas; k++) niveles.push(nivel(k));
  return niveles;
}

/** Reparto = índice de nivel elegido para cada pedido (mismo orden que los pedidos). */
export type Reparto = number[];

/** Minutos de trabajo (de una persona) que hacen falta para un reparto. */
export function minutosReparto(niveles: NivelCajas[][], reparto: Reparto): number {
  return reparto.reduce((t, r, i) => t + niveles[i][r].minutos, 0);
}

// Margen para errores de coma flotante.
const cabe = (minutos: number, presupuesto: number) => minutos <= presupuesto + 1e-6;

/** Mayor índice de nivel cuyo coste cabe en `presupuesto` (como mínimo `desde`). */
function nivelMaximo(niveles: NivelCajas[], presupuesto: number, desde = 0): number {
  let r = desde;
  while (r + 1 < niveles.length && cabe(niveles[r + 1].minutos, presupuesto)) r++;
  return r;
}

/**
 * Sube cada pedido, en el orden de `prioridad`, todo lo que permita el tiempo que sobra,
 * partiendo de `desde`. Si `desde` ya no cabe, lo devuelve tal cual.
 */
export function rellenarReparto(
  niveles: NivelCajas[][],
  presupuesto: number,
  desde: Reparto,
  prioridad: number[],
): Reparto {
  const reparto = [...desde];
  for (const i of prioridad) {
    const resto = presupuesto - (minutosReparto(niveles, reparto) - niveles[i][reparto[i]].minutos);
    reparto[i] = nivelMaximo(niveles[i], resto, reparto[i]);
  }
  return reparto;
}

/** ¿Se puede añadir una caja a algún pedido sin pasarse? (si no, el reparto no desperdicia tiempo) */
function esMaximo(niveles: NivelCajas[][], presupuesto: number, reparto: Reparto): boolean {
  const usado = minutosReparto(niveles, reparto);
  return reparto.every(
    (r, i) =>
      r + 1 >= niveles[i].length ||
      !cabe(usado - niveles[i][r].minutos + niveles[i][r + 1].minutos, presupuesto),
  );
}

/** Todos los repartos que caben y no desperdician tiempo (no se puede añadir ni una caja más). */
export function repartosMaximos(niveles: NivelCajas[][], presupuesto: number): Reparto[] {
  const n = niveles.length;
  if (n === 0) return [];
  const resultado: Reparto[] = [];
  const actual: number[] = new Array(n).fill(0);
  const recorrer = (i: number, usado: number) => {
    if (i === n - 1) {
      actual[i] = nivelMaximo(niveles[i], presupuesto - usado);
      if (esMaximo(niveles, presupuesto, actual)) resultado.push([...actual]);
      return;
    }
    for (let r = 0; r < niveles[i].length && cabe(usado + niveles[i][r].minutos, presupuesto); r++) {
      actual[i] = r;
      recorrer(i + 1, usado + niveles[i][r].minutos);
    }
  };
  recorrer(0, 0);
  return resultado;
}

/**
 * Unas pocas opciones para elegir: primero, dando prioridad a cada pedido; después,
 * repartos intermedios repartidos de forma uniforme. Ordenadas de más a menos cajas del 1.er pedido.
 */
export function opcionesReparto(niveles: NivelCajas[][], presupuesto: number, maxOpciones = 6): Reparto[] {
  const n = niveles.length;
  if (n === 0) return [];
  const clave = (r: Reparto) => r.join(',');
  const elegidas = new Map<string, Reparto>();
  const anadir = (r: Reparto) => {
    if (elegidas.size < maxOpciones && cabe(minutosReparto(niveles, r), presupuesto)) elegidas.set(clave(r), r);
  };

  const ceros = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    anadir(rellenarReparto(niveles, presupuesto, ceros, [i, ...ceros.map((_, j) => j).filter((j) => j !== i)]));
  }

  const todos = repartosMaximos(niveles, presupuesto).filter((r) => !elegidas.has(clave(r)));
  const huecos = maxOpciones - elegidas.size;
  if (huecos > 0 && todos.length > 0) {
    if (todos.length <= huecos) todos.forEach(anadir);
    else for (let k = 0; k < huecos; k++) anadir(todos[Math.round(((k + 1) * (todos.length - 1)) / (huecos + 1))]);
  }

  const comparar = (a: Reparto, b: Reparto) => {
    for (let i = 0; i < n; i++) if (a[i] !== b[i]) return niveles[i][b[i]].cajas - niveles[i][a[i]].cajas;
    return 0;
  };
  return [...elegidas.values()].sort(comparar);
}

export type PasoTrabajo = {
  /** Índice del pedido. */
  pedido: number;
  /** Placas a hacer en cada paso del pedido (mismo orden que sus pasos). */
  placasPorPaso: number[];
  minutos: number;
  /** Cuándo quedan listas sus cajas si se trabaja en el orden de prioridad (null si nunca). */
  listo: Date | null;
};

/**
 * Trabajo para un reparto en el orden de prioridad: todos los operarios con un pedido
 * (caja a caja) y luego con el siguiente.
 */
export function ordenDeTrabajo(
  pedidos: PedidoConjunto[],
  niveles: NivelCajas[][],
  reparto: Reparto,
  prioridad: number[],
  ahora: Date,
  horario: Horario,
  operarios: number,
): PasoTrabajo[] {
  let acumulado = 0;
  return prioridad.map((i) => {
    const nivel = niveles[i][reparto[i]];
    acumulado += nivel.minutos;
    return {
      pedido: i,
      placasPorPaso: pedidos[i].pasos.map((p) => Math.max(0, nivel.objetivo - p.cantidadCompletada)),
      minutos: nivel.minutos,
      listo: instanteTrasMinutos(ahora, acumulado / Math.max(1, operarios), horario),
    };
  });
}

/** Cuándo estará listo un reparto (null si nunca, p. ej. horario sin días laborables). */
export function instanteReparto(
  niveles: NivelCajas[][],
  reparto: Reparto,
  ahora: Date,
  horario: Horario,
  operarios: number,
): Date | null {
  return instanteTrasMinutos(ahora, minutosReparto(niveles, reparto) / Math.max(1, operarios), horario);
}
