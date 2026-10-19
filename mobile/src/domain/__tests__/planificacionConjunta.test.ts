/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { HORARIO_POR_DEFECTO } from '../horario.ts';
import {
  instanteReparto,
  minutosReparto,
  nivelesDeCajas,
  opcionesReparto,
  ordenDeTrabajo,
  rellenarReparto,
  repartosMaximos,
  type PedidoConjunto,
} from '../planificacionConjunta.ts';

// Lunes 19 de octubre de 2026
const f = (dia: number, h: number, m = 0) => new Date(2026, 9, dia, h, m);

// Receta de referencia: 5,4 + 3 + 0,5 = 8,9 min por placa
const receta = (hechas: [number, number, number] = [0, 0, 0]) => [
  { loteReferencia: 10, minutosLote: 54, cantidadCompletada: hechas[0] },
  { loteReferencia: 10, minutosLote: 30, cantidadCompletada: hechas[1] },
  { loteReferencia: 10, minutosLote: 5, cantidadCompletada: hechas[2] },
];

// A: 100 placas, cajas de 40 (356 min por caja; la 3.ª es de pico, 20 placas)
const A: PedidoConjunto = { pasos: receta(), cantidad: 100, entregadas: 0, porCaja: 40 };
// B: 200 placas, cajas de 50 (445 min por caja)
const B: PedidoConjunto = { pasos: receta(), cantidad: 200, entregadas: 0, porCaja: 50 };

const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('niveles: cajas completas y la de pico solo al cerrar el pedido', () => {
  const n = nivelesDeCajas(A);
  assert.deepEqual(
    n.map((x) => [x.cajas, x.placas, x.cierraPedido]),
    [
      [0, 0, false],
      [1, 40, false],
      [2, 80, false],
      [3, 100, true],
    ],
  );
  n.forEach((x, k) => cerca(x.minutos, [0, 356, 712, 890][k]));
});

test('niveles: cuenta lo hecho y lo entregado', () => {
  // 40 entregadas, 50 terminadas: quedan 60 por entregar (1 caja + pico de 20)
  const n = nivelesDeCajas({ ...A, entregadas: 40, pasos: receta([50, 50, 50]) });
  assert.deepEqual(
    n.map((x) => [x.cajas, x.placas, x.cierraPedido]),
    [
      [0, 0, false],
      [1, 40, false],
      [2, 60, true],
    ],
  );
  cerca(n[1].minutos, 30 * 8.9);
  cerca(n[2].minutos, 50 * 8.9);
});

test('niveles: con 90 terminadas hay 2 cajas, el pico de 10 no se envía hasta cerrar', () => {
  const n = nivelesDeCajas({ ...A, pasos: receta([90, 90, 90]) });
  assert.deepEqual(
    n.map((x) => [x.cajas, x.placas]),
    [
      [2, 80],
      [3, 100],
    ],
  );
  cerca(n[0].minutos, 0);
  cerca(n[1].minutos, 10 * 8.9);
});

test('niveles: pedido terminado → todas sus cajas, sin trabajo', () => {
  const n = nivelesDeCajas({ ...A, entregadas: 40, pasos: receta([100, 100, 100]) });
  assert.deepEqual(n, [{ cajas: 2, placas: 60, objetivo: 100, cierraPedido: true, minutos: 0 }]);
});

test('repartos máximos: no se puede añadir ninguna caja más', () => {
  const n = [nivelesDeCajas(A), nivelesDeCajas(B)];
  // 1200 min: (0 A, 2 B) = 890 · (2 A, 1 B) = 1157 · (3 A, 0 B) = 890. (1 A, 1 B) = 801 desperdicia tiempo.
  assert.deepEqual(repartosMaximos(n, 1200), [
    [0, 2],
    [2, 1],
    [3, 0],
  ]);
});

test('opciones: prioridad a cada pedido y repartos intermedios, de más a menos cajas del 1.º', () => {
  const n = [nivelesDeCajas(A), nivelesDeCajas(B)];
  assert.deepEqual(opcionesReparto(n, 1200), [
    [3, 0],
    [2, 1],
    [0, 2],
  ]);
  assert.deepEqual(opcionesReparto(n, 1200, 2), [
    [3, 0],
    [0, 2],
  ]);
  assert.deepEqual(opcionesReparto(n, 0), [[0, 0]]);
});

test('rellenar: sube por orden de prioridad desde el reparto actual', () => {
  const n = [nivelesDeCajas(A), nivelesDeCajas(B)];
  assert.deepEqual(rellenarReparto(n, 1200, [1, 0], [0, 1]), [3, 0]);
  // B primero: sube a 1 (445 min); con lo que sobra, A llega a 2
  assert.deepEqual(rellenarReparto(n, 1200, [1, 0], [1, 0]), [2, 1]);
  // Si ya no cabe, no se toca
  assert.deepEqual(rellenarReparto(n, 100, [1, 1], [0, 1]), [1, 1]);
  cerca(minutosReparto(n, [2, 1]), 1157);
});

test('orden de trabajo y cuándo está listo un reparto', () => {
  const n = [nivelesDeCajas(A), nivelesDeCajas(B)];
  const orden = ordenDeTrabajo([A, B], n, [2, 1], [1, 0], f(19, 7), HORARIO_POR_DEFECTO, 1);
  assert.deepEqual(
    orden.map((o) => [o.pedido, o.placasPorPaso]),
    [
      [1, [50, 50, 50]],
      [0, [80, 80, 80]],
    ],
  );
  // B: 445 min desde el lunes a las 7:00 → 180 hasta las 10:00, descanso, 265 más → 14:45
  assert.deepEqual(orden[0].listo, f(19, 14, 45));
  // Con 2 operarios, (2 A, 1 B) = 1157 min / 2 = 578,5 min → lunes 7:00 + 460 efectivos, martes 7:00 + 118,5 → 8:58:30
  assert.deepEqual(instanteReparto(n, [2, 1], f(19, 7), HORARIO_POR_DEFECTO, 2), new Date(2026, 9, 20, 8, 58, 30));
});
