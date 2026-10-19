/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  calcularEstado,
  cantidadMinimaPedido,
  cargaDeTrabajo,
  minutosPorPlaca,
  minutosPorUnidad,
  minutosTotales,
  planEntregaParcial,
  resumenPedido,
  validarEntrega,
  validarFormularioPedido,
  fechaValida,
  validarRegistroProgreso,
} from '../calculos.ts';
import { formatearJornadas, formatearMinutos, parsearNumero } from '../formato.ts';

// Ejemplo real de la empresa (docs/REGLAS_NEGOCIO.md)
const receta = [
  { orden: 1, nombre: 'Puntear electrolítico', loteReferencia: 10, minutosLote: 54 },
  { orden: 2, nombre: 'Soldar electrolítico', loteReferencia: 10, minutosLote: 30 },
  { orden: 3, nombre: 'Cortar pata electrolítico', loteReferencia: 10, minutosLote: 5 },
];

const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('minutos por unidad y por placa', () => {
  cerca(minutosPorUnidad(receta[0]), 5.4);
  cerca(minutosPorPlaca(receta), 8.9);
  assert.equal(minutosPorUnidad({ loteReferencia: 0, minutosLote: 10 }), 0);
});

test('pedido de 500 placas = 4450 min', () => {
  cerca(minutosTotales(receta, 500), 4450);
});

test('resumen con progreso parcial', () => {
  const pasos = [
    { ...receta[0], cantidadCompletada: 500 },
    { ...receta[1], cantidadCompletada: 200 },
    { ...receta[2], cantidadCompletada: 100 },
  ];
  const r = resumenPedido(pasos, 500, 40);
  cerca(r.minutosTotales, 4450);
  cerca(r.minutosRealizados, 2700 + 600 + 50);
  cerca(r.minutosRestantes, 4450 - 3350);
  assert.equal(r.unidadesTerminadas, 100);
  assert.equal(r.unidadesDisponibles, 60);
  assert.equal(r.unidadesPendientesEntrega, 460);
});

test('plan de entrega parcial', () => {
  const pasos = [
    { ...receta[0], cantidadCompletada: 150 },
    { ...receta[1], cantidadCompletada: 100 },
    { ...receta[2], cantidadCompletada: 0 },
  ];
  // Ya entregadas 0; quiero entregar 100
  const plan = planEntregaParcial(pasos, 500, 0, 100);
  assert.equal(plan.objetivoTerminadas, 100);
  // Puntear y soldar ya cubren 100; faltan 100 cortes = 50 min
  cerca(plan.minutosNecesarios, 50);
  // No se puede pedir más de lo que queda del pedido
  assert.equal(planEntregaParcial(pasos, 500, 450, 100).unidades, 50);
});

test('estado automático', () => {
  const sin = receta.map((p) => ({ ...p, cantidadCompletada: 0 }));
  const todo = receta.map((p) => ({ ...p, cantidadCompletada: 10 }));
  assert.equal(calcularEstado('abierto', sin, 10, 0), 'abierto');
  assert.equal(calcularEstado('abierto', [{ ...sin[0], cantidadCompletada: 1 }], 10, 0), 'en_curso');
  assert.equal(calcularEstado('en_curso', todo, 10, 0), 'completado');
  assert.equal(calcularEstado('completado', todo, 10, 10), 'entregado');
  assert.equal(calcularEstado('cancelado', todo, 10, 10), 'cancelado');
});

test('validaciones', () => {
  const paso = { ...receta[0], cantidadCompletada: 490 };
  assert.equal(validarRegistroProgreso(paso, 500, 10).ok, true);
  assert.equal(validarRegistroProgreso(paso, 500, 11).ok, false);
  assert.equal(validarRegistroProgreso(paso, 500, 0).ok, false);
  assert.equal(validarRegistroProgreso(paso, 500, 1.5).ok, false);
  const r = resumenPedido(receta.map((p) => ({ ...p, cantidadCompletada: 20 })), 100, 5);
  assert.equal(validarEntrega(r, 15).ok, true);
  assert.equal(validarEntrega(r, 16).ok, false);
});

test('formato', () => {
  assert.equal(formatearMinutos(750), '12 h 30 min');
  assert.equal(formatearMinutos(120), '2 h');
  assert.equal(parsearNumero('5,4'), 5.4);
  assert.equal(parsearNumero('abc'), null);
});

test('carga de trabajo repartida entre trabajadores', () => {
  assert.deepEqual(cargaDeTrabajo(2250, 3), { minutosTotales: 2250, minutosPorTrabajador: 750, trabajadores: 3 });
  assert.deepEqual(cargaDeTrabajo(600, 1), { minutosTotales: 600, minutosPorTrabajador: 600, trabajadores: 1 });
  assert.equal(cargaDeTrabajo(600, 0).trabajadores, 1);
});

test('jornadas con la jornada media del horario', () => {
  assert.equal(formatearJornadas(750, 448), '1,7 jornadas');
  assert.equal(formatearJornadas(448, 448), '1 jornada');
  assert.equal(formatearJornadas(100, 0), '— jornadas');
});

test('fecha válida: formato y que exista', () => {
  assert.ok(fechaValida('2026-11-30'));
  assert.ok(fechaValida('2028-02-29'));
  assert.ok(!fechaValida('2026-02-29'));
  assert.ok(!fechaValida('2026-13-01'));
  assert.ok(!fechaValida('30/11/2026'));
});

test('cantidad mínima al editar: lo hecho en algún paso o lo entregado', () => {
  assert.equal(cantidadMinimaPedido([{ cantidadCompletada: 30 }, { cantidadCompletada: 10 }], 5), 30);
  assert.equal(cantidadMinimaPedido([{ cantidadCompletada: 0 }], 40), 40);
  assert.equal(cantidadMinimaPedido([], 0), 1);
});

test('validar formulario de pedido', () => {
  const f = { referencia: ' PED-1 ', cliente: '', cantidad: '100', fecha: '', notas: ' urgente ' };
  assert.deepEqual(validarFormularioPedido(f), {
    ok: true,
    datos: { referencia: 'PED-1', cliente: null, cantidad: 100, fechaObjetivo: null, notas: 'urgente' },
  });
  assert.equal(validarFormularioPedido({ ...f, referencia: ' ' }).ok, false);
  assert.equal(validarFormularioPedido({ ...f, cantidad: '0' }).ok, false);
  assert.equal(validarFormularioPedido({ ...f, cantidad: '2,5' }).ok, false);
  assert.equal(validarFormularioPedido({ ...f, fecha: '2026-02-30' }).ok, false);
  assert.equal(validarFormularioPedido(f, 120).ok, false);
  assert.equal(validarFormularioPedido(f, 100).ok, true);
});
