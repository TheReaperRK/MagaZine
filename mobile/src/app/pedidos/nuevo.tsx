import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Boton, Campo, Dato, Pantalla, Selector, Tarjeta, Texto, Titulo, Vacio } from '@/components/ui';
import { obtenerHorario } from '@/db/ajustes';
import { crearPedido } from '@/db/pedidos';
import { listarPasosPlaca, listarPlacas } from '@/db/placas';
import { minutosTotales, validarFormularioPedido } from '@/domain/calculos';
import { describirCajas } from '@/domain/encajado';
import { minutosMediosJornada } from '@/domain/horario';
import { formatearPlacas } from '@/domain/paneles';
import { formatearJornadas, formatearMinutos, parsearEntero } from '@/domain/formato';
import { useCargar } from '@/hooks/useCargar';

export default function NuevoPedido() {
  const params = useLocalSearchParams<{ placaId?: string }>();
  const [placaId, setPlacaId] = useState<number | null>(params.placaId ? Number(params.placaId) : null);
  const [cantidad, setCantidad] = useState('');
  const [referencia, setReferencia] = useState('');
  const [cliente, setCliente] = useState('');
  const [fecha, setFecha] = useState('');
  const [notas, setNotas] = useState('');

  const { db, datos } = useCargar(
    async (db) => ({
      placas: (await listarPlacas(db)).filter((p) => p.numPasos > 0),
      pasos: placaId ? await listarPasosPlaca(db, placaId) : [],
      minutosJornada: minutosMediosJornada(await obtenerHorario(db)),
    }),
    [placaId],
  );

  const cantidadN = parsearEntero(cantidad);
  const estimado = datos && cantidadN && cantidadN > 0 ? minutosTotales(datos.pasos, cantidadN) : null;
  const placaElegida = datos?.placas.find((p) => p.id === placaId);

  async function guardar() {
    if (!placaId) {
      Alert.alert('Falta la placa', 'Elige la placa del pedido.');
      return;
    }
    const v = validarFormularioPedido({ referencia, cliente, cantidad, fecha, notas });
    if (!v.ok) {
      Alert.alert('No válido', v.error);
      return;
    }
    const id = await crearPedido(db, { placaId, ...v.datos });
    router.replace({ pathname: '/pedidos/[id]', params: { id } });
  }

  if (datos && datos.placas.length === 0) {
    return <Vacio texto="Primero crea una placa con al menos un paso de proceso." />;
  }

  return (
    <Pantalla>
      <Tarjeta>
        <Titulo>Placa</Titulo>
        <Selector
          opciones={(datos?.placas ?? []).map((p) => ({ valor: p.id, etiqueta: p.codigo }))}
          valor={placaId}
          onCambio={setPlacaId}
        />
        <Campo etiqueta="Cantidad de placas *" valor={cantidad} onCambio={setCantidad} teclado="number-pad" />
        <Campo etiqueta="Referencia del pedido *" valor={referencia} onCambio={setReferencia} placeholder="Ej: PED-2026-031" />
        <Campo etiqueta="Cliente" valor={cliente} onCambio={setCliente} />
        <Campo etiqueta="Fecha objetivo (AAAA-MM-DD)" valor={fecha} onCambio={setFecha} placeholder="2026-11-30" />
        <Campo etiqueta="Notas" valor={notas} onCambio={setNotas} multilinea />
      </Tarjeta>

      {estimado !== null && datos && (
        <Tarjeta>
          <Dato etiqueta="Tiempo total estimado" valor={formatearMinutos(estimado)} />
          <Texto secundario>
            ≈ {formatearJornadas(estimado, datos.minutosJornada)} · {datos.pasos.length} pasos
          </Texto>
          {cantidadN !== null && placaElegida?.placasPorPanel && (
            <Texto secundario>= {formatearPlacas(cantidadN, placaElegida.placasPorPanel)}</Texto>
          )}
          {cantidadN !== null && (
            <Texto secundario>
              📦 {placaElegida?.encajado ? describirCajas(cantidadN, placaElegida.encajado) : 'Encajado sin definir en esta placa'}
            </Texto>
          )}
        </Tarjeta>
      )}

      <Boton titulo="Crear pedido" onPress={guardar} />
    </Pantalla>
  );
}
