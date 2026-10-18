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

  // v2 — fotos y encajado de la placa
  `
  ALTER TABLE placas ADD COLUMN foto TEXT;
  ALTER TABLE placas ADD COLUMN foto_encajado TEXT;
  ALTER TABLE placas ADD COLUMN encajado_tipo TEXT CHECK (encajado_tipo IN ('separadores', 'peines'));
  ALTER TABLE placas ADD COLUMN encajado_pisos INTEGER CHECK (encajado_pisos > 0);
  ALTER TABLE placas ADD COLUMN encajado_peines INTEGER CHECK (encajado_peines > 0);
  ALTER TABLE placas ADD COLUMN encajado_largos INTEGER CHECK (encajado_largos > 0);
  `,

  // v3 — datos para calcular placas por caja
  `
  ALTER TABLE placas ADD COLUMN encajado_lado_a INTEGER CHECK (encajado_lado_a > 0);
  ALTER TABLE placas ADD COLUMN encajado_lado_b INTEGER CHECK (encajado_lado_b > 0);
  ALTER TABLE placas ADD COLUMN encajado_por_alojamiento INTEGER CHECK (encajado_por_alojamiento > 0);
  UPDATE placas SET encajado_por_alojamiento = 1 WHERE encajado_tipo = 'peines';
  `,

  // v4 — ¿la caja lleva tapa? (en separadores, la tapa es un separador sin placas)
  `
  ALTER TABLE placas ADD COLUMN encajado_con_tapa INTEGER CHECK (encajado_con_tapa IN (0, 1));
  -- En peines la tapa no cambia el cálculo: se asume "sin tapa". Las de separadores
  -- se quedan sin contestar (ya estaban incompletas: les faltan las placas por lado).
  UPDATE placas SET encajado_con_tapa = 0 WHERE encajado_tipo = 'peines';
  `,

  // v5 — paneles: placas por panel y pasos definidos en paneles ("50 paneles = 60 min")
  `
  ALTER TABLE placas ADD COLUMN placas_por_panel INTEGER CHECK (placas_por_panel > 0);
  ALTER TABLE pasos_placa ADD COLUMN paneles_referencia INTEGER CHECK (paneles_referencia > 0);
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
