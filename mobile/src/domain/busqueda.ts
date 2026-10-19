// Búsqueda de placas y pedidos por texto: sin distinguir mayúsculas ni tildes,
// y cada palabra buscada tiene que aparecer en alguno de los campos.

const SIN_TILDE: Record<string, string> = {
  á: 'a', à: 'a', ä: 'a', â: 'a',
  é: 'e', è: 'e', ë: 'e', ê: 'e',
  í: 'i', ì: 'i', ï: 'i', î: 'i',
  ó: 'o', ò: 'o', ö: 'o', ô: 'o',
  ú: 'u', ù: 'u', ü: 'u', û: 'u',
  ñ: 'n', ç: 'c',
};

/** Minúsculas y sin tildes (sin depender de String.normalize, que no siempre está en Hermes). */
export function normalizar(texto: string): string {
  return texto.toLowerCase().replace(/[áàäâéèëêíìïîóòöôúùüûñç]/g, (c) => SIN_TILDE[c] ?? c);
}

/** ¿Todas las palabras de `busqueda` aparecen en alguno de los `campos`? Búsqueda vacía = todo coincide. */
export function coincide(busqueda: string, campos: (string | number | null | undefined)[]): boolean {
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const texto = normalizar(campos.filter((c) => c !== null && c !== undefined).join(' '));
  return palabras.every((p) => texto.includes(p));
}
