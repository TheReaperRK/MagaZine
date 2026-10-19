// Reglas de cálculo de tiempos, progreso y entregas.
// Documentadas en docs/REGLAS_NEGOCIO.md: si cambias algo aquí, actualiza ese documento.

import { parsearEntero } from './formato.ts';
import type { EstadoPedido, PasoPedido, TiempoPaso } from './tipos';

/** Minutos que cuesta una sola placa en un paso (54 min / 10 placas = 5,4 min). */
export function minutosPorUnidad(paso: TiempoPaso): number {
  if (paso.loteReferencia <= 0) return 0;
  return paso.minutosLote / paso.loteReferencia;
}

/** Minutos por placa sumando todos los pasos de la receta. */
export function minutosPorPlaca(pasos: TiempoPaso[]): number {
  return pasos.reduce((total, paso) => total + minutosPorUnidad(paso), 0);
}

/** Tiempo total estimado para fabricar `cantidad` placas desde cero. */
export function minutosTotales(pasos: TiempoPaso[], cantidad: number): number {
  return minutosPorPlaca(pasos) * cantidad;
}

type PasoConProgreso = TiempoPaso & Pick<PasoPedido, 'cantidadCompletada'>;

export type ResumenPedido = {
  minutosTotales: number;
  minutosRealizados: number;
  minutosRestantes: number;
  /** 0..1, ponderado por tiempo (no por unidades). */
  progreso: number;
  /** Placas que han pasado por todos los pasos. */
  unidadesTerminadas: number;
  unidadesEntregadas: number;
  /** Terminadas que aún no se han entregado. */
  unidadesDisponibles: number;
  /** Placas del pedido que faltan por entregar. */
  unidadesPendientesEntrega: number;
};

/** Resumen de un pedido a partir de sus pasos (con progreso) y lo ya entregado. */
export function resumenPedido(
  pasos: PasoConProgreso[],
  cantidad: number,
  entregadas: number,
): ResumenPedido {
  let realizados = 0;
  let totales = 0;
  for (const paso of pasos) {
    const mpu = minutosPorUnidad(paso);
    totales += mpu * cantidad;
    realizados += mpu * Math.min(paso.cantidadCompletada, cantidad);
  }
  const terminadas = unidadesTerminadas(pasos, cantidad);
  return {
    minutosTotales: totales,
    minutosRealizados: realizados,
    minutosRestantes: Math.max(0, totales - realizados),
    progreso: totales > 0 ? realizados / totales : 0,
    unidadesTerminadas: terminadas,
    unidadesEntregadas: entregadas,
    unidadesDisponibles: Math.max(0, terminadas - entregadas),
    unidadesPendientesEntrega: Math.max(0, cantidad - entregadas),
  };
}

/**
 * Placas que han completado todos los pasos.
 * Aproximación: el mínimo de unidades completadas entre todos los pasos.
 */
export function unidadesTerminadas(pasos: PasoConProgreso[], cantidad: number): number {
  if (pasos.length === 0) return 0;
  const minimo = Math.min(...pasos.map((p) => p.cantidadCompletada));
  return Math.max(0, Math.min(minimo, cantidad));
}

/** Cuánto le falta a un paso para completar el pedido. */
export function pendientePaso(paso: PasoConProgreso, cantidad: number) {
  const unidades = Math.max(0, cantidad - paso.cantidadCompletada);
  return { unidades, minutos: unidades * minutosPorUnidad(paso) };
}

export type PlanEntrega = {
  /** Placas que se quieren entregar (ajustadas a lo que queda del pedido). */
  unidades: number;
  /** Placas que deben estar terminadas para poder hacer esa entrega. */
  objetivoTerminadas: number;
  minutosNecesarios: number;
  detalle: { orden: number; nombre: string; unidadesFaltan: number; minutos: number }[];
};

/**
 * Planificador de entrega parcial: ¿cuánto tiempo necesito para poder
 * entregar `unidades` placas más, teniendo en cuenta lo ya entregado?
 */
export function planEntregaParcial(
  pasos: (PasoConProgreso & Pick<PasoPedido, 'orden' | 'nombre'>)[],
  cantidad: number,
  entregadas: number,
  unidades: number,
): PlanEntrega {
  const ajustadas = Math.max(0, Math.min(unidades, cantidad - entregadas));
  const objetivo = entregadas + ajustadas;
  const detalle = pasos.map((paso) => {
    const unidadesFaltan = Math.max(0, objetivo - paso.cantidadCompletada);
    return {
      orden: paso.orden,
      nombre: paso.nombre,
      unidadesFaltan,
      minutos: unidadesFaltan * minutosPorUnidad(paso),
    };
  });
  return {
    unidades: ajustadas,
    objetivoTerminadas: objetivo,
    minutosNecesarios: detalle.reduce((t, d) => t + d.minutos, 0),
    detalle,
  };
}

/** Estado automático del pedido. 'cancelado' solo se pone/quita a mano. */
export function calcularEstado(
  actual: EstadoPedido,
  pasos: PasoConProgreso[],
  cantidad: number,
  entregadas: number,
): EstadoPedido {
  if (actual === 'cancelado') return actual;
  if (entregadas >= cantidad) return 'entregado';
  if (pasos.length > 0 && unidadesTerminadas(pasos, cantidad) >= cantidad) return 'completado';
  const hayProgreso = pasos.some((p) => p.cantidadCompletada > 0) || entregadas > 0;
  return hayProgreso ? 'en_curso' : 'abierto';
}

export type ResultadoValidacion = { ok: true } | { ok: false; error: string };

/** Valida un registro de progreso antes de guardarlo. */
export function validarRegistroProgreso(
  paso: PasoConProgreso,
  cantidadPedido: number,
  cantidad: number,
): ResultadoValidacion {
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    return { ok: false, error: 'La cantidad debe ser un número entero mayor que 0.' };
  }
  const { unidades } = pendientePaso(paso, cantidadPedido);
  if (cantidad > unidades) {
    return { ok: false, error: `Solo quedan ${unidades} placas pendientes en este paso.` };
  }
  return { ok: true };
}

/** Valida una entrega: solo se pueden entregar placas terminadas y no entregadas. */
export function validarEntrega(resumen: ResumenPedido, cantidad: number): ResultadoValidacion {
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    return { ok: false, error: 'La cantidad debe ser un número entero mayor que 0.' };
  }
  if (cantidad > resumen.unidadesDisponibles) {
    return {
      ok: false,
      error: `Solo hay ${resumen.unidadesDisponibles} placas terminadas disponibles para entregar.`,
    };
  }
  return { ok: true };
}

export type CargaTrabajo = {
  /** Minutos de una persona (suma de todo lo pendiente). */
  minutosTotales: number;
  /** Minutos de calendario repartiendo el trabajo entre los trabajadores. */
  minutosPorTrabajador: number;
  trabajadores: number;
};

/** Carga de trabajo repartida entre los trabajadores (supone que todos pueden hacer todo). */
export function cargaDeTrabajo(minutos: number, trabajadores: number): CargaTrabajo {
  const n = Math.max(1, Math.floor(trabajadores));
  return { minutosTotales: minutos, minutosPorTrabajador: minutos / n, trabajadores: n };
}

export type DatosPedido = {
  referencia: string;
  cliente: string | null;
  cantidad: number;
  fechaObjetivo: string | null;
  notas: string | null;
};

/** Campos del formulario de pedido, tal cual se escriben. */
export type FormularioPedido = { referencia: string; cliente: string; cantidad: string; fecha: string; notas: string };

/** ¿Es "AAAA-MM-DD" y una fecha que existe (no 2026-02-31)? */
export function fechaValida(texto: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!m) return false;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(a, mes - 1, d);
  return f.getFullYear() === a && f.getMonth() === mes - 1 && f.getDate() === d;
}

/** Cantidad mínima a la que se puede bajar un pedido: lo ya hecho en algún paso o lo ya entregado. */
export function cantidadMinimaPedido(pasos: Pick<PasoConProgreso, 'cantidadCompletada'>[], entregadas: number): number {
  return Math.max(1, entregadas, ...pasos.map((p) => p.cantidadCompletada));
}

/** Valida el formulario de un pedido (nuevo o al editarlo, con `minimo` = cantidadMinimaPedido). */
export function validarFormularioPedido(
  f: FormularioPedido,
  minimo = 1,
): { ok: true; datos: DatosPedido } | { ok: false; error: string } {
  const cantidad = parsearEntero(f.cantidad);
  const referencia = f.referencia.trim();
  const fecha = f.fecha.trim();
  if (referencia === '') return { ok: false, error: 'Falta la referencia del pedido.' };
  if (cantidad === null || cantidad <= 0) return { ok: false, error: 'La cantidad debe ser un número entero mayor que 0.' };
  if (cantidad < minimo) {
    return {
      ok: false,
      error: `La cantidad no puede ser menor que ${minimo}: ya hay ${minimo} placas hechas en algún paso o entregadas.`,
    };
  }
  if (fecha !== '' && !fechaValida(fecha)) {
    return { ok: false, error: 'Fecha no válida: usa el formato AAAA-MM-DD, p. ej. 2026-11-30.' };
  }
  return {
    ok: true,
    datos: {
      referencia,
      cliente: f.cliente.trim() || null,
      cantidad,
      fechaObjetivo: fecha || null,
      notas: f.notas.trim() || null,
    },
  };
}
