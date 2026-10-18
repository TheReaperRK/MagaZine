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

/** Modelo de placa (producto) con su receta de pasos. */
export type Placa = {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  creadoEn: string;
};

/**
 * Tiempo de un paso expresado como en los Excel de la empresa:
 * "10 placas = 54 min" -> loteReferencia = 10, minutosLote = 54.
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
