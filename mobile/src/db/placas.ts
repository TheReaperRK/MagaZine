// Acceso a datos de placas y sus pasos (receta).

import type { SQLiteDatabase } from 'expo-sqlite';

import { encajadoAColumnas, encajadoDesdeColumnas, type ColumnasEncajado } from '@/domain/encajado';
import type { PasoParaGuardar } from '@/domain/importacion';
import type { Encajado, PasoPlaca, Placa, TipoOperacion } from '@/domain/tipos';

type FilaPlaca = ColumnasEncajado & {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  placas_por_panel: number | null;
  foto: string | null;
  foto_encajado: string | null;
  creado_en: string;
};

type FilaPasoPlaca = {
  id: number;
  placa_id: number;
  orden: number;
  nombre: string;
  tipo: TipoOperacion;
  componente: string | null;
  lote_referencia: number;
  minutos_lote: number;
  paneles_referencia: number | null;
};

const aPlaca = (f: FilaPlaca): Placa => ({
  id: f.id,
  codigo: f.codigo,
  nombre: f.nombre,
  descripcion: f.descripcion,
  encajado: encajadoDesdeColumnas(f),
  placasPorPanel: f.placas_por_panel,
  foto: f.foto,
  fotoEncajado: f.foto_encajado,
  creadoEn: f.creado_en,
});

const aPasoPlaca = (f: FilaPasoPlaca): PasoPlaca => ({
  id: f.id,
  placaId: f.placa_id,
  orden: f.orden,
  nombre: f.nombre,
  tipo: f.tipo,
  componente: f.componente,
  loteReferencia: f.lote_referencia,
  minutosLote: f.minutos_lote,
  panelesReferencia: f.paneles_referencia,
});

export type NuevaPlaca = { codigo: string; nombre: string; descripcion: string | null };

/** Los pasos en paneles conservan sus minutos por panel; sus placas se recalculan con el nuevo tamaño. */
export async function actualizarPlacasPorPanel(db: SQLiteDatabase, id: number, placasPorPanel: number | null) {
  await db.withTransactionAsync(async () => {
    if (placasPorPanel === null) {
      const f = await db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM pasos_placa WHERE placa_id = ? AND paneles_referencia IS NOT NULL',
        id,
      );
      if ((f?.n ?? 0) > 0) {
        throw new Error('Hay pasos con el tiempo en paneles. Cámbialos a placas antes de quitar las placas por panel.');
      }
    }
    await db.runAsync('UPDATE placas SET placas_por_panel = ? WHERE id = ?', placasPorPanel, id);
    if (placasPorPanel !== null) {
      await db.runAsync(
        'UPDATE pasos_placa SET lote_referencia = paneles_referencia * ? WHERE placa_id = ? AND paneles_referencia IS NOT NULL',
        placasPorPanel,
        id,
      );
    }
  });
}

export type FotosPlaca = { foto: string | null; fotoEncajado: string | null };

export type NuevoPaso = Omit<PasoPlaca, 'id' | 'placaId' | 'orden'>;

export async function listarPlacas(db: SQLiteDatabase): Promise<(Placa & { numPasos: number })[]> {
  const filas = await db.getAllAsync<FilaPlaca & { num_pasos: number }>(
    `SELECT p.*, (SELECT COUNT(*) FROM pasos_placa s WHERE s.placa_id = p.id) AS num_pasos
     FROM placas p ORDER BY p.codigo`,
  );
  return filas.map((f) => ({ ...aPlaca(f), numPasos: f.num_pasos }));
}

export async function obtenerPlaca(db: SQLiteDatabase, id: number): Promise<Placa | null> {
  const f = await db.getFirstAsync<FilaPlaca>('SELECT * FROM placas WHERE id = ?', id);
  return f ? aPlaca(f) : null;
}

export async function crearPlaca(
  db: SQLiteDatabase,
  placa: NuevaPlaca & FotosPlaca & { encajado: Encajado | null; placasPorPanel: number | null },
): Promise<number> {
  const e = encajadoAColumnas(placa.encajado);
  const r = await db.runAsync(
    `INSERT INTO placas (codigo, nombre, descripcion, placas_por_panel, foto, foto_encajado,
                         encajado_tipo, encajado_pisos, encajado_peines, encajado_largos,
                         encajado_lado_a, encajado_lado_b, encajado_por_alojamiento, encajado_con_tapa)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    placa.codigo,
    placa.nombre,
    placa.descripcion,
    placa.placasPorPanel,
    placa.foto,
    placa.fotoEncajado,
    e.encajado_tipo,
    e.encajado_pisos,
    e.encajado_peines,
    e.encajado_largos,
    e.encajado_lado_a,
    e.encajado_lado_b,
    e.encajado_por_alojamiento,
    e.encajado_con_tapa,
  );
  return r.lastInsertRowId;
}

export async function actualizarEncajado(db: SQLiteDatabase, id: number, encajado: Encajado | null) {
  const e = encajadoAColumnas(encajado);
  await db.runAsync(
    `UPDATE placas SET encajado_tipo = ?, encajado_pisos = ?, encajado_peines = ?, encajado_largos = ?,
                       encajado_lado_a = ?, encajado_lado_b = ?, encajado_por_alojamiento = ?,
                       encajado_con_tapa = ?
     WHERE id = ?`,
    e.encajado_tipo,
    e.encajado_pisos,
    e.encajado_peines,
    e.encajado_largos,
    e.encajado_lado_a,
    e.encajado_lado_b,
    e.encajado_por_alojamiento,
    e.encajado_con_tapa,
    id,
  );
}

/** Cambia una de las dos fotos. Borrar el archivo anterior es cosa de quien llama. */
export async function actualizarFoto(db: SQLiteDatabase, id: number, cual: keyof FotosPlaca, nombre: string | null) {
  // Nombre de columna fijo (no viene del usuario).
  const columna = cual === 'foto' ? 'foto' : 'foto_encajado';
  await db.runAsync(`UPDATE placas SET ${columna} = ? WHERE id = ?`, nombre, id);
}

export async function actualizarPlaca(db: SQLiteDatabase, id: number, placa: NuevaPlaca) {
  await db.runAsync(
    'UPDATE placas SET codigo = ?, nombre = ?, descripcion = ? WHERE id = ?',
    placa.codigo,
    placa.nombre,
    placa.descripcion,
    id,
  );
}

export async function contarPedidosDePlaca(db: SQLiteDatabase, id: number): Promise<number> {
  const f = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM pedidos WHERE placa_id = ?', id);
  return f?.n ?? 0;
}

/**
 * Falla (FK RESTRICT) si la placa tiene pedidos. Comprobar antes con contarPedidosDePlaca.
 * Las fotos (archivos) las borra quien llama.
 */
export async function eliminarPlaca(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM placas WHERE id = ?', id);
}

export async function listarPasosPlaca(db: SQLiteDatabase, placaId: number): Promise<PasoPlaca[]> {
  const filas = await db.getAllAsync<FilaPasoPlaca>(
    'SELECT * FROM pasos_placa WHERE placa_id = ? ORDER BY orden',
    placaId,
  );
  return filas.map(aPasoPlaca);
}

async function siguienteOrden(db: SQLiteDatabase, placaId: number): Promise<number> {
  const f = await db.getFirstAsync<{ m: number | null }>(
    'SELECT MAX(orden) AS m FROM pasos_placa WHERE placa_id = ?',
    placaId,
  );
  return (f?.m ?? 0) + 1;
}

async function insertarPaso(db: SQLiteDatabase, placaId: number, orden: number, paso: NuevoPaso) {
  await db.runAsync(
    `INSERT INTO pasos_placa (placa_id, orden, nombre, tipo, componente, lote_referencia, minutos_lote, paneles_referencia)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    placaId,
    orden,
    paso.nombre,
    paso.tipo,
    paso.componente,
    paso.loteReferencia,
    paso.minutosLote,
    paso.panelesReferencia,
  );
}

export async function agregarPaso(db: SQLiteDatabase, placaId: number, paso: NuevoPaso) {
  await insertarPaso(db, placaId, await siguienteOrden(db, placaId), paso);
}

/**
 * Añade al final de la receta los pasos importados de un Excel (ya convertidos a placas).
 * Si la placa no tenía placas por panel y el Excel las indica, se guardan también.
 */
export async function agregarPasosImportados(
  db: SQLiteDatabase,
  placaId: number,
  pasos: PasoParaGuardar[],
  placasPorPanel: number | null,
) {
  await db.withTransactionAsync(async () => {
    if (placasPorPanel !== null) {
      await db.runAsync(
        'UPDATE placas SET placas_por_panel = ? WHERE id = ? AND placas_por_panel IS NULL',
        placasPorPanel,
        placaId,
      );
    }
    let orden = await siguienteOrden(db, placaId);
    for (const p of pasos) {
      await insertarPaso(db, placaId, orden++, p);
    }
  });
}

export async function actualizarPaso(db: SQLiteDatabase, pasoId: number, paso: NuevoPaso) {
  await db.runAsync(
    `UPDATE pasos_placa SET nombre = ?, tipo = ?, componente = ?, lote_referencia = ?, minutos_lote = ?,
                            paneles_referencia = ?
     WHERE id = ?`,
    paso.nombre,
    paso.tipo,
    paso.componente,
    paso.loteReferencia,
    paso.minutosLote,
    paso.panelesReferencia,
    pasoId,
  );
}

/** Pedidos en curso (no entregados ni cancelados) que tienen una copia de este paso. */
const PEDIDOS_ACTIVOS_CON_PASO = `
  SELECT sp.id FROM pasos_pedido sp JOIN pedidos p ON p.id = sp.pedido_id
  WHERE sp.paso_placa_id = ? AND p.estado NOT IN ('entregado', 'cancelado')`;

export async function contarPedidosActivosConPaso(db: SQLiteDatabase, pasoId: number): Promise<number> {
  const f = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM (${PEDIDOS_ACTIVOS_CON_PASO})`, pasoId);
  return f?.n ?? 0;
}

/**
 * Copia los nuevos datos del paso a los pedidos en curso. El avance ya registrado
 * (placas hechas) no cambia; solo cambia el tiempo que se calcula.
 */
export async function aplicarPasoAPedidosActivos(db: SQLiteDatabase, pasoId: number, paso: NuevoPaso) {
  await db.runAsync(
    `UPDATE pasos_pedido SET nombre = ?, tipo = ?, componente = ?, lote_referencia = ?, minutos_lote = ?
     WHERE id IN (${PEDIDOS_ACTIVOS_CON_PASO})`,
    paso.nombre,
    paso.tipo,
    paso.componente,
    paso.loteReferencia,
    paso.minutosLote,
    pasoId,
  );
}

export async function eliminarPaso(db: SQLiteDatabase, paso: PasoPlaca) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM pasos_placa WHERE id = ?', paso.id);
    await db.runAsync(
      'UPDATE pasos_placa SET orden = orden - 1 WHERE placa_id = ? AND orden > ?',
      paso.placaId,
      paso.orden,
    );
  });
}

/** Intercambia el orden de un paso con el anterior (-1) o el siguiente (+1). */
export async function moverPaso(db: SQLiteDatabase, paso: PasoPlaca, direccion: -1 | 1) {
  const destino = paso.orden + direccion;
  await db.withTransactionAsync(async () => {
    const r = await db.runAsync(
      'UPDATE pasos_placa SET orden = ? WHERE placa_id = ? AND orden = ?',
      paso.orden,
      paso.placaId,
      destino,
    );
    if (r.changes === 0) return; // ya era el primero/último
    await db.runAsync('UPDATE pasos_placa SET orden = ? WHERE id = ?', destino, paso.id);
  });
}
