/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { interpretarNombre, parsearFilas } from '../importacion.ts';

test('formato texto libre (ejemplo de la empresa)', () => {
  const r = parsearFilas([
    ['Puntear electrolítico; 10 placas = 54 min'],
    ['Soldar electrolítico, 10 placas = 30 min'],
    ['Cortar pata electrolítico; 10 placas = 5 min'],
  ]);
  assert.deepEqual(r.errores, []);
  assert.equal(r.pasos.length, 3);
  assert.deepEqual(r.pasos[0], {
    orden: 1,
    nombre: 'Puntear electrolítico',
    tipo: 'punteado',
    componente: 'electrolítico',
    loteReferencia: 10,
    minutosLote: 54,
  });
  assert.equal(r.pasos[2].tipo, 'corte');
  assert.equal(r.pasos[2].componente, 'pata electrolítico');
});

test('formato tabla con cabeceras', () => {
  const r = parsearFilas([
    ['Placa XYZ-01'],
    [],
    ['Paso', 'Placas', 'Minutos'],
    ['Puntear electrolítico', 10, 54],
    ['Soldar electrolítico', '10', '30,5'],
    [],
    ['Sin tiempo', 10, ''],
  ]);
  assert.equal(r.pasos.length, 2);
  assert.equal(r.pasos[1].minutosLote, 30.5);
  assert.deepEqual(r.errores, [{ fila: 7, mensaje: 'Minutos no válidos en "Sin tiempo".' }]);
});

test('fila no reconocida', () => {
  const r = parsearFilas([['hola mundo']]);
  assert.equal(r.pasos.length, 0);
  assert.equal(r.errores[0].fila, 1);
});

test('interpretar nombre', () => {
  assert.deepEqual(interpretarNombre('Soldar'), { tipo: 'soldadura', componente: null });
  assert.deepEqual(interpretarNombre('Embalar caja'), { tipo: 'otro', componente: null });
});
