import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, Keyboard } from 'react-native';

import { ETIQUETA_ESTADO } from '@/components/etiquetas';
import { BarraProgreso, Boton, Campo, Dato, Fila, Pantalla, Tarjeta, Texto, Titulo, Vacio } from '@/components/ui';
import { obtenerHorasJornada } from '@/db/ajustes';
import {
  cancelarPedido,
  eliminarEntrega,
  eliminarPedido,
  eliminarRegistro,
  listarRegistros,
  obtenerPedido,
  reabrirPedido,
  registrarEntrega,
  registrarProgreso,
} from '@/db/pedidos';
import { pendientePaso, planEntregaParcial, validarEntrega, validarRegistroProgreso } from '@/domain/calculos';
import { cajasNecesarias, capacidad, describirCajas } from '@/domain/encajado';
import { formatearJornadas, formatearMinutos, formatearPorcentaje, parsearEntero } from '@/domain/formato';
import type { PasoPedido } from '@/domain/tipos';
import { useCargar } from '@/hooks/useCargar';

export default function DetallePedido() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pedidoId = Number(id);
  const { db, datos, recargar } = useCargar(
    async (db) => ({ detalle: await obtenerPedido(db, pedidoId), horasJornada: await obtenerHorasJornada(db) }),
    [pedidoId],
  );
  const [cantidadEntrega, setCantidadEntrega] = useState('');
  const [cantidadPlan, setCantidadPlan] = useState('');

  if (!datos) return null;
  if (!datos.detalle) return <Vacio texto="Pedido no encontrado." />;
  const { pedido, placa, pasos, entregas, resumen } = datos.detalle;
  const { horasJornada } = datos;
  const cancelado = pedido.estado === 'cancelado';

  async function registrar(paso: PasoPedido, cantidad: number, origen: 'manual' | 'finalizar') {
    const v = validarRegistroProgreso(paso, pedido.cantidad, cantidad);
    if (!v.ok) {
      Alert.alert('No válido', v.error);
      return false;
    }
    await registrarProgreso(db, paso, cantidad, origen);
    Keyboard.dismiss();
    await recargar();
    return true;
  }

  async function entregar() {
    const n = parsearEntero(cantidadEntrega) ?? 0;
    const v = validarEntrega(resumen, n);
    if (!v.ok) {
      Alert.alert('No válido', v.error);
      return;
    }
    await registrarEntrega(db, pedidoId, n, null);
    Keyboard.dismiss();
    setCantidadEntrega('');
    recargar();
  }

  const nPlan = parsearEntero(cantidadPlan);
  const plan = nPlan && nPlan > 0 ? planEntregaParcial(pasos, pedido.cantidad, resumen.unidadesEntregadas, nPlan) : null;

  // Cajas (si la placa tiene encajado definido)
  const encajado = placa.encajado;
  const porCaja = encajado ? capacidad(encajado).porCaja : 0;
  const cajasLlenasDisponibles = porCaja > 0 ? cajasNecesarias(resumen.unidadesDisponibles, porCaja).llenas : 0;
  const nEntrega = parsearEntero(cantidadEntrega);

  return (
    <Pantalla>
      <Stack.Screen options={{ title: pedido.referencia }} />

      <Tarjeta>
        <Titulo>
          {pedido.cantidad} × {placa.codigo} · {placa.nombre}
        </Titulo>
        <Texto secundario>
          {ETIQUETA_ESTADO[pedido.estado]}
          {pedido.cliente ? ` · ${pedido.cliente}` : ''}
          {pedido.fechaObjetivo ? ` · Entrega ${pedido.fechaObjetivo}` : ''}
        </Texto>
        <BarraProgreso fraccion={resumen.progreso} />
        <Fila>
          <Dato etiqueta="Progreso" valor={formatearPorcentaje(resumen.progreso)} />
          <Dato etiqueta="Total" valor={formatearMinutos(resumen.minutosTotales)} />
          <Dato etiqueta="Restante" valor={formatearMinutos(resumen.minutosRestantes)} />
        </Fila>
        {resumen.minutosRestantes > 0 && (
          <Texto secundario>Restante ≈ {formatearJornadas(resumen.minutosRestantes, horasJornada)}</Texto>
        )}
        <Fila>
          <Dato etiqueta="Terminadas" valor={resumen.unidadesTerminadas} />
          <Dato etiqueta="Entregadas" valor={resumen.unidadesEntregadas} />
          <Dato etiqueta="Para entregar" valor={resumen.unidadesDisponibles} />
        </Fila>
        {encajado ? (
          <Texto secundario>
            📦 {porCaja} placas por caja · pedido completo: {describirCajas(pedido.cantidad, encajado)}
          </Texto>
        ) : (
          <Texto secundario>📦 Define el encajado de la placa para calcular las cajas.</Texto>
        )}
        {pedido.notas && <Texto secundario>{pedido.notas}</Texto>}
      </Tarjeta>

      <Titulo>Pasos</Titulo>
      {pasos.length === 0 && <Vacio texto="Este pedido no tiene pasos." />}
      {pasos.map((paso) => (
        <TarjetaPasoPedido
          key={paso.id}
          paso={paso}
          cantidadPedido={pedido.cantidad}
          deshabilitado={cancelado}
          onRegistrar={(n) => registrar(paso, n, 'manual')}
          onFinalizar={() => {
            const { unidades } = pendientePaso(paso, pedido.cantidad);
            Alert.alert('Finalizar paso', `¿Marcar las ${unidades} placas restantes de "${paso.nombre}" como hechas?`, [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Finalizar', onPress: () => registrar(paso, unidades, 'finalizar') },
            ]);
          }}
          onCambio={recargar}
          pedidoId={pedidoId}
        />
      ))}

      <Titulo>Entregas</Titulo>
      <Tarjeta>
        <Texto>
          {resumen.unidadesDisponibles} placas terminadas listas para entregar · faltan {resumen.unidadesPendientesEntrega}{' '}
          por entregar
        </Texto>
        {encajado && resumen.unidadesDisponibles > 0 && (
          <Texto secundario>Listas: {describirCajas(resumen.unidadesDisponibles, encajado)}</Texto>
        )}
        <Campo etiqueta="Placas a entregar" valor={cantidadEntrega} onCambio={setCantidadEntrega} teclado="number-pad" />
        {encajado && nEntrega !== null && nEntrega > 0 && (
          <Texto secundario>= {describirCajas(nEntrega, encajado)}</Texto>
        )}
        {cajasLlenasDisponibles > 0 && !cancelado && (
          <Boton
            titulo={`Usar solo cajas llenas (${cajasLlenasDisponibles} × ${porCaja} = ${cajasLlenasDisponibles * porCaja})`}
            variante="secundario"
            onPress={() => setCantidadEntrega(String(cajasLlenasDisponibles * porCaja))}
          />
        )}
        <Boton
          titulo="Registrar entrega parcial"
          deshabilitado={cancelado || resumen.unidadesDisponibles === 0}
          onPress={entregar}
        />
        {entregas.map((e) => (
          <Fila key={e.id}>
            <Texto>
              {e.fecha.slice(0, 16)} · {e.cantidad} placas
              {encajado ? ` · ${describirCajas(e.cantidad, encajado)}` : ''}
            </Texto>
            <Boton
              titulo="Quitar"
              variante="secundario"
              onPress={() =>
                Alert.alert('Quitar entrega', `¿Eliminar la entrega de ${e.cantidad} placas?`, [
                  { text: 'Cancelar', style: 'cancel' },
                  {
                    text: 'Eliminar',
                    style: 'destructive',
                    onPress: async () => {
                      await eliminarEntrega(db, e);
                      recargar();
                    },
                  },
                ])
              }
            />
          </Fila>
        ))}
      </Tarjeta>

      <Tarjeta>
        <Titulo>Planificar entrega parcial</Titulo>
        <Campo
          etiqueta="¿Cuántas placas quiero entregar?"
          valor={cantidadPlan}
          onCambio={setCantidadPlan}
          teclado="number-pad"
        />
        {plan && (
          <>
            <Dato etiqueta={`Tiempo para tener ${plan.unidades} placas más`} valor={formatearMinutos(plan.minutosNecesarios)} />
            <Texto secundario>≈ {formatearJornadas(plan.minutosNecesarios, horasJornada)}</Texto>
            {encajado && plan.unidades > 0 && <Texto secundario>📦 {describirCajas(plan.unidades, encajado)}</Texto>}
            {plan.detalle
              .filter((d) => d.unidadesFaltan > 0)
              .map((d) => (
                <Texto key={d.orden} secundario>
                  {d.orden}. {d.nombre}: {d.unidadesFaltan} placas · {formatearMinutos(d.minutos)}
                </Texto>
              ))}
          </>
        )}
      </Tarjeta>

      {cancelado ? (
        <Boton
          titulo="Reabrir pedido"
          variante="secundario"
          onPress={async () => {
            await reabrirPedido(db, pedidoId);
            recargar();
          }}
        />
      ) : (
        <Boton
          titulo="Cancelar pedido"
          variante="secundario"
          onPress={async () => {
            await cancelarPedido(db, pedidoId);
            recargar();
          }}
        />
      )}
      <Boton
        titulo="Eliminar pedido"
        variante="peligro"
        onPress={() =>
          Alert.alert('Eliminar pedido', 'Se borrarán también su progreso y entregas. No se puede deshacer.', [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Eliminar',
              style: 'destructive',
              onPress: async () => {
                await eliminarPedido(db, pedidoId);
                router.back();
              },
            },
          ])
        }
      />
    </Pantalla>
  );
}

function TarjetaPasoPedido({
  paso,
  cantidadPedido,
  deshabilitado,
  onRegistrar,
  onFinalizar,
  onCambio,
  pedidoId,
}: {
  paso: PasoPedido;
  cantidadPedido: number;
  deshabilitado: boolean;
  onRegistrar: (cantidad: number) => Promise<boolean>;
  onFinalizar: () => void;
  onCambio: () => void;
  pedidoId: number;
}) {
  const db = useSQLiteContext();
  const [cantidad, setCantidad] = useState('');
  const [verHistorial, setVerHistorial] = useState(false);
  const [historial, setHistorial] = useState<Awaited<ReturnType<typeof listarRegistros>>>([]);
  const pendiente = pendientePaso(paso, cantidadPedido);
  const hecho = pendiente.unidades === 0;

  async function abrirHistorial() {
    setHistorial(await listarRegistros(db, paso.id));
    setVerHistorial(!verHistorial);
  }

  return (
    <Tarjeta>
      <Titulo>
        {paso.orden}. {paso.nombre} {hecho ? '✓' : ''}
      </Titulo>
      <BarraProgreso fraccion={paso.cantidadCompletada / cantidadPedido} />
      <Texto secundario>
        {paso.cantidadCompletada}/{cantidadPedido} placas · quedan {formatearMinutos(pendiente.minutos)}
      </Texto>
      {!hecho && !deshabilitado && (
        <>
          <Fila>
            <Campo etiqueta="Placas hechas" valor={cantidad} onCambio={setCantidad} teclado="number-pad" flex />
            <Boton
              titulo="Registrar"
              onPress={async () => {
                if (await onRegistrar(parsearEntero(cantidad) ?? 0)) setCantidad('');
              }}
            />
          </Fila>
          <Boton titulo="Finalizar paso" variante="secundario" onPress={onFinalizar} />
        </>
      )}
      {paso.cantidadCompletada > 0 && (
        <Boton titulo={verHistorial ? 'Ocultar registros' : 'Ver registros'} variante="secundario" onPress={abrirHistorial} />
      )}
      {verHistorial &&
        historial.map((r) => (
          <Fila key={r.id}>
            <Texto secundario>
              {r.fecha.slice(0, 16)} · {r.cantidad} placas{r.origen === 'finalizar' ? ' (finalizado)' : ''}
            </Texto>
            <Boton
              titulo="Quitar"
              variante="secundario"
              onPress={async () => {
                await eliminarRegistro(db, r, pedidoId);
                setHistorial(await listarRegistros(db, paso.id));
                onCambio();
              }}
            />
          </Fila>
        ))}
    </Tarjeta>
  );
}
