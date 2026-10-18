/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  cajasNecesarias,
  capacidad,
  describirCajas,
  describirEncajado,
  encajadoAColumnas,
  encajadoAFormulario,
  encajadoDesdeColumnas,
  explicarCapacidad,
  validarFormularioEncajado,
  type FormularioEncajado,
} from '../encajado.ts';
import type { Encajado } from '../tipos.ts';

const separadores: Encajado = { tipo: 'separadores', pisos: 16, ladoA: 7, ladoB: 7, conTapa: false };
// Ejemplo de la empresa: 16 separadores con tapa → 15 pisos útiles
const separadoresConTapa: Encajado = { ...separadores, conTapa: true };
// Ejemplo de la empresa: 4 peines, 5 largos, 1 placa por alojamiento
const peines: Encajado = { tipo: 'peines', pisos: 1, peines: 4, largos: 5, porAlojamiento: 1, conTapa: false };

const formulario = (parcial: Partial<FormularioEncajado>): FormularioEncajado => ({
  ...encajadoAFormulario(null),
  ...parcial,
});

test('capacidad por separadores sin tapa: separadores × lado × lado', () => {
  assert.deepEqual(capacidad(separadores), { pisosUtiles: 16, porPiso: 49, porCaja: 784 });
});

test('capacidad por separadores con tapa: un separador menos', () => {
  assert.deepEqual(capacidad(separadoresConTapa), { pisosUtiles: 15, porPiso: 49, porCaja: 735 });
});

test('capacidad por peines: (peines + 1) × (largos − 1) × por alojamiento × pisos', () => {
  assert.deepEqual(capacidad(peines), { pisosUtiles: 1, porPiso: 20, porCaja: 20, filas: 5, alojamientos: 4 });
  assert.equal(capacidad({ ...peines, porAlojamiento: 2 }).porCaja, 40);
  assert.equal(capacidad({ ...peines, pisos: 2 }).porCaja, 40);
  assert.equal(capacidad({ ...peines, pisos: 2, porAlojamiento: 2 }).porCaja, 80);
});

test('en peines la tapa no quita piso', () => {
  assert.equal(capacidad({ ...peines, conTapa: true }).porCaja, capacidad(peines).porCaja);
  assert.equal(capacidad({ ...peines, pisos: 2, conTapa: true }).porCaja, 40);
});

test('cajas necesarias', () => {
  assert.deepEqual(cajasNecesarias(500, 48), { cajas: 11, llenas: 10, enUltima: 20 });
  assert.deepEqual(cajasNecesarias(480, 48), { cajas: 10, llenas: 10, enUltima: 0 });
  assert.deepEqual(cajasNecesarias(20, 48), { cajas: 1, llenas: 0, enUltima: 20 });
  assert.deepEqual(cajasNecesarias(0, 48), { cajas: 0, llenas: 0, enUltima: 0 });
  assert.deepEqual(cajasNecesarias(10, 0), { cajas: 0, llenas: 0, enUltima: 0 });
});

test('describir cajas', () => {
  const de40: Encajado = { ...peines, porAlojamiento: 2 };
  assert.equal(describirCajas(500, de40), '13 cajas (12 llenas + 1 con 20 placas)');
  assert.equal(describirCajas(400, de40), '10 cajas llenas');
  assert.equal(describirCajas(40, de40), '1 caja llena');
  assert.equal(describirCajas(20, de40), '1 caja con 20 placas');
  assert.equal(describirCajas(60, de40), '2 cajas (1 llena + 1 con 20 placas)');
  assert.equal(describirCajas(1470, separadoresConTapa), '2 cajas llenas');
  assert.equal(describirCajas(500, null), null);
});

test('descripción y explicación', () => {
  assert.equal(describirEncajado(separadoresConTapa), 'Separadores · 16 separadores · con tapa · 7 × 7');
  assert.equal(describirEncajado(peines), 'Peines · 1 piso · 4 peines · 5 largos · 1 por alojamiento · sin tapa');
  assert.equal(describirEncajado(null), 'Sin definir');
  assert.equal(explicarCapacidad(separadores), '7 × 7 = 49 por piso × 16 pisos = 784 placas por caja');
  assert.equal(
    explicarCapacidad(separadoresConTapa),
    '7 × 7 = 49 por piso × 15 pisos útiles (16 separadores − 1 de tapa) = 735 placas por caja',
  );
  assert.equal(
    explicarCapacidad(peines),
    '5 filas (4 peines + 1) × 4 alojamientos (5 largos − 1) × 1 = 20 placas por caja',
  );
});

test('ida y vuelta columnas <-> encajado', () => {
  for (const e of [separadores, separadoresConTapa, peines, { ...peines, conTapa: true }, null]) {
    assert.deepEqual(encajadoDesdeColumnas(encajadoAColumnas(e)), e);
  }
  const c = encajadoAColumnas(separadoresConTapa);
  assert.equal(c.encajado_con_tapa, 1);
  assert.equal(c.encajado_peines, null);
  assert.equal(c.encajado_por_alojamiento, null);
});

test('columnas incompletas = sin encajado', () => {
  assert.equal(encajadoDesdeColumnas({ ...encajadoAColumnas(separadores), encajado_lado_b: null }), null);
  assert.equal(encajadoDesdeColumnas({ ...encajadoAColumnas(separadores), encajado_con_tapa: null }), null);
});

test('formulario: válido', () => {
  assert.deepEqual(
    validarFormularioEncajado(formulario({ tipo: 'separadores', pisos: '16', ladoA: '7', ladoB: ' 7 ', conTapa: true })),
    { ok: true, encajado: separadoresConTapa },
  );
  assert.deepEqual(
    validarFormularioEncajado(
      formulario({ tipo: 'peines', pisos: '1', peines: '4', largos: '5', porAlojamiento: '1', conTapa: false }),
    ),
    { ok: true, encajado: peines },
  );
  assert.deepEqual(validarFormularioEncajado(formulario({ tipo: null, pisos: 'x' })), { ok: true, encajado: null });
});

test('formulario: la tapa es obligatoria', () => {
  const r = validarFormularioEncajado(formulario({ tipo: 'separadores', pisos: '16', ladoA: '7', ladoB: '7' }));
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /tapa/);
  assert.equal(
    validarFormularioEncajado(formulario({ tipo: 'peines', pisos: '1', peines: '4', largos: '5' })).ok,
    false,
  );
});

test('formulario: inválido', () => {
  const malos: Partial<FormularioEncajado>[] = [
    { tipo: 'separadores', pisos: '', ladoA: '7', ladoB: '7', conTapa: false },
    { tipo: 'separadores', pisos: '16', ladoA: '7', ladoB: '', conTapa: false },
    { tipo: 'separadores', pisos: '16', ladoA: '0', ladoB: '7', conTapa: false },
    { tipo: 'separadores', pisos: '2,5', ladoA: '7', ladoB: '7', conTapa: false },
    { tipo: 'separadores', pisos: '1', ladoA: '7', ladoB: '7', conTapa: true }, // la tapa se come el único piso
    { tipo: 'peines', pisos: '1', peines: '', largos: '5', conTapa: false },
    { tipo: 'peines', pisos: '1', peines: '4', largos: '1', conTapa: false }, // sin alojamientos
    { tipo: 'peines', pisos: '1', peines: '4', largos: '5', porAlojamiento: '', conTapa: false },
  ];
  for (const m of malos) assert.equal(validarFormularioEncajado(formulario(m)).ok, false, JSON.stringify(m));
  // 1 separador sin tapa sí es válido
  assert.equal(
    validarFormularioEncajado(formulario({ tipo: 'separadores', pisos: '1', ladoA: '7', ladoB: '7', conTapa: false })).ok,
    true,
  );
});

test('formulario desde encajado', () => {
  assert.equal(encajadoAFormulario(null).porAlojamiento, '1');
  assert.equal(encajadoAFormulario(null).conTapa, null);
  for (const e of [separadores, separadoresConTapa, peines]) {
    assert.deepEqual(validarFormularioEncajado(encajadoAFormulario(e)), { ok: true, encajado: e });
  }
});
