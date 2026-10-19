// Horario laboral y cálculo de tiempo de trabajo sobre el calendario.
// Documentado en docs/REGLAS_NEGOCIO.md (sección Planificación por calendario).
//
// Las horas se guardan como minutos desde medianoche (7:00 = 420). Las fechas son
// siempre hora LOCAL del dispositivo.

/** Índice = Date.getDay(): 0 domingo, 1 lunes … 6 sábado. */
export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Jornada = {
  inicio: number;
  fin: number;
  /** Hora a la que empieza el descanso. */
  descansoInicio: number;
  descansoMinutos: number;
};

/** 7 posiciones (domingo..sábado). null = no laborable. */
export type Horario = (Jornada | null)[];

const LUNES_A_JUEVES: Jornada = { inicio: 7 * 60, fin: 15 * 60, descansoInicio: 10 * 60, descansoMinutos: 20 };
const VIERNES: Jornada = { inicio: 7 * 60, fin: 14 * 60, descansoInicio: 10 * 60, descansoMinutos: 20 };

/** L–J 7:00–15:00, V 7:00–14:00, 20 min de descanso a las 10:00. Sábado y domingo no laborables. */
export const HORARIO_POR_DEFECTO: Horario = [null, LUNES_A_JUEVES, LUNES_A_JUEVES, LUNES_A_JUEVES, LUNES_A_JUEVES, VIERNES, null];

export const NOMBRES_DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const NOMBRES_MES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

// --- Horas ---------------------------------------------------------------------

/** "7:00" / "07:05" → 420 / 425. null si no es válida. */
export function parsearHora(texto: string): number | null {
  const m = texto.trim().match(/^(\d{1,2})[:.h](\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** 420 → "7:00". */
export function formatearHora(minutosDelDia: number): string {
  const total = Math.round(minutosDelDia);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function formatearHoraDe(fecha: Date): string {
  return formatearHora(fecha.getHours() * 60 + fecha.getMinutes());
}

/** "jueves 24 de octubre". */
export function formatearDia(fecha: Date): string {
  return `${NOMBRES_DIA[fecha.getDay()]} ${fecha.getDate()} de ${NOMBRES_MES[fecha.getMonth()]}`;
}

// --- Jornadas ------------------------------------------------------------------

/** Tramos de trabajo del día [desde, hasta) en minutos del día, quitando el descanso. */
export function tramosDeJornada(j: Jornada): [number, number][] {
  const dIni = Math.max(j.inicio, Math.min(j.descansoInicio, j.fin));
  const dFin = Math.min(j.fin, dIni + j.descansoMinutos);
  const tramos: [number, number][] = [];
  if (dIni > j.inicio) tramos.push([j.inicio, dIni]);
  if (j.fin > dFin) tramos.push([dFin, j.fin]);
  return tramos;
}

export function minutosEfectivos(j: Jornada): number {
  return tramosDeJornada(j).reduce((t, [a, b]) => t + (b - a), 0);
}

/** Minutos efectivos medios de un día laborable del horario (0 si no hay días laborables). */
export function minutosMediosJornada(h: Horario): number {
  const laborables = h.filter((j): j is Jornada => j !== null).map(minutosEfectivos).filter((m) => m > 0);
  return laborables.length > 0 ? laborables.reduce((t, m) => t + m, 0) / laborables.length : 0;
}

export function validarJornada(j: Jornada): string | null {
  if (j.fin <= j.inicio) return 'La hora de salida debe ser posterior a la de entrada.';
  if (j.descansoMinutos < 0) return 'El descanso no puede ser negativo.';
  if (j.descansoMinutos > 0 && (j.descansoInicio < j.inicio || j.descansoInicio + j.descansoMinutos > j.fin)) {
    return 'El descanso debe estar dentro de la jornada.';
  }
  return null;
}

/** Lee un horario guardado (JSON). Si no es válido, devuelve el horario por defecto. */
export function horarioDesdeJson(texto: string | null): Horario {
  if (!texto) return HORARIO_POR_DEFECTO;
  try {
    const h = JSON.parse(texto);
    if (!Array.isArray(h) || h.length !== 7) return HORARIO_POR_DEFECTO;
    const ok = h.every(
      (j) =>
        j === null ||
        (typeof j === 'object' &&
          ['inicio', 'fin', 'descansoInicio', 'descansoMinutos'].every((k) => Number.isFinite(j[k])) &&
          validarJornada(j) === null),
    );
    return ok ? (h as Horario) : HORARIO_POR_DEFECTO;
  } catch {
    return HORARIO_POR_DEFECTO;
  }
}

// --- Calendario ----------------------------------------------------------------

const DIA_MS = 24 * 60 * 60 * 1000;
/** Límite de búsqueda hacia delante (por si el horario no tiene ningún día laborable). */
const MAX_DIAS = 3 * 366;

/** Medianoche (local) del día de `fecha`. */
export function inicioDelDia(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

export function mismoDia(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Fecha local del día `dia` a los `minutos` del día (gestiona bien los cambios de hora). */
function enMinuto(dia: Date, minutos: number): Date {
  return new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 0, minutos);
}

function siguienteDia(dia: Date): Date {
  return new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + 1);
}

export function jornadaDe(fecha: Date, h: Horario): Jornada | null {
  return h[fecha.getDay()] ?? null;
}

/** Minutos de trabajo entre dos instantes según el horario. */
export function minutosTrabajablesEntre(desde: Date, hasta: Date, h: Horario): number {
  if (hasta <= desde) return 0;
  let total = 0;
  for (let dia = inicioDelDia(desde), n = 0; dia <= hasta && n < MAX_DIAS; dia = siguienteDia(dia), n++) {
    const j = jornadaDe(dia, h);
    if (!j) continue;
    for (const [a, b] of tramosDeJornada(j)) {
      const ini = Math.max(enMinuto(dia, a).getTime(), desde.getTime());
      const fin = Math.min(enMinuto(dia, b).getTime(), hasta.getTime());
      if (fin > ini) total += (fin - ini) / 60000;
    }
  }
  return total;
}

/**
 * Instante en el que se habrán trabajado `minutos` contando desde `desde`.
 * Con 0 minutos devuelve `desde`. null si no se alcanza (horario sin días laborables).
 */
export function instanteTrasMinutos(desde: Date, minutos: number, h: Horario): Date | null {
  if (minutos <= 0) return desde;
  let restante = minutos;
  for (let dia = inicioDelDia(desde), n = 0; n < MAX_DIAS; dia = siguienteDia(dia), n++) {
    const j = jornadaDe(dia, h);
    if (!j) continue;
    for (const [a, b] of tramosDeJornada(j)) {
      const ini = Math.max(enMinuto(dia, a).getTime(), desde.getTime());
      const fin = enMinuto(dia, b).getTime();
      if (fin <= ini) continue;
      const disponibles = (fin - ini) / 60000;
      if (restante <= disponibles) return new Date(ini + restante * 60000);
      restante -= disponibles;
    }
  }
  return null;
}

/**
 * Horas que se pueden elegir un día como momento de entrega: cada hora en punto dentro
 * de la jornada (sin la de entrada) y la hora de salida, solo las posteriores a `ahora`.
 */
export function horasElegibles(dia: Date, h: Horario, ahora: Date): Date[] {
  const j = jornadaDe(dia, h);
  if (!j) return [];
  const horas: Date[] = [];
  for (let m = Math.floor(j.inicio / 60) * 60 + 60; m < j.fin; m += 60) horas.push(enMinuto(dia, m));
  horas.push(enMinuto(dia, j.fin));
  return horas.filter((x) => x > ahora);
}

/** ¿Estamos ahora mismo trabajando (dentro de un tramo, no en el descanso)? */
export function enJornada(ahora: Date, h: Horario): boolean {
  const j = jornadaDe(ahora, h);
  if (!j) return false;
  const m = ahora.getHours() * 60 + ahora.getMinutes() + ahora.getSeconds() / 60;
  return tramosDeJornada(j).some(([a, b]) => m >= a && m < b);
}

/** Días entre dos fechas (por calendario, ignorando la hora). */
export function diasEntre(a: Date, b: Date): number {
  return Math.round((inicioDelDia(b).getTime() - inicioDelDia(a).getTime()) / DIA_MS);
}
