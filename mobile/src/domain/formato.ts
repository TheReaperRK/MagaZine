// Utilidades de formato y parseo de números para la interfaz.

/** "750" -> "12 h 30 min"; "5.4" -> "5,4 min". */
export function formatearMinutos(minutos: number): string {
  if (!Number.isFinite(minutos) || minutos <= 0) return '0 min';
  if (minutos < 60) return `${redondear(minutos, 1).toLocaleString('es-ES')} min`;
  const totalRedondeado = Math.round(minutos);
  const horas = Math.floor(totalRedondeado / 60);
  const resto = totalRedondeado % 60;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

/** Convierte minutos en jornadas laborales de `horasJornada` horas. */
export function aJornadas(minutos: number, horasJornada: number): number {
  if (horasJornada <= 0) return 0;
  return minutos / (horasJornada * 60);
}

export function formatearJornadas(minutos: number, horasJornada: number): string {
  const jornadas = redondear(aJornadas(minutos, horasJornada), 1);
  return `${jornadas.toLocaleString('es-ES')} jornadas de ${horasJornada} h`;
}

/** "1,7 jornadas" con jornadas de `minutosJornada` minutos (p. ej. la media del horario real). */
export function formatearJornadasDeMinutos(minutos: number, minutosJornada: number): string {
  if (minutosJornada <= 0) return '— jornadas';
  const jornadas = redondear(minutos / minutosJornada, 1);
  return `${jornadas.toLocaleString('es-ES')} ${jornadas === 1 ? 'jornada' : 'jornadas'}`;
}

export function formatearPorcentaje(fraccion: number): string {
  return `${Math.round(fraccion * 100)} %`;
}

/** Acepta coma o punto decimal. Devuelve null si no es un número válido. */
export function parsearNumero(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.');
  if (limpio === '') return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}

export function parsearEntero(texto: string): number | null {
  const n = parsearNumero(texto);
  return n !== null && Number.isInteger(n) ? n : null;
}

export function redondear(valor: number, decimales: number): number {
  const f = 10 ** decimales;
  return Math.round(valor * f) / f;
}
