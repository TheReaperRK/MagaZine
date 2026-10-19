/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  enJornada,
  formatearDia,
  formatearHora,
  HORARIO_POR_DEFECTO as H,
  horasElegibles,
  horarioDesdeJson,
  instanteTrasMinutos,
  minutosEfectivos,
  minutosMediosJornada,
  minutosTrabajablesEntre,
  parsearHora,
  tramosDeJornada,
  validarJornada,
} from '../horario.ts';

// Octubre 2026: el 18 es domingo, 19 lunes, 22 jueves, 23 viernes.
const f = (dia: number, h: number, m = 0) => new Date(2026, 9, dia, h, m);

test('calendario de referencia', () => {
  assert.equal(f(18, 0).getDay(), 0);
  assert.equal(f(19, 0).getDay(), 1);
  assert.equal(f(23, 0).getDay(), 5);
});

test('horario por defecto: L–J 7–15, V 7–14, 20 min de descanso a las 10:00', () => {
  assert.equal(H[0], null);
  assert.equal(H[6], null);
  assert.deepEqual(tramosDeJornada(H[1]!), [
    [420, 600],
    [620, 900],
  ]);
  assert.equal(minutosEfectivos(H[1]!), 460); // 7 h 40 min
  assert.equal(minutosEfectivos(H[5]!), 400); // viernes 6 h 40 min
});

test('horas', () => {
  assert.equal(parsearHora('7:00'), 420);
  assert.equal(parsearHora('07:05'), 425);
  assert.equal(parsearHora('14.30'), 870);
  assert.equal(parsearHora('25:00'), null);
  assert.equal(parsearHora('7'), null);
  assert.equal(formatearHora(420), '7:00');
  assert.equal(formatearHora(796), '13:16');
  assert.equal(formatearDia(f(22, 9)), 'jueves 22 de octubre');
});

test('minutos trabajables entre dos instantes', () => {
  assert.equal(minutosTrabajablesEntre(f(19, 7), f(19, 15), H), 460);
  assert.equal(minutosTrabajablesEntre(f(19, 9), f(19, 11), H), 100); // 60 + 40 (descanso 10:00–10:20)
  assert.equal(minutosTrabajablesEntre(f(18, 20), f(20, 7), H), 460); // domingo noche → martes 7:00
  assert.equal(minutosTrabajablesEntre(f(19, 7), f(26, 7), H), 4 * 460 + 400); // una semana
  assert.equal(minutosTrabajablesEntre(f(19, 10, 5), f(19, 10, 15), H), 0); // en el descanso
  assert.equal(minutosTrabajablesEntre(f(19, 12), f(19, 9), H), 0);
});

test('instante tras N minutos de trabajo', () => {
  assert.deepEqual(instanteTrasMinutos(f(18, 20), 460, H), f(19, 15));
  assert.deepEqual(instanteTrasMinutos(f(18, 20), 461, H), f(20, 7, 1));
  assert.deepEqual(instanteTrasMinutos(f(19, 9, 50), 20, H), f(19, 10, 30)); // salta el descanso
  // Viernes 13:00: 60 min hasta las 14:00 y 30 el lunes (cruza el cambio de hora del 25-oct)
  assert.deepEqual(instanteTrasMinutos(f(23, 13), 90, H), f(26, 7, 30));
  assert.deepEqual(instanteTrasMinutos(f(19, 8), 0, H), f(19, 8));
  assert.equal(instanteTrasMinutos(f(19, 8), 10, [null, null, null, null, null, null, null]), null);
});

test('¿en jornada?', () => {
  assert.equal(enJornada(f(19, 8), H), true);
  assert.equal(enJornada(f(19, 10, 10), H), false); // descanso
  assert.equal(enJornada(f(23, 14, 30), H), false); // viernes ya salió
  assert.equal(enJornada(f(18, 9), H), false); // domingo
});

test('validar jornada y leer horario guardado', () => {
  assert.equal(validarJornada(H[1]!), null);
  assert.notEqual(validarJornada({ inicio: 900, fin: 420, descansoInicio: 600, descansoMinutos: 20 }), null);
  assert.notEqual(validarJornada({ inicio: 420, fin: 900, descansoInicio: 890, descansoMinutos: 20 }), null);
  assert.deepEqual(horarioDesdeJson(JSON.stringify(H)), H);
  assert.deepEqual(horarioDesdeJson('basura'), H);
  assert.deepEqual(horarioDesdeJson(null), H);
  assert.deepEqual(horarioDesdeJson('[1,2]'), H);
});

test('horas elegibles: horas en punto de la jornada y la salida, solo futuras', () => {
  const horas = (dia: Date, ahora: Date) => horasElegibles(dia, H, ahora).map((x) => formatearHora(x.getHours() * 60 + x.getMinutes()));
  assert.deepEqual(horas(f(22, 0), f(19, 9)), ['8:00', '9:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00']);
  assert.deepEqual(horas(f(19, 0), f(19, 12, 30)), ['13:00', '14:00', '15:00']);
  assert.deepEqual(horas(f(18, 0), f(17, 9)), []); // domingo
});

test('jornada media del horario real', () => {
  assert.equal(minutosMediosJornada(H), (4 * 460 + 400) / 5); // 448 min = 7 h 28 min
  assert.equal(minutosMediosJornada([null, null, null, null, null, null, null]), 0);
});
