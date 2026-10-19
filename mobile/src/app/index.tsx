import { router } from 'expo-router';

import { Boton, Dato, Fila, Pantalla, Tarjeta, Texto, Titulo } from '@/components/ui';
import { obtenerHorario, obtenerOperarios, obtenerUltimaCopia } from '@/db/ajustes';
import { hayDatos } from '@/db/copiaSeguridad';
import { listarPedidos } from '@/db/pedidos';
import { cargaDeTrabajo } from '@/domain/calculos';
import { necesitaCopia } from '@/domain/copiaSeguridad';
import { formatearJornadasDeMinutos, formatearMinutos } from '@/domain/formato';
import { minutosMediosJornada } from '@/domain/horario';
import { useCargar } from '@/hooks/useCargar';

export default function Inicio() {
  const { datos } = useCargar(async (db) => {
    const activos = await listarPedidos(db, { soloActivos: true });
    return {
      pedidosActivos: activos.length,
      minutosRestantes: activos
        .filter((p) => p.estado !== 'completado')
        .reduce((t, p) => t + p.resumen.minutosRestantes, 0),
      pendientesEntrega: activos.reduce((t, p) => t + p.resumen.unidadesDisponibles, 0),
      minutosJornada: minutosMediosJornada(await obtenerHorario(db)),
      trabajadores: await obtenerOperarios(db),
      avisoCopia: necesitaCopia(await obtenerUltimaCopia(db), await hayDatos(db), new Date()),
    };
  }, []);
  const carga = datos ? cargaDeTrabajo(datos.minutosRestantes, datos.trabajadores) : null;

  return (
    <Pantalla>
      {datos?.avisoCopia && (
        <Tarjeta onPress={() => router.push('/copia')}>
          <Titulo>⚠️ Haz una copia de seguridad</Titulo>
          <Texto secundario>Hace más de una semana (o nunca) que no guardas tus datos. Toca aquí.</Texto>
        </Tarjeta>
      )}

      <Tarjeta>
        <Titulo>Carga de trabajo</Titulo>
        <Fila>
          <Dato etiqueta="Pedidos activos" valor={datos?.pedidosActivos ?? '—'} />
          <Dato etiqueta="Listas para entregar" valor={datos?.pendientesEntrega ?? '—'} />
        </Fila>
        <Dato
          etiqueta={
            carga && carga.trabajadores > 1 ? `Tiempo restante con ${carga.trabajadores} trabajadores` : 'Tiempo restante'
          }
          valor={carga ? formatearMinutos(carga.minutosPorTrabajador) : '—'}
        />
        {datos && carga && carga.minutosTotales > 0 && (
          <>
            <Texto>
              ≈ {formatearJornadasDeMinutos(carga.minutosPorTrabajador, datos.minutosJornada)}
              {datos.minutosJornada > 0 ? ` (jornada media de ${formatearMinutos(datos.minutosJornada)})` : ''}
            </Texto>
            {carga.trabajadores > 1 && (
              <Texto secundario>
                Total de trabajo: {formatearMinutos(carga.minutosTotales)} ·{' '}
                {formatearJornadasDeMinutos(carga.minutosTotales, datos.minutosJornada)}
              </Texto>
            )}
          </>
        )}
      </Tarjeta>

      <Boton titulo="Pedidos" onPress={() => router.push('/pedidos')} />
      <Boton titulo="Placas y procesos" onPress={() => router.push('/placas')} />
      <Boton titulo="Nuevo pedido" variante="secundario" onPress={() => router.push('/pedidos/nuevo')} />
      <Boton titulo="Ajustes y copia de seguridad" variante="secundario" onPress={() => router.push('/ajustes')} />
    </Pantalla>
  );
}
