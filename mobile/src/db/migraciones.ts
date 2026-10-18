// Esquema de la base de datos local (SQLite en el dispositivo).
// Documentado en docs/MODELO_DATOS.md.
//
// REGLA: nunca modificar una migración ya publicada. Para cambiar el esquema,
// añadir una nueva entrada al final de MIGRACIONES.

import type { SQLiteDatabase } from 'expo-sqlite';

export const MIGRACIONES: string[] = [
  // v1 — esquema inicial
  `
  CREATE TABLE placas (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo      TEXT NOT NULL UNIQUE,
    nombre      TEXT NOT NULL,
    descripcion TEXT,
    creado_en   TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE pasos_placa (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    placa_id        INTEGER NOT NULL REFERENCES placas(id) ON DELETE CASCADE,
    orden           INTEGER NOT NULL,
    nombre          TEXT NOT NULL,
    tipo            TEXT NOT NULL DEFAULT 'otro',
    componente      TEXT,
    lote_referencia INTEGER NOT NULL CHECK (lote_referencia > 0),
    minutos_lote    REAL NOT NULL CHECK (minutos_lote >= 0)
  );
  CREATE INDEX idx_pasos_placa_placa ON pasos_placa(placa_id, orden);

  CREATE TABLE pedidos (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    placa_id       INTEGER NOT NULL REFERENCES placas(id) ON DELETE RESTRICT,
    referencia     TEXT NOT NULL,
    cliente        TEXT,
    cantidad       INTEGER NOT NULL CHECK (cantidad > 0),
    fecha_objetivo TEXT,
    estado         TEXT NOT NULL DEFAULT 'abierto',
    notas          TEXT,
    creado_en      TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE pasos_pedido (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    pedido_id       INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    paso_placa_id   INTEGER REFERENCES pasos_placa(id) ON DELETE SET NULL,
    orden           INTEGER NOT NULL,
    nombre          TEXT NOT NULL,
    tipo            TEXT NOT NULL DEFAULT 'otro',
    componente      TEXT,
    lote_referencia INTEGER NOT NULL CHECK (lote_referencia > 0),
    minutos_lote    REAL NOT NULL CHECK (minutos_lote >= 0)
  );
  CREATE INDEX idx_pasos_pedido_pedido ON pasos_pedido(pedido_id, orden);

  CREATE TABLE registros_progreso (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    paso_pedido_id INTEGER NOT NULL REFERENCES pasos_pedido(id) ON DELETE CASCADE,
    cantidad       INTEGER NOT NULL CHECK (cantidad > 0),
    fecha          TEXT NOT NULL DEFAULT (datetime('now')),
    nota           TEXT,
    origen         TEXT NOT NULL DEFAULT 'manual'
  );
  CREATE INDEX idx_registros_paso ON registros_progreso(paso_pedido_id);

  CREATE TABLE entregas (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    cantidad  INTEGER NOT NULL CHECK (cantidad > 0),
    fecha     TEXT NOT NULL DEFAULT (datetime('now')),
    nota      TEXT
  );
  CREATE INDEX idx_entregas_pedido ON entregas(pedido_id);

  CREATE TABLE ajustes (
    clave TEXT PRIMARY KEY NOT NULL,
    valor TEXT NOT NULL
  );
  INSERT INTO ajustes (clave, valor) VALUES ('horas_jornada', '8');
  `,
];

export const VERSION_ESQUEMA = MIGRACIONES.length;

/** Se ejecuta al abrir la base de datos (SQLiteProvider.onInit). */
export async function migrar(db: SQLiteDatabase): Promise<void> {
  // foreign_keys es por conexión: hay que activarlo en cada apertura.
  await db.execAsync(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`);

  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = fila?.user_version ?? 0;

  while (version < MIGRACIONES.length) {
    const sql = MIGRACIONES[version];
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
    version++;
  }
}
