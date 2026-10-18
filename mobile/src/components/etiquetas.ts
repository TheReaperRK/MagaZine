// Textos visibles para los valores internos del dominio.

import type { EstadoPedido, TipoOperacion } from '@/domain/tipos';

export const ETIQUETA_OPERACION: Record<TipoOperacion, string> = {
  punteado: 'Punteado',
  soldadura: 'Soldadura TIG',
  corte: 'Corte',
  montaje: 'Montaje',
  inspeccion: 'Inspección',
  otro: 'Otro',
};

export const ETIQUETA_ESTADO: Record<EstadoPedido, string> = {
  abierto: 'Abierto',
  en_curso: 'En curso',
  completado: 'Fabricado',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};
