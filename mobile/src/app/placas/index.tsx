import { router } from 'expo-router';

import { Boton, Pantalla, Tarjeta, Texto, Titulo, Vacio } from '@/components/ui';
import { listarPlacas } from '@/db/placas';
import { useCargar } from '@/hooks/useCargar';

export default function ListaPlacas() {
  const { datos: placas, error } = useCargar((db) => listarPlacas(db), []);

  return (
    <Pantalla>
      <Boton titulo="+ Nueva placa" onPress={() => router.push('/placas/nueva')} />
      {error && <Texto>{error}</Texto>}
      {placas?.length === 0 && <Vacio texto="Aún no hay placas. Crea la primera con sus pasos de proceso." />}
      {placas?.map((p) => (
        <Tarjeta key={p.id} onPress={() => router.push({ pathname: '/placas/[id]', params: { id: p.id } })}>
          <Titulo>
            {p.codigo} · {p.nombre}
          </Titulo>
          <Texto secundario>{p.numPasos} pasos</Texto>
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
