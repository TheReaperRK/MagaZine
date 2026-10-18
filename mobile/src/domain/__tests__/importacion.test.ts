/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { convertirImportados, interpretarNombre, parsearFilas } from '../importacion.ts';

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
    unidad: 'placas',
    placasPorPanel: null,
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

test('texto libre por paneles (ejemplo de la empresa)', () => {
  const r = parsearFilas([
    ['Soldar electrolítico; 50 paneles (12 placas x panel) = 60 min'],
    ['Puntear; 20 paneles = 30 min'],
    ['Cortar; 1 panel (12 placas por panel) = 2 min'],
  ]);
  assert.deepEqual(r.errores, []);
  assert.deepEqual(
    r.pasos.map((p) => [p.loteReferencia, p.unidad, p.placasPorPanel, p.minutosLote]),
    [
      [50, 'paneles', 12, 60],
      [20, 'paneles', null, 30],
      [1, 'paneles', 12, 2],
    ],
  );
});

test('tabla con columna de paneles y de placas por panel', () => {
  const r = parsearFilas([
    ['Paso', 'Paneles', 'Placas por panel', 'Minutos'],
    ['Soldar', 50, 12, 60],
  ]);
  assert.deepEqual(r.errores, []);
  assert.equal(r.pasos[0].unidad, 'paneles');
  assert.equal(r.pasos[0].loteReferencia, 50);
  assert.equal(r.pasos[0].placasPorPanel, 12);
});

test('convertir importados a placas', () => {
  const { pasos } = parsearFilas([
    ['Soldar; 50 paneles (12 placas x panel) = 60 min'],
    ['Cortar; 10 placas = 5 min'],
  ]);
  // La placa aún no tiene placas por panel: se toman del Excel
  const r = convertirImportados(pasos, null);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.placasPorPanel, 12);
    assert.deepEqual(
      r.pasos.map((p) => [p.loteReferencia, p.panelesReferencia]),
      [
        [600, 50],
        [10, null],
      ],
    );
  }
  // Contradicción con la placa
  assert.equal(convertirImportados(pasos, 10).ok, false);
  // Paneles sin saber cuántas placas lleva un panel
  const sinDato = parsearFilas([['Puntear; 20 paneles = 30 min']]).pasos;
  assert.equal(convertirImportados(sinDato, null).ok, false);
  const conPlaca = convertirImportados(sinDato, 12);
  assert.equal(conPlaca.ok && conPlaca.pasos[0].loteReferencia, 240);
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
