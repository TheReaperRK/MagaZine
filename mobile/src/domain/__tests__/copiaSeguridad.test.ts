/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  crearCopia,
  necesitaCopia,
  nombreArchivoCopia,
  resumenCopia,
  validarCopia,
  type TablasCopia,
} from '../copiaSeguridad.ts';

function tablasEjemplo(): TablasCopia {
  return {
    placas: [{ id: 1, codigo: 'PL-1', nombre: 'Fuente', descripcion: null, creado_en: '2026-10-18 10:00:00' }],
    pasos_placa: [
      {
        id: 1,
        placa_id: 1,
        orden: 1,
        nombre: 'Puntear electrolítico',
        tipo: 'punteado',
        componente: 'electrolítico',
        lote_referencia: 10,
        minutos_lote: 54,
      },
    ],
    pedidos: [
      {
        id: 7,
        placa_id: 1,
        referencia: 'PED-1',
        cliente: null,
        cantidad: 500,
        fecha_objetivo: null,
        estado: 'en_curso',
        notas: null,
        creado_en: '2026-10-18 10:05:00',
      },
    ],
    pasos_pedido: [
      {
        id: 3,
        pedido_id: 7,
        paso_placa_id: null,
        orden: 1,
        nombre: 'Puntear electrolítico',
        tipo: 'punteado',
        componente: null,
        lote_referencia: 10,
        minutos_lote: 54,
      },
    ],
    registros_progreso: [
      { id: 1, paso_pedido_id: 3, cantidad: 100, fecha: '2026-10-18 11:00:00', nota: null, origen: 'manual' },
    ],
    entregas: [{ id: 1, pedido_id: 7, cantidad: 50, fecha: '2026-10-18 12:00:00', nota: 'Albarán 12' }],
    ajustes: [{ clave: 'horas_jornada', valor: '8' }],
  };
}

const meta = { versionEsquema: 1, versionApp: '0.1.0', ahora: new Date('2026-10-18T10:00:00Z') };

/** Simula guardar y leer el archivo. */
const idaYVuelta = (v: unknown) => JSON.parse(JSON.stringify(v));

test('una copia recién creada es válida tras pasar por JSON', () => {
  const r = validarCopia(idaYVuelta(crearCopia(tablasEjemplo(), meta)), 1);
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(resumenCopia(r.copia), { placas: 1, pedidos: 1, registros: 1, entregas: 1 });
});

test('rechaza archivos que no son copias', () => {
  assert.equal(validarCopia(null, 1).ok, false);
  assert.equal(validarCopia({ app: 'otra' }, 1).ok, false);
  assert.equal(validarCopia([1, 2], 1).ok, false);
});

test('rechaza copias de versiones más nuevas o antiguas', () => {
  const copia = idaYVuelta(crearCopia(tablasEjemplo(), { ...meta, versionEsquema: 2 }));
  const r = validarCopia(copia, 1);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /más nueva/);
  assert.equal(validarCopia(idaYVuelta(crearCopia(tablasEjemplo(), meta)), 2).ok, false);
});

test('detecta tablas o columnas que faltan', () => {
  const sinTabla = idaYVuelta(crearCopia(tablasEjemplo(), meta));
  delete sinTabla.tablas.entregas;
  assert.equal(validarCopia(sinTabla, 1).ok, false);

  const sinColumna = idaYVuelta(crearCopia(tablasEjemplo(), meta));
  delete sinColumna.tablas.pedidos[0].cantidad;
  const r = validarCopia(sinColumna, 1);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /cantidad/);
});

test('detecta tipos y valores no válidos', () => {
  const t1 = tablasEjemplo();
  t1.pedidos[0].cantidad = '500';
  assert.equal(validarCopia(idaYVuelta(crearCopia(t1, meta)), 1).ok, false);

  const t2 = tablasEjemplo();
  t2.pedidos[0].estado = 'perdido';
  assert.equal(validarCopia(idaYVuelta(crearCopia(t2, meta)), 1).ok, false);
});

test('detecta referencias rotas e ids repetidos', () => {
  const t1 = tablasEjemplo();
  t1.registros_progreso[0].paso_pedido_id = 99;
  const r = validarCopia(idaYVuelta(crearCopia(t1, meta)), 1);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /no existe/);

  const t2 = tablasEjemplo();
  t2.entregas.push({ ...t2.entregas[0] });
  assert.equal(validarCopia(idaYVuelta(crearCopia(t2, meta)), 1).ok, false);

  const t3 = tablasEjemplo();
  t3.placas.push({ ...t3.placas[0], id: 2 });
  assert.equal(validarCopia(idaYVuelta(crearCopia(t3, meta)), 1).ok, false);
});

test('copia vacía es válida', () => {
  const vacias = Object.fromEntries(Object.keys(tablasEjemplo()).map((k) => [k, []]));
  assert.equal(validarCopia(idaYVuelta(crearCopia(vacias, meta)), 1).ok, true);
});

test('nombre de archivo', () => {
  assert.equal(nombreArchivoCopia(new Date(2026, 9, 18, 9, 5)), 'magazine-copia-2026-10-18-0905.json');
});

test('recordatorio de copia', () => {
  const ahora = new Date('2026-10-18T10:00:00Z');
  assert.equal(necesitaCopia(null, false, ahora), false);
  assert.equal(necesitaCopia(null, true, ahora), true);
  assert.equal(necesitaCopia('2026-10-15T10:00:00Z', true, ahora), false);
  assert.equal(necesitaCopia('2026-10-01T10:00:00Z', true, ahora), true);
});
