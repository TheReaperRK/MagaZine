import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MiniaturaFoto } from '@/components/foto';
import { Boton, Campo, Fila, Pantalla, Tarjeta, Texto, Titulo, Vacio } from '@/components/ui';
import { listarPlacas } from '@/db/placas';
import { coincide } from '@/domain/busqueda';
import { describirEncajado } from '@/domain/encajado';
import { useCargar } from '@/hooks/useCargar';

export default function ListaPlacas() {
  const { datos: placas, error } = useCargar((db) => listarPlacas(db), []);
  const [busqueda, setBusqueda] = useState('');
  const visibles = placas?.filter((p) => coincide(busqueda, [p.codigo, p.nombre, p.descripcion]));

  return (
    <Pantalla>
      <Boton titulo="+ Nueva placa" onPress={() => router.push('/placas/nueva')} />
      {placas && placas.length > 0 && (
        <Campo etiqueta="Buscar" valor={busqueda} onCambio={setBusqueda} placeholder="Código, nombre o descripción" />
      )}
      {error && <Texto>{error}</Texto>}
      {placas?.length === 0 && <Vacio texto="Aún no hay placas. Crea la primera con sus pasos de proceso." />}
      {placas && placas.length > 0 && visibles?.length === 0 && <Vacio texto="Ninguna placa coincide con la búsqueda." />}
      {visibles?.map((p) => (
        <Tarjeta key={p.id} onPress={() => router.push({ pathname: '/placas/[id]', params: { id: p.id } })}>
          <Fila>
            <MiniaturaFoto nombre={p.foto} />
            <View style={{ flex: 1, gap: 2 }}>
              <Titulo>
                {p.codigo} · {p.nombre}
              </Titulo>
              <Texto secundario>
                {p.numPasos} pasos · {describirEncajado(p.encajado)}
              </Texto>
            </View>
          </Fila>
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
