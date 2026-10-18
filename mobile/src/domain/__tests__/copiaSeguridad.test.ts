/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  crearCopia,
  fotosReferenciadas,
  necesitaCopia,
  nombreArchivoCopia,
  resumenCopia,
  validarCopia,
  type TablasCopia,
} from '../copiaSeguridad.ts';

const VERSION = 5;

function tablasEjemplo(): TablasCopia {
  return {
    placas: [
      {
        id: 1,
        codigo: 'PL-1',
        nombre: 'Fuente',
        descripcion: null,
        creado_en: '2026-10-18 10:00:00',
        foto: 'placa-1.jpg',
        foto_encajado: null,
        encajado_tipo: 'peines',
        encajado_pisos: 2,
        encajado_peines: 4,
        encajado_largos: 5,
        encajado_lado_a: null,
        encajado_lado_b: null,
        encajado_por_alojamiento: 2,
        encajado_con_tapa: 1,
        placas_por_panel: 12,
      },
    ],
    pasos_placa: [
      {
        id: 1,
        placa_id: 1,
        orden: 1,
        nombre: 'Puntear electrolítico',
        tipo: 'punteado',
        componente: 'electrolítico',
        lote_referencia: 600,
        minutos_lote: 60,
        paneles_referencia: 50,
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

const meta = { versionEsquema: VERSION, versionApp: '0.3.0', ahora: new Date('2026-10-18T10:00:00Z') };
const fotos = { 'placa-1.jpg': 'aGVsbG8=' };

/** Simula guardar y leer el archivo. */
const idaYVuelta = (v: unknown) => JSON.parse(JSON.stringify(v));
const copiaEjemplo = (t = tablasEjemplo(), a: Record<string, string> = fotos) => idaYVuelta(crearCopia(t, a, meta));

test('una copia recién creada es válida tras pasar por JSON', () => {
  const r = validarCopia(copiaEjemplo(), VERSION);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.deepEqual(resumenCopia(r.copia), { placas: 1, pedidos: 1, registros: 1, entregas: 1, fotos: 1 });
    assert.deepEqual(r.copia.archivos, fotos);
  }
});

test('rechaza archivos que no son copias', () => {
  assert.equal(validarCopia(null, VERSION).ok, false);
  assert.equal(validarCopia({ app: 'otra' }, VERSION).ok, false);
  assert.equal(validarCopia([1, 2], VERSION).ok, false);
});

test('rechaza copias de versiones más nuevas', () => {
  const r = validarCopia(idaYVuelta(crearCopia(tablasEjemplo(), {}, { ...meta, versionEsquema: VERSION + 1 })), VERSION);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /más nueva/);
  const formatoNuevo = { ...copiaEjemplo(), formato: 99 };
  assert.equal(validarCopia(formatoNuevo, VERSION).ok, false);
});

test('convierte copias v1 (formato 1, sin fotos ni encajado)', () => {
  const t = tablasEjemplo();
  for (const p of t.placas) {
    for (const col of Object.keys(p).filter(
      (c) => c === 'foto' || c.startsWith('foto_') || c.startsWith('encajado_') || c === 'placas_por_panel',
    )) {
      delete p[col];
    }
  }
  for (const s of t.pasos_placa) delete s.paneles_referencia;
  const v1 = idaYVuelta({ ...crearCopia(t, {}, { ...meta, versionEsquema: 1 }), formato: 1 });
  delete v1.archivos;

  const r = validarCopia(v1, VERSION);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.copia.versionEsquema, VERSION);
    assert.deepEqual(r.copia.archivos, {});
    assert.equal(r.copia.tablas.placas[0].encajado_tipo, null);
    assert.equal(r.copia.tablas.placas[0].encajado_por_alojamiento, null);
    assert.equal(r.copia.tablas.placas[0].foto, null);
  }
});

test('convierte copias v2 (encajado sin datos de capacidad)', () => {
  const t = tablasEjemplo();
  for (const p of t.placas) {
    delete p.encajado_lado_a;
    delete p.encajado_lado_b;
    delete p.encajado_por_alojamiento;
    delete p.encajado_con_tapa;
    delete p.placas_por_panel;
  }
  for (const s of t.pasos_placa) delete s.paneles_referencia;
  const r = validarCopia(idaYVuelta(crearCopia(t, fotos, { ...meta, versionEsquema: 2 })), VERSION);
  assert.equal(r.ok, true);
  if (r.ok) {
    // Peines: 1 por alojamiento por defecto, como la migración v3 de la BD
    assert.equal(r.copia.tablas.placas[0].encajado_por_alojamiento, 1);
    assert.equal(r.copia.tablas.placas[0].encajado_lado_a, null);
    // y v3 → v4: peines sin tapa
    assert.equal(r.copia.tablas.placas[0].encajado_con_tapa, 0);
  }
});

test('convierte copias v3 (sin tapa registrada)', () => {
  const t = tablasEjemplo();
  t.placas.push({ ...t.placas[0], id: 2, codigo: 'PL-2', encajado_tipo: 'separadores', encajado_lado_a: 7, encajado_lado_b: 7 });
  for (const p of t.placas) {
    delete p.encajado_con_tapa;
    delete p.placas_por_panel;
  }
  for (const s of t.pasos_placa) delete s.paneles_referencia;
  const r = validarCopia(idaYVuelta(crearCopia(t, fotos, { ...meta, versionEsquema: 3 })), VERSION);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.copia.tablas.placas[0].encajado_con_tapa, 0); // peines
    assert.equal(r.copia.tablas.placas[1].encajado_con_tapa, null); // separadores: sin contestar
  }
});

test('convierte copias v4 (sin paneles)', () => {
  const t = tablasEjemplo();
  for (const p of t.placas) delete p.placas_por_panel;
  for (const s of t.pasos_placa) delete s.paneles_referencia;
  const r = validarCopia(idaYVuelta(crearCopia(t, fotos, { ...meta, versionEsquema: 4 })), VERSION);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.copia.tablas.placas[0].placas_por_panel, null);
    assert.equal(r.copia.tablas.pasos_placa[0].paneles_referencia, null);
  }
  const t2 = tablasEjemplo();
  t2.placas[0].placas_por_panel = 0;
  assert.equal(validarCopia(copiaEjemplo(t2), VERSION).ok, false);
});

test('la tapa solo admite 0, 1 o vacío', () => {
  const t = tablasEjemplo();
  t.placas[0].encajado_con_tapa = 2;
  assert.equal(validarCopia(copiaEjemplo(t), VERSION).ok, false);
});

test('detecta tablas o columnas que faltan', () => {
  const sinTabla = copiaEjemplo();
  delete sinTabla.tablas.entregas;
  assert.equal(validarCopia(sinTabla, VERSION).ok, false);

  const sinColumna = copiaEjemplo();
  delete sinColumna.tablas.pedidos[0].cantidad;
  const r = validarCopia(sinColumna, VERSION);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /cantidad/);
});

test('detecta tipos y valores no válidos', () => {
  const t1 = tablasEjemplo();
  t1.pedidos[0].cantidad = '500';
  assert.equal(validarCopia(copiaEjemplo(t1), VERSION).ok, false);

  const t2 = tablasEjemplo();
  t2.pedidos[0].estado = 'perdido';
  assert.equal(validarCopia(copiaEjemplo(t2), VERSION).ok, false);

  const t3 = tablasEjemplo();
  t3.placas[0].encajado_tipo = 'cajas';
  assert.equal(validarCopia(copiaEjemplo(t3), VERSION).ok, false);

  const t4 = tablasEjemplo();
  t4.placas[0].encajado_pisos = 0;
  assert.equal(validarCopia(copiaEjemplo(t4), VERSION).ok, false);

  const t5 = tablasEjemplo();
  t5.placas[0].encajado_por_alojamiento = -2;
  assert.equal(validarCopia(copiaEjemplo(t5), VERSION).ok, false);
});

test('rechaza nombres de foto peligrosos', () => {
  const t = tablasEjemplo();
  t.placas[0].foto = '../../base.db';
  assert.equal(validarCopia(copiaEjemplo(t), VERSION).ok, false);

  assert.equal(validarCopia(copiaEjemplo(tablasEjemplo(), { '../x.jpg': 'AAAA' }), VERSION).ok, false);
  assert.equal(validarCopia(copiaEjemplo(tablasEjemplo(), { 'x.exe': 'AAAA' }), VERSION).ok, false);
  const contenidoMalo = copiaEjemplo();
  contenidoMalo.archivos['placa-1.jpg'] = 123;
  assert.equal(validarCopia(contenidoMalo, VERSION).ok, false);
});

test('detecta referencias rotas e ids repetidos', () => {
  const t1 = tablasEjemplo();
  t1.registros_progreso[0].paso_pedido_id = 99;
  const r = validarCopia(copiaEjemplo(t1), VERSION);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /no existe/);

  const t2 = tablasEjemplo();
  t2.entregas.push({ ...t2.entregas[0] });
  assert.equal(validarCopia(copiaEjemplo(t2), VERSION).ok, false);

  const t3 = tablasEjemplo();
  t3.placas.push({ ...t3.placas[0], id: 2 });
  assert.equal(validarCopia(copiaEjemplo(t3), VERSION).ok, false);
});

test('copia vacía es válida', () => {
  const vacias = Object.fromEntries(Object.keys(tablasEjemplo()).map((k) => [k, []]));
  assert.equal(validarCopia(copiaEjemplo(vacias, {}), VERSION).ok, true);
});

test('fotos referenciadas', () => {
  const t = tablasEjemplo();
  t.placas.push({ ...t.placas[0], id: 2, codigo: 'PL-2', foto: 'placa-1.jpg', foto_encajado: 'caja-2.jpg' });
  assert.deepEqual(fotosReferenciadas(t).sort(), ['caja-2.jpg', 'placa-1.jpg']);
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
