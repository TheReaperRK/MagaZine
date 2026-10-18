// Selección y lectura de un archivo Excel desde el dispositivo.
// La interpretación de las filas está en src/domain/importacion.ts.

import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as XLSX from 'xlsx';

import { parsearFilas, type ResultadoImportacion } from '@/domain/importacion';

const TIPOS_EXCEL = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-excel', // .xls
  'text/csv',
  'text/comma-separated-values',
];

export type ExcelLeido = ResultadoImportacion & { nombreArchivo: string; hoja: string };

/** Abre el selector de archivos. Devuelve null si el usuario cancela. */
export async function elegirYLeerExcel(): Promise<ExcelLeido | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: TIPOS_EXCEL, copyToCacheDirectory: true });
  if (r.canceled) return null;
  const asset = r.assets[0];
  const base64 = await new File(asset.uri).base64();
  const libro = XLSX.read(base64, { type: 'base64' });
  // De momento solo la primera hoja (ver docs/IMPORTACION_EXCEL.md).
  const hoja = libro.SheetNames[0];
  const filas = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(libro.Sheets[hoja], {
    header: 1,
    blankrows: true,
    defval: null,
  });
  return { ...parsearFilas(filas), nombreArchivo: asset.name, hoja };
}
