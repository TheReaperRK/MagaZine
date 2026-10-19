// Acceso a datos de pedidos, su progreso y sus entregas.

import type { SQLiteDatabase } from 'expo-sqlite';

import { calcularEstado, resumenPedido, type DatosPedido, type ResumenPedido } from '@/domain/calculos';
import { encajadoDesdeColumnas, type ColumnasEncajado } from '@/domain/encajado';
import type {
  Encajado,
  Entrega,
  EstadoPedido,
  OrigenRegistro,
  PasoPedido,
  Pedido,
  RegistroProgreso,
  TipoOperacion,
} from '@/domain/tipos';

type FilaPedido = {
  id: number;
  placa_id: number;
  referencia: string;
  cliente: string | null;
  cantidad: number;
  fecha_objetivo: string | null;
  estado: EstadoPedido;
  notas: string | null;
  creado_en: string;
};

type FilaPasoPedido = {
  id: number;
  pedido_id: number;
  paso_placa_id: number | null;
  orden: number;
  nombre: string;
  tipo: TipoOperacion;
  componente: string | null;
  lote_referencia: number;
  minutos_lote: number;
  completada: number;
};

const aPedido = (f: FilaPedido): Pedido => ({
  id: f.id,
  placaId: f.placa_id,
  referencia: f.referencia,
  cliente: f.cliente,
  cantidad: f.cantidad,
  fechaObjetivo: f.fecha_objetivo,
  estado: f.estado,
  notas: f.notas,
  creadoEn: f.creado_en,
});

const aPasoPedido = (f: FilaPasoPedido): PasoPedido => ({
  id: f.id,
  pedidoId: f.pedido_id,
  pasoPlacaId: f.paso_placa_id,
  orden: f.orden,
  nombre: f.nombre,
  tipo: f.tipo,
  componente: f.componente,
  loteReferencia: f.lote_referencia,
  minutosLote: f.minutos_lote,
  cantidadCompletada: f.completada,
});

export type NuevoPedido = {
  placaId: number;
  referencia: string;
  cliente: string | null;
  cantidad: number;
  fechaObjetivo: string | null;
  notas: string | null;
};

export type PedidoDetalle = {
  pedido: Pedido;
  /** Encajado actual de la placa (no se copia en el pedido). */
  placa: {
    codigo: string;
    nombre: string;
    encajado: Encajado | null;
    foto: string | null;
    placasPorPanel: number | null;
  };
  pasos: PasoPedido[];
  entregas: Entrega[];
  resumen: ResumenPedido;
};

export type PedidoListado = Pedido & {
  placaCodigo: string;
  placaNombre: string;
  placaFoto: string | null;
  resumen: ResumenPedido;
};

/** Crea el pedido copiando la receta actual de la placa (snapshot). */
export async function crearPedido(db: SQLiteDatabase, p: NuevoPedido): Promise<number> {
  let id = 0;
  await db.withTransactionAsync(async () => {
    const r = await db.runAsync(
      `INSERT INTO pedidos (placa_id, referencia, cliente, cantidad, fecha_objetivo, notas)
       VALUES (?, ?, ?, ?, ?, ?)`,
      p.placaId,
      p.referencia,
      p.cliente,
      p.cantidad,
      p.fechaObjetivo,
      p.notas,
    );
    id = r.lastInsertRowId;
    await db.runAsync(
      `INSERT INTO pasos_pedido
         (pedido_id, paso_placa_id, orden, nombre, tipo, componente, lote_referencia, minutos_lote)
       SELECT ?, id, orden, nombre, tipo, componente, lote_referencia, minutos_lote
       FROM pasos_placa WHERE placa_id = ? ORDER BY orden`,
      id,
      p.placaId,
    );
  });
  return id;
}

async function pasosDePedido(db: SQLiteDatabase, pedidoId: number): Promise<PasoPedido[]> {
  const filas = await db.getAllAsync<FilaPasoPedido>(
    `SELECT s.*, COALESCE((SELECT SUM(r.cantidad) FROM registros_progreso r
                           WHERE r.paso_pedido_id = s.id), 0) AS completada
     FROM pasos_pedido s WHERE s.pedido_id = ? ORDER BY s.orden`,
    pedidoId,
  );
  return filas.map(aPasoPedido);
}

async function totalEntregado(db: SQLiteDatabase, pedidoId: number): Promise<number> {
  const f = await db.getFirstAsync<{ n: number | null }>(
    'SELECT SUM(cantidad) AS n FROM entregas WHERE pedido_id = ?',
    pedidoId,
  );
  return f?.n ?? 0;
}

export async function obtenerPedido(db: SQLiteDatabase, id: number): Promise<PedidoDetalle | null> {
  const f = await db.getFirstAsync<
    FilaPedido &
      ColumnasEncajado & {
        placa_codigo: string;
        placa_nombre: string;
        placa_foto: string | null;
        placas_por_panel: number | null;
      }
  >(
    `SELECT p.*, pl.codigo AS placa_codigo, pl.nombre AS placa_nombre, pl.foto AS placa_foto, pl.placas_por_panel,
            pl.encajado_tipo, pl.encajado_pisos, pl.encajado_peines, pl.encajado_largos,
            pl.encajado_lado_a, pl.encajado_lado_b, pl.encajado_por_alojamiento, pl.encajado_con_tapa
     FROM pedidos p JOIN placas pl ON pl.id = p.placa_id WHERE p.id = ?`,
    id,
  );
  if (!f) return null;
  const pasos = await pasosDePedido(db, id);
  const entregas = await db.getAllAsync<{
    id: number;
    pedido_id: number;
    cantidad: number;
    fecha: string;
    nota: string | null;
  }>('SELECT * FROM entregas WHERE pedido_id = ? ORDER BY fecha DESC, id DESC', id);
  const entregado = entregas.reduce((t, e) => t + e.cantidad, 0);
  return {
    pedido: aPedido(f),
    placa: {
      codigo: f.placa_codigo,
      nombre: f.placa_nombre,
      encajado: encajadoDesdeColumnas(f),
      foto: f.placa_foto,
      placasPorPanel: f.placas_por_panel,
    },
    pasos,
    entregas: entregas.map((e) => ({
      id: e.id,
      pedidoId: e.pedido_id,
      cantidad: e.cantidad,
      fecha: e.fecha,
      nota: e.nota,
    })),
    resumen: resumenPedido(pasos, f.cantidad, entregado),
  };
}

/**
 * Lista de pedidos con su resumen. Hace una consulta por pedido: suficiente
 * para decenas/cientos de pedidos. Ver TAREAS.md si llega a ser lento.
 */
export async function listarPedidos(
  db: SQLiteDatabase,
  { soloActivos }: { soloActivos: boolean },
): Promise<PedidoListado[]> {
  const filas = await db.getAllAsync<
    FilaPedido & { placa_codigo: string; placa_nombre: string; placa_foto: string | null }
  >(
    `SELECT p.*, pl.codigo AS placa_codigo, pl.nombre AS placa_nombre, pl.foto AS placa_foto
     FROM pedidos p JOIN placas pl ON pl.id = p.placa_id
     ${soloActivos ? "WHERE p.estado NOT IN ('entregado', 'cancelado')" : ''}
     ORDER BY COALESCE(p.fecha_objetivo, '9999') , p.creado_en DESC`,
  );
  const resultado: PedidoListado[] = [];
  for (const f of filas) {
    const pasos = await pasosDePedido(db, f.id);
    const entregado = await totalEntregado(db, f.id);
    resultado.push({
      ...aPedido(f),
      placaCodigo: f.placa_codigo,
      placaNombre: f.placa_nombre,
      placaFoto: f.placa_foto,
      resumen: resumenPedido(pasos, f.cantidad, entregado),
    });
  }
  return resultado;
}

/** Recalcula y guarda el estado automático tras cualquier cambio de progreso/entregas. */
export async function recalcularEstado(db: SQLiteDatabase, pedidoId: number) {
  const f = await db.getFirstAsync<{ estado: EstadoPedido; cantidad: number }>(
    'SELECT estado, cantidad FROM pedidos WHERE id = ?',
    pedidoId,
  );
  if (!f) return;
  const pasos = await pasosDePedido(db, pedidoId);
  const entregado = await totalEntregado(db, pedidoId);
  const nuevo = calcularEstado(f.estado, pasos, f.cantidad, entregado);
  if (nuevo !== f.estado) {
    await db.runAsync('UPDATE pedidos SET estado = ? WHERE id = ?', nuevo, pedidoId);
  }
}

export async function registrarProgreso(
  db: SQLiteDatabase,
  paso: PasoPedido,
  cantidad: number,
  origen: OrigenRegistro = 'manual',
  nota: string | null = null,
) {
  await db.runAsync(
    'INSERT INTO registros_progreso (paso_pedido_id, cantidad, nota, origen) VALUES (?, ?, ?, ?)',
    paso.id,
    cantidad,
    nota,
    origen,
  );
  await recalcularEstado(db, paso.pedidoId);
}

export async function listarRegistros(db: SQLiteDatabase, pasoPedidoId: number): Promise<RegistroProgreso[]> {
  const filas = await db.getAllAsync<{
    id: number;
    paso_pedido_id: number;
    cantidad: number;
    fecha: string;
    nota: string | null;
    origen: OrigenRegistro;
  }>('SELECT * FROM registros_progreso WHERE paso_pedido_id = ? ORDER BY fecha DESC, id DESC', pasoPedidoId);
  return filas.map((f) => ({
    id: f.id,
    pasoPedidoId: f.paso_pedido_id,
    cantidad: f.cantidad,
    fecha: f.fecha,
    nota: f.nota,
    origen: f.origen,
  }));
}

export async function eliminarRegistro(db: SQLiteDatabase, registro: RegistroProgreso, pedidoId: number) {
  await db.runAsync('DELETE FROM registros_progreso WHERE id = ?', registro.id);
  await recalcularEstado(db, pedidoId);
}

export async function registrarEntrega(db: SQLiteDatabase, pedidoId: number, cantidad: number, nota: string | null) {
  await db.runAsync('INSERT INTO entregas (pedido_id, cantidad, nota) VALUES (?, ?, ?)', pedidoId, cantidad, nota);
  await recalcularEstado(db, pedidoId);
}

export async function eliminarEntrega(db: SQLiteDatabase, entrega: Entrega) {
  await db.runAsync('DELETE FROM entregas WHERE id = ?', entrega.id);
  await recalcularEstado(db, entrega.pedidoId);
}

/** Cambia los datos del pedido (no la placa ni los pasos). Validar antes con validarFormularioPedido. */
export async function actualizarPedido(db: SQLiteDatabase, pedidoId: number, d: DatosPedido) {
  await db.runAsync(
    'UPDATE pedidos SET referencia = ?, cliente = ?, cantidad = ?, fecha_objetivo = ?, notas = ? WHERE id = ?',
    d.referencia,
    d.cliente,
    d.cantidad,
    d.fechaObjetivo,
    d.notas,
    pedidoId,
  );
  // Cambiar la cantidad puede completar o reabrir el pedido.
  await recalcularEstado(db, pedidoId);
}

export async function cancelarPedido(db: SQLiteDatabase, pedidoId: number) {
  await db.runAsync("UPDATE pedidos SET estado = 'cancelado' WHERE id = ?", pedidoId);
}

/** Quita la cancelación y deja que el estado se recalcule. */
export async function reabrirPedido(db: SQLiteDatabase, pedidoId: number) {
  await db.runAsync("UPDATE pedidos SET estado = 'abierto' WHERE id = ?", pedidoId);
  await recalcularEstado(db, pedidoId);
}

export async function eliminarPedido(db: SQLiteDatabase, pedidoId: number) {
  await db.runAsync('DELETE FROM pedidos WHERE id = ?', pedidoId);
}
