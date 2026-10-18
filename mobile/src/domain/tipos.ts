// Tipos del dominio. Sin dependencias de React Native ni de SQLite:
// este módulo y los demás de src/domain son lógica pura y testeable.

export const TIPOS_OPERACION = [
  'punteado',
  'soldadura',
  'corte',
  'montaje',
  'inspeccion',
  'otro',
] as const;

export type TipoOperacion = (typeof TIPOS_OPERACION)[number];

export const ESTADOS_PEDIDO = [
  'abierto',
  'en_curso',
  'completado',
  'entregado',
  'cancelado',
] as const;

export type EstadoPedido = (typeof ESTADOS_PEDIDO)[number];

export const TIPOS_ENCAJADO = ['separadores', 'peines'] as const;

export type TipoEncajado = (typeof TIPOS_ENCAJADO)[number];

/**
 * Cómo se colocan las placas en la caja (cálculo en domain/encajado.ts).
 * - Por separadores: nº de separadores (16) y placas por lado de cada piso (7 × 7).
 *   Si la caja lleva tapa, un separador hace de tapa: 16 separadores → 15 pisos útiles.
 * - Por peines: pisos (2), peines (4), largos (5) y placas por alojamiento (1).
 *   La tapa es solo informativa (no quita piso).
 */
export type Encajado =
  | { tipo: 'separadores'; pisos: number; ladoA: number; ladoB: number; conTapa: boolean }
  | { tipo: 'peines'; pisos: number; peines: number; largos: number; porAlojamiento: number; conTapa: boolean };

/** Modelo de placa (producto) con su receta de pasos. */
export type Placa = {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  encajado: Encajado | null;
  /** Placas que vienen en un panel (p. ej. 12). null = no se trabaja por paneles. */
  placasPorPanel: number | null;
  /** Nombre del archivo en la carpeta de fotos de la app (no ruta completa). */
  foto: string | null;
  fotoEncajado: string | null;
  creadoEn: string;
};

/**
 * Tiempo de un paso expresado como en los Excel de la empresa:
 * "10 placas = 54 min" -> loteReferencia = 10, minutosLote = 54.
 * loteReferencia está SIEMPRE en placas (los cálculos no saben de paneles).
 */
export type TiempoPaso = {
  loteReferencia: number;
  minutosLote: number;
};

/** Paso de la receta de una placa. */
export type PasoPlaca = TiempoPaso & {
  id: number;
  placaId: number;
  orden: number;
  nombre: string;
  tipo: TipoOperacion;
  componente: string | null;
  /**
   * Si el tiempo se definió en paneles ("50 paneles = 60 min"), nº de paneles.
   * Entonces loteReferencia = panelesReferencia × placasPorPanel de la placa.
   */
  panelesReferencia: number | null;
};

export type Pedido = {
  id: number;
  placaId: number;
  referencia: string;
  cliente: string | null;
  cantidad: number;
  fechaObjetivo: string | null;
  estado: EstadoPedido;
  notas: string | null;
  creadoEn: string;
};

/**
 * Copia (snapshot) de un paso de la placa en el momento de crear el pedido.
 * Así, editar la receta de la placa no altera pedidos ya lanzados.
 */
export type PasoPedido = TiempoPaso & {
  id: number;
  pedidoId: number;
  pasoPlacaId: number | null;
  orden: number;
  nombre: string;
  tipo: TipoOperacion;
  componente: string | null;
  /** Suma de los registros de progreso del paso (calculado en consulta). */
  cantidadCompletada: number;
};

export type OrigenRegistro = 'manual' | 'finalizar' | 'excel';

export type RegistroProgreso = {
  id: number;
  pasoPedidoId: number;
  cantidad: number;
  fecha: string;
  nota: string | null;
  origen: OrigenRegistro;
};

export type Entrega = {
  id: number;
  pedidoId: number;
  cantidad: number;
  fecha: string;
  nota: string | null;
};
