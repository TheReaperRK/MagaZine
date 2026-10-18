// Fotos de placas y encajado: hacer/elegir, reducir, guardar y borrar.
//
// Se guardan en <documentos de la app>/fotos/ y en la BD solo el NOMBRE del archivo:
// en iOS la ruta absoluta de la app cambia entre actualizaciones, así que nunca
// se guarda la ruta completa.

import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { NOMBRE_ARCHIVO_SEGURO } from '@/domain/copiaSeguridad';

/** Ancho máximo: suficiente para ver detalles y mantiene la copia de seguridad pequeña (~150 KB/foto). */
const ANCHO_MAXIMO = 1280;
const CALIDAD_JPEG = 0.7;

export type OrigenFoto = 'camara' | 'galeria';

export type ResultadoFoto = { ok: true; nombre: string } | { ok: false; error: string } | null;

function directorio(): Directory {
  const dir = new Directory(Paths.document, 'fotos');
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  return dir;
}

function nuevoNombre(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
}

/** URI para mostrar una foto con <Image>. */
export function uriFoto(nombre: string): string {
  return new File(directorio(), nombre).uri;
}

/**
 * Abre la cámara o la galería, reduce la imagen y la guarda en la carpeta de fotos.
 * Devuelve null si el usuario cancela.
 */
export async function obtenerFoto(origen: OrigenFoto): Promise<ResultadoFoto> {
  const permiso =
    origen === 'camara'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permiso.granted) {
    return {
      ok: false,
      error:
        origen === 'camara'
          ? 'Sin permiso para usar la cámara. Actívalo en Ajustes del iPhone.'
          : 'Sin permiso para acceder a las fotos. Actívalo en Ajustes del iPhone.',
    };
  }

  const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const r =
    origen === 'camara'
      ? await ImagePicker.launchCameraAsync(opciones)
      : await ImagePicker.launchImageLibraryAsync(opciones);
  if (r.canceled || !r.assets?.[0]) return null;
  const asset = r.assets[0];

  const contexto = ImageManipulator.manipulate(asset.uri);
  if (asset.width > ANCHO_MAXIMO) contexto.resize({ width: ANCHO_MAXIMO });
  const imagen = await contexto.renderAsync();
  const reducida = await imagen.saveAsync({ format: SaveFormat.JPEG, compress: CALIDAD_JPEG });

  const nombre = nuevoNombre();
  await new File(reducida.uri).copy(new File(directorio(), nombre));
  return { ok: true, nombre };
}

/** Borra una foto. No falla si ya no existe. */
export function borrarFoto(nombre: string | null) {
  if (!nombre || !NOMBRE_ARCHIVO_SEGURO.test(nombre)) return;
  const archivo = new File(directorio(), nombre);
  if (archivo.exists) archivo.delete();
}

/** Lee varias fotos en base64 (para la copia de seguridad). Ignora las que no existan. */
export async function leerFotosBase64(nombres: string[]): Promise<Record<string, string>> {
  const resultado: Record<string, string> = {};
  for (const nombre of nombres) {
    if (!NOMBRE_ARCHIVO_SEGURO.test(nombre)) continue;
    const archivo = new File(directorio(), nombre);
    if (archivo.exists) resultado[nombre] = await archivo.base64();
  }
  return resultado;
}

/**
 * Sustituye todas las fotos por las de la copia. Los nombres ya vienen validados
 * (validarCopia), pero se comprueban otra vez antes de escribir en disco.
 */
export async function reemplazarFotos(archivos: Record<string, string>) {
  const dir = directorio();
  for (const entrada of dir.list()) {
    if (entrada instanceof File) entrada.delete();
  }
  for (const [nombre, base64] of Object.entries(archivos)) {
    if (!NOMBRE_ARCHIVO_SEGURO.test(nombre)) continue;
    const archivo = new File(dir, nombre);
    archivo.create({ overwrite: true });
    await archivo.write(base64, { encoding: 'base64' });
  }
}
