// Paneles: en el taller las placas vienen en paneles de N placas (p. ej. 12) y los tiempos
// se miden por paneles: "50 paneles (12 placas x panel) = 60 min".
// Internamente todo se calcula en placas: 50 × 12 = 600 placas en 60 min.
// Documentado en docs/REGLAS_NEGOCIO.md (sección Paneles).

import { redondear } from './formato.ts';
import type { TiempoPaso } from './tipos';

export type UnidadLote = 'placas' | 'paneles';

export function placasDePaneles(paneles: number, placasPorPanel: number): number {
  return paneles * placasPorPanel;
}

export function panelesDePlacas(placas: number, placasPorPanel: number): number {
  return placasPorPanel > 0 ? placas / placasPorPanel : 0;
}

/** "10 paneles" · "41,7 paneles" · "1 panel". */
export function formatearPaneles(placas: number, placasPorPanel: number): string {
  const n = redondear(panelesDePlacas(placas, placasPorPanel), 1);
  return `${n.toLocaleString('es-ES')} ${n === 1 ? 'panel' : 'paneles'}`;
}

/** "500 placas (41,7 paneles)" si se trabaja por paneles; si no, "500 placas". */
export function formatearPlacas(placas: number, placasPorPanel: number | null): string {
  const base = `${placas} ${placas === 1 ? 'placa' : 'placas'}`;
  return placasPorPanel ? `${base} (${formatearPaneles(placas, placasPorPanel)})` : base;
}

/** Texto del tiempo de un paso: "50 paneles (600 placas) = 60 min" o "10 placas = 54 min". */
export function describirTiempoPaso(paso: TiempoPaso & { panelesReferencia: number | null }): string {
  const min = `${paso.minutosLote.toLocaleString('es-ES')} min`;
  if (paso.panelesReferencia) {
    return `${paso.panelesReferencia} ${paso.panelesReferencia === 1 ? 'panel' : 'paneles'} (${paso.loteReferencia} placas) = ${min}`;
  }
  return `${paso.loteReferencia} placas = ${min}`;
}

/**
 * Tiempo de un paso expresado en paneles, para mostrarlo/editarlo.
 * - Definido en paneles: tal cual (50 paneles = 60 min).
 * - Definido en placas y el lote son paneles completos: se convierte (24 placas = 10 min → 2 paneles = 10 min).
 * - Si no: se pasa a 1 panel manteniendo el ritmo (10 placas = 54 min, panel de 12 → 1 panel = 64,8 min).
 */
export function tiempoEnPaneles(
  paso: TiempoPaso & { panelesReferencia: number | null },
  placasPorPanel: number,
): { paneles: number; minutos: number } {
  if (paso.panelesReferencia) return { paneles: paso.panelesReferencia, minutos: paso.minutosLote };
  if (paso.loteReferencia % placasPorPanel === 0) {
    return { paneles: paso.loteReferencia / placasPorPanel, minutos: paso.minutosLote };
  }
  return { paneles: 1, minutos: redondear((paso.minutosLote / paso.loteReferencia) * placasPorPanel, 2) };
}

/**
 * Lote en placas a partir de lo escrito. Paneles sin `placasPorPanel` → null (error).
 */
export function loteEnPlacas(cantidad: number, unidad: UnidadLote, placasPorPanel: number | null): number | null {
  if (unidad === 'placas') return cantidad;
  return placasPorPanel ? placasDePaneles(cantidad, placasPorPanel) : null;
}
