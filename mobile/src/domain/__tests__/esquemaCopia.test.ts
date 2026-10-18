/// <reference types="node" />
// Comprueba la copia de seguridad contra el esquema SQLite real (node:sqlite),
// para detectar si una migración cambia columnas y TABLAS_COPIA no se actualiza.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import { MIGRACIONES } from '../../db/migraciones.ts';
import { TABLAS_COPIA } from '../copiaSeguridad.ts';

function crearBd() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const sql of MIGRACIONES) db.exec(sql);
  return db;
}

test('TABLAS_COPIA tiene exactamente las tablas y columnas del esquema', () => {
  const db = crearBd();
  const tablas = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((t) => t.name as string);
  assert.deepEqual([...TABLAS_COPIA.map((t) => t.nombre)].sort(), tablas);

  for (const def of TABLAS_COPIA) {
    const columnas = db
      .prepare(`PRAGMA table_info(${def.nombre})`)
      .all()
      .map((c) => c.name as string);
    assert.deepEqual(Object.keys(def.columnas), columnas, `columnas de ${def.nombre}`);
  }
});

test('migración v3: las placas por peines existentes pasan a 1 por alojamiento', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(MIGRACIONES[0]);
  db.exec(MIGRACIONES[1]);
  db.exec(`
    INSERT INTO placas (id, codigo, nombre, encajado_tipo, encajado_pisos, encajado_peines, encajado_largos)
      VALUES (1, 'P', 'Peines', 'peines', 1, 4, 5);
    INSERT INTO placas (id, codigo, nombre, encajado_tipo, encajado_pisos) VALUES (2, 'S', 'Separadores', 'separadores', 16);
  `);
  db.exec(MIGRACIONES[2]);
  db.exec(MIGRACIONES[3]);
  const filas = db
    .prepare('SELECT id, encajado_por_alojamiento AS pa, encajado_lado_a AS la, encajado_con_tapa AS tapa FROM placas ORDER BY id')
    .all();
  assert.deepEqual(
    filas.map((f) => ({ ...f })),
    [
      { id: 1, pa: 1, la: null, tapa: 0 },
      { id: 2, pa: null, la: null, tapa: null },
    ],
  );
  // CHECK: solo 0/1
  assert.throws(() => db.exec('UPDATE placas SET encajado_con_tapa = 2 WHERE id = 1'));
});

test('el orden de TABLAS_COPIA permite borrar e insertar con claves foráneas activas', () => {
  const db = crearBd();
  db.exec(`
    INSERT INTO placas (id, codigo, nombre) VALUES (1, 'PL-1', 'Fuente');
    INSERT INTO pasos_placa (id, placa_id, orden, nombre, lote_referencia, minutos_lote) VALUES (1, 1, 1, 'Puntear', 10, 54);
    INSERT INTO pedidos (id, placa_id, referencia, cantidad) VALUES (1, 1, 'PED-1', 500);
    INSERT INTO pasos_pedido (id, pedido_id, paso_placa_id, orden, nombre, lote_referencia, minutos_lote) VALUES (1, 1, 1, 1, 'Puntear', 10, 54);
    INSERT INTO registros_progreso (id, paso_pedido_id, cantidad) VALUES (1, 1, 100);
    INSERT INTO entregas (id, pedido_id, cantidad) VALUES (1, 1, 50);
  `);

  // Leer todo (como leerTablas)
  const copia = Object.fromEntries(
    TABLAS_COPIA.map((def) => [
      def.nombre,
      db.prepare(`SELECT ${Object.keys(def.columnas).join(', ')} FROM ${def.nombre} ORDER BY rowid`).all(),
    ]),
  );

  // Restaurar (como restaurarTablas)
  db.exec('BEGIN');
  for (const def of [...TABLAS_COPIA].reverse()) db.exec(`DELETE FROM ${def.nombre}`);
  for (const def of TABLAS_COPIA) {
    const cols = Object.keys(def.columnas);
    const stmt = db.prepare(`INSERT INTO ${def.nombre} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`);
    for (const fila of copia[def.nombre]) stmt.run(...cols.map((c) => fila[c] as string | number | null));
  }
  db.exec('COMMIT');

  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  for (const def of TABLAS_COPIA) {
    const n = db.prepare(`SELECT COUNT(*) AS n FROM ${def.nombre}`).get()!.n;
    assert.equal(n, copia[def.nombre].length, def.nombre);
  }
});
