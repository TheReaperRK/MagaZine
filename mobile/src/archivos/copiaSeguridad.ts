// Copia de seguridad: crear el archivo, compartirlo y restaurarlo desde un archivo.
// Formato y validación en src/domain/copiaSeguridad.ts; acceso a BD en src/db/copiaSeguridad.ts.

import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { guardarUltimaCopia } from '@/db/ajustes';
import { leerTablas, restaurarTablas } from '@/db/copiaSeguridad';
import { VERSION_ESQUEMA } from '@/db/migraciones';
import {
  crearCopia,
  fotosReferenciadas,
  nombreArchivoCopia,
  resumenCopia,
  validarCopia,
  type CopiaSeguridad,
  type ResumenCopia,
} from '@/domain/copiaSeguridad';

import { leerFotosBase64, reemplazarFotos } from './fotos';

/**
 * Copia automática de los datos actuales justo antes de restaurar otra.
 * Vive en la carpeta de documentos de la app: permite deshacer una restauración
 * equivocada (pero se pierde si se desinstala la app).
 */
const ARCHIVO_ANTES_DE_RESTAURAR = 'antes-de-restaurar.json';

async function generarCopia(db: SQLiteDatabase): Promise<CopiaSeguridad> {
  const tablas = await leerTablas(db);
  return crearCopia(tablas, await leerFotosBase64(fotosReferenciadas(tablas)), {
    versionEsquema: VERSION_ESQUEMA,
    versionApp: Constants.expoConfig?.version ?? 'desconocida',
    ahora: new Date(),
  });
}

async function escribir(archivo: File, copia: CopiaSeguridad) {
  archivo.create({ overwrite: true });
  await archivo.write(JSON.stringify(copia, null, 2));
}

/**
 * Genera la copia y abre el menú de compartir de iOS/Android
 * (Guardar en Archivos / iCloud Drive, AirDrop, correo, WhatsApp…).
 * Devuelve false si el dispositivo no permite compartir.
 */
export async function exportarCopia(db: SQLiteDatabase): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  const copia = await generarCopia(db);
  const archivo = new File(Paths.cache, nombreArchivoCopia(new Date()));
  await escribir(archivo, copia);
  await Sharing.shareAsync(archivo.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Guardar copia de seguridad',
  });
  // No hay forma fiable de saber si el usuario llegó a guardarla; contamos el intento.
  await guardarUltimaCopia(db, copia.creadoEn);
  return true;
}

export type CopiaLeida =
  | { ok: true; copia: CopiaSeguridad; resumen: ResumenCopia; nombreArchivo: string }
  | { ok: false; error: string };

async function leerCopiaDeArchivo(archivo: File, nombre: string): Promise<CopiaLeida> {
  let json: unknown;
  try {
    json = JSON.parse(await archivo.text());
  } catch {
    return { ok: false, error: 'El archivo no se puede leer o no es un JSON válido.' };
  }
  const v = validarCopia(json, VERSION_ESQUEMA);
  if (!v.ok) return v;
  return { ok: true, copia: v.copia, resumen: resumenCopia(v.copia), nombreArchivo: nombre };
}

/** Abre el selector de archivos y valida la copia elegida. null si se cancela. */
export async function elegirCopia(): Promise<CopiaLeida | null> {
  const r = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (r.canceled) return null;
  const asset = r.assets[0];
  return leerCopiaDeArchivo(new File(asset.uri), asset.name);
}

/** Guarda los datos actuales (para poder deshacer) y restaura la copia. */
export async function restaurarCopia(db: SQLiteDatabase, copia: CopiaSeguridad) {
  await escribir(new File(Paths.document, ARCHIVO_ANTES_DE_RESTAURAR), await generarCopia(db));
  await restaurarTablas(db, copia, { marcarComoUltimaCopia: true });
  // Después de la BD: si la transacción falla, las fotos actuales siguen intactas.
  await reemplazarFotos(copia.archivos);
}

/** Copia guardada automáticamente antes de la última restauración, si existe. */
export async function copiaAnteriorARestauracion(): Promise<CopiaLeida | null> {
  const archivo = new File(Paths.document, ARCHIVO_ANTES_DE_RESTAURAR);
  if (!archivo.exists) return null;
  return leerCopiaDeArchivo(archivo, ARCHIVO_ANTES_DE_RESTAURAR);
}

/** Deshace la última restauración volviendo a los datos que había antes. */
export async function deshacerRestauracion(db: SQLiteDatabase): Promise<boolean> {
  const anterior = await copiaAnteriorARestauracion();
  if (!anterior?.ok) return false;
  // Sin marcar: se recuperan también los ajustes de entonces (incluida la fecha de la última copia real).
  await restaurarTablas(db, anterior.copia, { marcarComoUltimaCopia: false });
  await reemplazarFotos(anterior.copia.archivos);
  new File(Paths.document, ARCHIVO_ANTES_DE_RESTAURAR).delete();
  return true;
}
