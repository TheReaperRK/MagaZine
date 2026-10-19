// Planificación por calendario: ¿cuántas cajas completas tendré tal día y a qué hora?
// Documentado en docs/REGLAS_NEGOCIO.md (sección Planificación por calendario).
//
// Estrategia óptima con trabajo secuencial: terminar CAJA A CAJA (todos los pasos de las
// placas de una caja antes de empezar la siguiente). El trabajo necesario para tener N
// placas terminadas es W(N) = Σ pasos max(0, N − hechas_paso) × min/placa_paso, y el
// trabajo de N está contenido en el de N+1, así que ir caja a caja consigue a la vez el
// mínimo tiempo para la 1.ª caja, para la 2.ª, etc. No se toca ninguna placa que no haga
// falta (de un pedido de 5000 solo se trabajan las de las cajas que se van a cerrar).
// Se tiene en cuenta lo ya hecho en cada paso y lo ya entregado.

import { minutosPorUnidad } from './calculos.ts';
import { instanteTrasMinutos, jornadaDe, minutosTrabajablesEntre, tramosDeJornada, type Horario } from './horario.ts';
import type { PasoPedido, TiempoPaso } from './tipos';

export type PasoConProgreso = TiempoPaso & Pick<PasoPedido, 'cantidadCompletada'>;

/** Minutos de trabajo para tener `objetivo` placas pasadas por todos los pasos. */
export function minutosParaTerminadas(pasos: PasoConProgreso[], objetivo: number): number {
  return pasos.reduce((t, p) => t + Math.max(0, objetivo - p.cantidadCompletada) * minutosPorUnidad(p), 0);
}

/** Placas terminadas ahora (mínimo entre pasos). */
export function terminadasAhora(pasos: PasoConProgreso[], cantidad: number): number {
  if (pasos.length === 0) return 0;
  return Math.max(0, Math.min(cantidad, ...pasos.map((p) => p.cantidadCompletada)));
}

/** Máximo de placas terminadas que se pueden tener con `minutos` de trabajo (búsqueda binaria). */
export function terminadasCon(pasos: PasoConProgreso[], cantidad: number, minutos: number): number {
  let bajo = terminadasAhora(pasos, cantidad);
  let alto = cantidad;
  // Margen para errores de coma flotante (54/10 × 10 ≠ 54 exacto).
  const cabe = (n: number) => minutosParaTerminadas(pasos, n) <= minutos + 1e-6;
  while (bajo < alto) {
    const medio = Math.ceil((bajo + alto) / 2);
    if (cabe(medio)) bajo = medio;
    else alto = medio - 1;
  }
  return bajo;
}

/** Operarios por defecto si no se ha indicado nada en Ajustes. */
export const OPERARIOS_POR_DEFECTO = 1;
export const MAX_OPERARIOS = 99;

/** Nº de operarios válido (entero de 1 a MAX_OPERARIOS) o null. */
export function operariosValidos(valor: unknown): number | null {
  const n = typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAX_OPERARIOS ? n : null;
}

export type DatosPlan = {
  pasos: PasoConProgreso[];
  cantidad: number;
  entregadas: number;
  /** Placas por caja, o null si la placa no tiene encajado. */
  porCaja: number | null;
  horario: Horario;
  /** Personas trabajando a la vez en el pedido (reparten el trabajo). */
  operarios: number;
};

export type Situacion = {
  instante: Date;
  /** Placas terminadas (todas las de los pasos), incluidas las ya entregadas. */
  terminadas: number;
  /** Terminadas que no se han entregado. */
  disponibles: number;
  /** Cajas completas con las disponibles (null si no hay encajado). */
  cajas: number | null;
};

function situacionCon(d: DatosPlan, minutosTrabajo: number, instante: Date): Situacion {
  const terminadas = terminadasCon(d.pasos, d.cantidad, minutosTrabajo);
  const disponibles = Math.max(0, terminadas - d.entregadas);
  return { instante, terminadas, disponibles, cajas: d.porCaja ? Math.floor(disponibles / d.porCaja) : null };
}

/** Situación en `instante` trabajando desde `ahora`. */
export function situacionEn(d: DatosPlan, ahora: Date, instante: Date): Situacion {
  const minutos = minutosTrabajablesEntre(ahora, instante, d.horario) * Math.max(1, d.operarios);
  return situacionCon(d, minutos, instante);
}

/** Instante en que estarán terminadas `objetivo` placas (null si nunca, p. ej. sin días laborables). */
export function instanteParaTerminadas(d: DatosPlan, ahora: Date, objetivo: number): Date | null {
  const trabajo = minutosParaTerminadas(d.pasos, Math.min(objetivo, d.cantidad)) / Math.max(1, d.operarios);
  return instanteTrasMinutos(ahora, trabajo, d.horario);
}

export type CajaPlanificada = {
  /** Nº de caja contando las disponibles: 1 = primera caja sin entregar. */
  numero: number;
  instante: Date;
  /** false = última caja del pedido, que no va llena. */
  llena: boolean;
  placas: number;
};

export type PlanDia = {
  dia: Date;
  laborable: boolean;
  /** Al empezar el día (o ahora, si es hoy y ya ha empezado). */
  inicio: Situacion;
  /** Al acabar la jornada de ese día. */
  fin: Situacion;
  /** Cada hora en punto de la jornada (y la hora de salida). */
  porHora: Situacion[];
  /** Cajas que se completan durante ese día, con la hora. */
  cajasDelDia: CajaPlanificada[];
};

/** Plan de un día concreto (hoy o futuro) contando desde `ahora`. */
export function planDelDia(d: DatosPlan, ahora: Date, dia: Date): PlanDia {
  const j = jornadaDe(dia, d.horario);
  const inicioDia = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate());
  if (!j) {
    const s = situacionEn(d, ahora, inicioDia < ahora ? ahora : inicioDia);
    return { dia, laborable: false, inicio: s, fin: s, porHora: [], cajasDelDia: [] };
  }

  const en = (min: number) => new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 0, min);
  const entrada = en(j.inicio);
  const salida = en(j.fin);
  const desde = entrada < ahora ? ahora : entrada;
  const inicio = situacionEn(d, ahora, desde);
  const fin = situacionEn(d, ahora, salida < ahora ? ahora : salida);

  // Horas en punto dentro de la jornada que aún no han pasado, más la hora de salida.
  const porHora: Situacion[] = [];
  const primeraHora = Math.ceil((j.inicio + 1) / 60) * 60;
  for (let m = primeraHora; m <= j.fin; m += 60) {
    if (en(m) > ahora) porHora.push(situacionEn(d, ahora, en(m)));
  }
  if (j.fin % 60 !== 0 && salida > ahora) porHora.push(fin);

  // Cajas que se cierran ese día.
  const cajasDelDia: CajaPlanificada[] = [];
  if (d.porCaja && fin.terminadas > inicio.terminadas) {
    const pendientesPedido = d.cantidad - d.entregadas;
    const primera = (inicio.cajas ?? 0) + 1;
    const ultimaLlena = fin.cajas ?? 0;
    for (let k = primera; k <= ultimaLlena; k++) {
      const instante = instanteParaTerminadas(d, ahora, d.entregadas + k * d.porCaja);
      if (instante) cajasDelDia.push({ numero: k, instante, llena: true, placas: d.porCaja });
    }
    // Última caja incompleta: cuando se termina el pedido ese día.
    const resto = pendientesPedido % d.porCaja;
    if (resto > 0 && fin.terminadas >= d.cantidad && inicio.terminadas < d.cantidad) {
      const instante = instanteParaTerminadas(d, ahora, d.cantidad);
      if (instante) cajasDelDia.push({ numero: ultimaLlena + 1, instante, llena: false, placas: resto });
    }
  }

  return { dia, laborable: tramosDeJornada(j).length > 0, inicio, fin, porHora, cajasDelDia };
}

/** Instante en que se terminará el pedido entero (null si ya está o no se alcanza). */
export function finEstimadoPedido(d: DatosPlan, ahora: Date): Date | null {
  if (terminadasAhora(d.pasos, d.cantidad) >= d.cantidad) return null;
  return instanteParaTerminadas(d, ahora, d.cantidad);
}

export type TrabajoSiguienteCaja = {
  /** Placas terminadas que hay que alcanzar para cerrar la siguiente caja. */
  objetivo: number;
  /** Placas a hacer en cada paso (mismo orden que `pasos`). */
  placasPorPaso: number[];
  minutos: number;
};

/** Qué hay que hacer en cada paso para cerrar la siguiente caja. null si no hay encajado o ya está todo. */
export function trabajoSiguienteCaja(d: DatosPlan): TrabajoSiguienteCaja | null {
  if (!d.porCaja) return null;
  const ahora = terminadasAhora(d.pasos, d.cantidad);
  const disponibles = Math.max(0, ahora - d.entregadas);
  const objetivo = Math.min(d.cantidad, d.entregadas + (Math.floor(disponibles / d.porCaja) + 1) * d.porCaja);
  if (objetivo <= ahora) return null;
  return {
    objetivo,
    placasPorPaso: d.pasos.map((p) => Math.max(0, objetivo - p.cantidadCompletada)),
    minutos: minutosParaTerminadas(d.pasos, objetivo) / Math.max(1, d.operarios),
  };
}
