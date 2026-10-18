// Lectura y restauración de todas las tablas para la copia de seguridad.

import type { SQLiteDatabase } from 'expo-sqlite';

import { TABLAS_COPIA, type CopiaSeguridad, type Fila, type TablasCopia } from '@/domain/copiaSeguridad';

import { guardarUltimaCopia } from './ajustes';

/** Lee todas las filas de todas las tablas incluidas en la copia. */
export async function leerTablas(db: SQLiteDatabase): Promise<TablasCopia> {
  const tablas: TablasCopia = {};
  for (const def of TABLAS_COPIA) {
    // Nombres de tabla/columna fijos del código (no vienen del usuario).
    const columnas = Object.keys(def.columnas).join(', ');
    tablas[def.nombre] = await db.getAllAsync<Fila>(`SELECT ${columnas} FROM ${def.nombre} ORDER BY rowid`);
  }
  return tablas;
}

/** ¿Hay algo que merezca la pena copiar? */
export async function hayDatos(db: SQLiteDatabase): Promise<boolean> {
  const f = await db.getFirstAsync<{ n: number }>('SELECT (SELECT COUNT(*) FROM placas) + (SELECT COUNT(*) FROM pedidos) AS n');
  return (f?.n ?? 0) > 0;
}

/**
 * Sustituye TODOS los datos por los de la copia. La copia debe haberse validado
 * antes con validarCopia(). Va en una transacción: si algo falla, no cambia nada.
 */
export async function restaurarTablas(
  db: SQLiteDatabase,
  copia: CopiaSeguridad,
  { marcarComoUltimaCopia }: { marcarComoUltimaCopia: boolean },
) {
  await db.withTransactionAsync(async () => {
    for (const def of [...TABLAS_COPIA].reverse()) {
      await db.runAsync(`DELETE FROM ${def.nombre}`);
    }
    for (const def of TABLAS_COPIA) {
      const columnas = Object.keys(def.columnas);
      const sql = `INSERT INTO ${def.nombre} (${columnas.join(', ')}) VALUES (${columnas.map(() => '?').join(', ')})`;
      for (const fila of copia.tablas[def.nombre]) {
        await db.runAsync(sql, columnas.map((c) => fila[c]));
      }
    }
    // Los datos ahora están al día de esa copia.
    if (marcarComoUltimaCopia) await guardarUltimaCopia(db, copia.creadoEn);
  });
}
