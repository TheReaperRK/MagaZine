// Ajustes clave/valor guardados en la base de datos.

import type { SQLiteDatabase } from 'expo-sqlite';

import { horarioDesdeJson, type Horario } from '@/domain/horario';
import { OPERARIOS_POR_DEFECTO, operariosValidos } from '@/domain/planificacion';

export const HORAS_JORNADA_POR_DEFECTO = 8;

/** Horario semanal (JSON). Si no existe, se usa HORARIO_POR_DEFECTO. */
const CLAVE_HORARIO = 'horario';

/** Nº de trabajadores de la empresa: operarios por defecto en la planificación. */
const CLAVE_OPERARIOS = 'operarios';

/** Fecha ISO de la última copia de seguridad exportada (o restaurada). */
const CLAVE_ULTIMA_COPIA = 'ultima_copia';

async function obtenerAjuste(db: SQLiteDatabase, clave: string): Promise<string | null> {
  const f = await db.getFirstAsync<{ valor: string }>('SELECT valor FROM ajustes WHERE clave = ?', clave);
  return f?.valor ?? null;
}

async function guardarAjuste(db: SQLiteDatabase, clave: string, valor: string) {
  await db.runAsync(
    'INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor',
    clave,
    valor,
  );
}

export async function obtenerHorasJornada(db: SQLiteDatabase): Promise<number> {
  const n = Number(await obtenerAjuste(db, 'horas_jornada'));
  return Number.isFinite(n) && n > 0 ? n : HORAS_JORNADA_POR_DEFECTO;
}

export async function guardarHorasJornada(db: SQLiteDatabase, horas: number) {
  await guardarAjuste(db, 'horas_jornada', String(horas));
}

export async function obtenerHorario(db: SQLiteDatabase): Promise<Horario> {
  return horarioDesdeJson(await obtenerAjuste(db, CLAVE_HORARIO));
}

export async function guardarHorario(db: SQLiteDatabase, horario: Horario) {
  await guardarAjuste(db, CLAVE_HORARIO, JSON.stringify(horario));
}

export async function obtenerOperarios(db: SQLiteDatabase): Promise<number> {
  return operariosValidos(await obtenerAjuste(db, CLAVE_OPERARIOS)) ?? OPERARIOS_POR_DEFECTO;
}

export async function guardarOperarios(db: SQLiteDatabase, operarios: number) {
  await guardarAjuste(db, CLAVE_OPERARIOS, String(operarios));
}

export async function obtenerUltimaCopia(db: SQLiteDatabase): Promise<string | null> {
  return obtenerAjuste(db, CLAVE_ULTIMA_COPIA);
}

export async function guardarUltimaCopia(db: SQLiteDatabase, fechaIso: string) {
  await guardarAjuste(db, CLAVE_ULTIMA_COPIA, fechaIso);
}
