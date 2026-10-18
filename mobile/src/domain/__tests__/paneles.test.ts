/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { minutosPorUnidad } from '../calculos.ts';
import {
  describirTiempoPaso,
  formatearPaneles,
  formatearPlacas,
  loteEnPlacas,
  panelesDePlacas,
  placasDePaneles,
  tiempoEnPaneles,
} from '../paneles.ts';

test('ejemplo de la empresa: 50 paneles (12 placas x panel) = 60 min', () => {
  const lote = loteEnPlacas(50, 'paneles', 12);
  assert.equal(lote, 600);
  // 60 min / 600 placas = 0,1 min por placa
  assert.equal(minutosPorUnidad({ loteReferencia: lote!, minutosLote: 60 }), 0.1);
});

test('conversiones', () => {
  assert.equal(placasDePaneles(10, 12), 120);
  assert.equal(panelesDePlacas(120, 12), 10);
  assert.equal(panelesDePlacas(10, 0), 0);
  assert.equal(loteEnPlacas(10, 'placas', null), 10);
  assert.equal(loteEnPlacas(10, 'paneles', null), null);
});

test('tiempo de un paso en paneles (para editar pasos antiguos en placas)', () => {
  assert.deepEqual(tiempoEnPaneles({ loteReferencia: 600, minutosLote: 60, panelesReferencia: 50 }, 12), {
    paneles: 50,
    minutos: 60,
  });
  assert.deepEqual(tiempoEnPaneles({ loteReferencia: 24, minutosLote: 10, panelesReferencia: null }, 12), {
    paneles: 2,
    minutos: 10,
  });
  // 10 placas = 54 min con panel de 12 → 1 panel = 64,8 min (mismo ritmo)
  assert.deepEqual(tiempoEnPaneles({ loteReferencia: 10, minutosLote: 54, panelesReferencia: null }, 12), {
    paneles: 1,
    minutos: 64.8,
  });
});

test('textos', () => {
  assert.equal(formatearPaneles(120, 12), '10 paneles');
  assert.equal(formatearPaneles(500, 12), '41,7 paneles');
  assert.equal(formatearPaneles(12, 12), '1 panel');
  assert.equal(formatearPlacas(500, 12), '500 placas (41,7 paneles)');
  assert.equal(formatearPlacas(500, null), '500 placas');
  assert.equal(
    describirTiempoPaso({ loteReferencia: 600, minutosLote: 60, panelesReferencia: 50 }),
    '50 paneles (600 placas) = 60 min',
  );
  assert.equal(describirTiempoPaso({ loteReferencia: 10, minutosLote: 5.5, panelesReferencia: null }), '10 placas = 5,5 min');
});
