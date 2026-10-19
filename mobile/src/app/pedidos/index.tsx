import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ETIQUETA_ESTADO } from '@/components/etiquetas';
import { MiniaturaFoto } from '@/components/foto';
import { BarraProgreso, Boton, Campo, Fila, Pantalla, Selector, Tarjeta, Texto, Titulo, Vacio } from '@/components/ui';
import { listarPedidos } from '@/db/pedidos';
import { coincide } from '@/domain/busqueda';
import { formatearMinutos, formatearPorcentaje } from '@/domain/formato';
import { useCargar } from '@/hooks/useCargar';

export default function ListaPedidos() {
  const [soloActivos, setSoloActivos] = useState(true);
  const { datos: pedidos, error } = useCargar((db) => listarPedidos(db, { soloActivos }), [soloActivos]);
  const [busqueda, setBusqueda] = useState('');
  const visibles = pedidos?.filter((p) =>
    coincide(busqueda, [p.referencia, p.cliente, p.placaCodigo, p.placaNombre, p.notas, ETIQUETA_ESTADO[p.estado]]),
  );

  return (
    <Pantalla>
      <Boton titulo="+ Nuevo pedido" onPress={() => router.push('/pedidos/nuevo')} />
      <Boton
        titulo="🗓 Planificar varios pedidos juntos"
        variante="secundario"
        onPress={() => router.push('/pedidos/conjunto')}
      />
      <Selector
        opciones={[
          { valor: 1, etiqueta: 'Activos' },
          { valor: 0, etiqueta: 'Todos' },
        ]}
        valor={soloActivos ? 1 : 0}
        onCambio={(v) => setSoloActivos(v === 1)}
      />
      <Campo
        etiqueta="Buscar"
        valor={busqueda}
        onCambio={setBusqueda}
        placeholder="Referencia, cliente, placa o notas"
      />
      {error && <Texto>{error}</Texto>}
      {pedidos?.length === 0 && <Vacio texto="No hay pedidos." />}
      {pedidos && pedidos.length > 0 && visibles?.length === 0 && (
        <Vacio texto="Ningún pedido coincide con la búsqueda." />
      )}
      {visibles?.map((p) => (
        <Tarjeta key={p.id} onPress={() => router.push({ pathname: '/pedidos/[id]', params: { id: p.id } })}>
          <Fila>
            <MiniaturaFoto nombre={p.placaFoto} />
            <View style={{ flex: 1, gap: 2 }}>
              <Titulo>
                {p.referencia} · {p.cantidad} × {p.placaCodigo}
              </Titulo>
              <Texto secundario>
                {ETIQUETA_ESTADO[p.estado]}
                {p.cliente ? ` · ${p.cliente}` : ''}
                {p.fechaObjetivo ? ` · Entrega ${p.fechaObjetivo}` : ''}
              </Texto>
            </View>
          </Fila>
          <BarraProgreso fraccion={p.resumen.progreso} />
          <Fila>
            <Texto>{formatearPorcentaje(p.resumen.progreso)}</Texto>
            <Texto secundario>Quedan {formatearMinutos(p.resumen.minutosRestantes)}</Texto>
            <Texto secundario>
              Entregadas {p.resumen.unidadesEntregadas}/{p.cantidad}
            </Texto>
          </Fila>
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
