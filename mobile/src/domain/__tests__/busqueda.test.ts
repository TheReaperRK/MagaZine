/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { coincide, normalizar } from '../busqueda.ts';

test('normalizar quita mayúsculas y tildes', () => {
  assert.equal(normalizar('Electrolítico PEQUEÑO'), 'electrolitico pequeno');
});

test('coincide: cada palabra en algún campo, sin tildes ni mayúsculas', () => {
  const campos = ['PED-031', 'Fuentes Martínez', 'PL-0001', 'Placa fuente 24V', null];
  assert.ok(coincide('', campos));
  assert.ok(coincide('   ', campos));
  assert.ok(coincide('martinez', campos));
  assert.ok(coincide('ped-031 24v', campos));
  assert.ok(coincide('FUENTE', campos));
  assert.ok(!coincide('martinez 12v', campos));
  assert.ok(!coincide('pl-0002', campos));
  assert.ok(coincide('5000', ['PED', 5000]));
});
