/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { HORARIO_POR_DEFECTO } from '../horario.ts';
import {
  finEstimadoPedido,
  minutosParaTerminadas,
  operariosValidos,
  planDelDia,
  situacionEn,
  terminadasCon,
  trabajoSiguienteCaja,
  type DatosPlan,
} from '../planificacion.ts';

// Lunes 19 de octubre de 2026
const f = (dia: number, h: number, m = 0) => new Date(2026, 9, dia, h, m);

// Receta de referencia: 5,4 + 3 + 0,5 = 8,9 min por placa
const receta = (hechas: [number, number, number] = [0, 0, 0]) => [
  { loteReferencia: 10, minutosLote: 54, cantidadCompletada: hechas[0] },
  { loteReferencia: 10, minutosLote: 30, cantidadCompletada: hechas[1] },
  { loteReferencia: 10, minutosLote: 5, cantidadCompletada: hechas[2] },
];

const datos = (parcial: Partial<DatosPlan> = {}): DatosPlan => ({
  pasos: receta(),
  cantidad: 5000,
  entregadas: 0,
  porCaja: 40,
  horario: HORARIO_POR_DEFECTO,
  operarios: 1,
  ...parcial,
});

const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('trabajo para N terminadas solo cuenta lo que falta en cada paso', () => {
  cerca(minutosParaTerminadas(receta(), 40), 356);
  cerca(minutosParaTerminadas(receta([40, 0, 0]), 40), 140); // ya punteadas
  cerca(minutosParaTerminadas(receta([100, 100, 100]), 40), 0);
});

test('placas terminadas con X minutos (sin errores de redondeo)', () => {
  assert.equal(terminadasCon(receta(), 5000, 89), 10);
  assert.equal(terminadasCon(receta(), 5000, 88.9), 9);
  assert.equal(terminadasCon(receta(), 5000, 460), 51);
  assert.equal(terminadasCon(receta(), 30, 1e9), 30); // no pasa del pedido
  assert.equal(terminadasCon(receta([50, 50, 50]), 5000, 0), 50); // lo ya hecho
});

test('de un pedido de 5000 solo se trabaja lo necesario: 1.ª caja el lunes a las 13:16', () => {
  // 40 placas × 8,9 = 356 min: 7:00–10:00 (180) + 10:20 + 176 min = 13:16
  const plan = planDelDia(datos(), f(19, 7), f(19, 0));
  assert.equal(plan.laborable, true);
  assert.equal(plan.cajasDelDia.length, 1);
  assert.deepEqual(plan.cajasDelDia[0], { numero: 1, instante: f(19, 13, 16), llena: true, placas: 40 });
  assert.equal(plan.fin.terminadas, 51);
  assert.equal(plan.fin.cajas, 1);
  // Por horas: 8:00 … 15:00
  assert.deepEqual(
    plan.porHora.map((s) => [s.instante.getHours(), s.terminadas, s.cajas]),
    [
      [8, 6, 0],
      [9, 13, 0],
      [10, 20, 0],
      [11, 24, 0], // 220 min (descanso 10:00–10:20)
      [12, 31, 0],
      [13, 38, 0],
      [14, 44, 1],
      [15, 51, 1],
    ],
  );
});

test('cuenta el progreso ya hecho y lo entregado', () => {
  // 40 ya punteadas: faltan 140 min → 9:20
  const p1 = planDelDia(datos({ pasos: receta([40, 0, 0]) }), f(19, 7), f(19, 0));
  assert.deepEqual(p1.cajasDelDia[0].instante, f(19, 9, 20));

  // 80 terminadas y 40 entregadas: 1 caja ya disponible al empezar
  const p2 = planDelDia(datos({ pasos: receta([80, 80, 80]), entregadas: 40 }), f(19, 7), f(19, 0));
  assert.equal(p2.inicio.cajas, 1);
  assert.equal(p2.cajasDelDia[0].numero, 2);
});

test('un día futuro cuenta lo que queda de hoy más los días intermedios', () => {
  // Desde el lunes 12:00: quedan 180 min del lunes + 460 martes + 460 miércoles + jueves
  const ahora = f(19, 12);
  const jueves = planDelDia(datos(), ahora, f(22, 0));
  assert.equal(jueves.inicio.terminadas, terminadasCon(receta(), 5000, 180 + 460 + 460));
  assert.equal(jueves.fin.terminadas, terminadasCon(receta(), 5000, 180 + 460 * 3));
  assert.ok(jueves.cajasDelDia.every((c) => c.instante.getDate() === 22));
  // Sábado: no laborable
  assert.equal(planDelDia(datos(), ahora, f(24, 0)).laborable, false);
});

test('las horas ya pasadas de hoy no aparecen', () => {
  const plan = planDelDia(datos(), f(19, 12, 30), f(19, 0));
  assert.deepEqual(
    plan.porHora.map((s) => s.instante.getHours()),
    [13, 14, 15],
  );
  assert.equal(plan.inicio.terminadas, 0);
});

test('varios operarios reparten el trabajo', () => {
  const plan = planDelDia(datos({ operarios: 2 }), f(19, 7), f(19, 0));
  assert.equal(plan.fin.terminadas, terminadasCon(receta(), 5000, 920));
  // 356 / 2 = 178 min → 9:58
  assert.deepEqual(plan.cajasDelDia[0].instante, f(19, 9, 58));
});

test('última caja incompleta al terminar el pedido', () => {
  // 50 placas a 40/caja: 1 llena + 1 con 10; 50 × 8,9 = 445 min → lunes 14:45
  const plan = planDelDia(datos({ cantidad: 50 }), f(19, 7), f(19, 0));
  assert.deepEqual(
    plan.cajasDelDia.map((c) => [c.numero, c.llena, c.placas]),
    [
      [1, true, 40],
      [2, false, 10],
    ],
  );
  assert.deepEqual(plan.cajasDelDia[1].instante, f(19, 14, 45));
  assert.deepEqual(finEstimadoPedido(datos({ cantidad: 50 }), f(19, 7)), f(19, 14, 45));
});

test('sin encajado: placas sí, cajas no', () => {
  const s = situacionEn(datos({ porCaja: null }), f(19, 7), f(19, 15));
  assert.equal(s.terminadas, 51);
  assert.equal(s.cajas, null);
});

test('qué hacer para la siguiente caja', () => {
  const t = trabajoSiguienteCaja(datos({ pasos: receta([60, 30, 30]) }));
  assert.ok(t);
  assert.equal(t.objetivo, 40);
  assert.deepEqual(t.placasPorPaso, [0, 10, 10]);
  cerca(t.minutos, 35);
  assert.equal(trabajoSiguienteCaja(datos({ porCaja: null })), null);
  assert.equal(trabajoSiguienteCaja(datos({ cantidad: 40, pasos: receta([40, 40, 40]) })), null);
});

test('operarios válidos: enteros de 1 a 99', () => {
  assert.equal(operariosValidos(3), 3);
  assert.equal(operariosValidos('5'), 5);
  assert.equal(operariosValidos(' 12 '), 12);
  assert.equal(operariosValidos(0), null);
  assert.equal(operariosValidos(100), null);
  assert.equal(operariosValidos(2.5), null);
  assert.equal(operariosValidos(''), null);
  assert.equal(operariosValidos(null), null);
  assert.equal(operariosValidos('abc'), null);
});
