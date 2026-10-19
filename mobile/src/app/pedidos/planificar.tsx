import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Calendario } from '@/components/calendario';
import { FotoVista } from '@/components/foto';
import { Boton, Campo, Dato, Fila, Pantalla, Tarjeta, Texto, Titulo, Vacio } from '@/components/ui';
import { obtenerHorario, obtenerOperarios } from '@/db/ajustes';
import { obtenerPedido } from '@/db/pedidos';
import { capacidad, describirCajas } from '@/domain/encajado';
import { formatearMinutos, parsearEntero } from '@/domain/formato';
import { formatearPlacas } from '@/domain/paneles';
import {
  diasEntre,
  enJornada,
  formatearDia,
  formatearHora,
  formatearHoraDe,
  inicioDelDia,
  jornadaDe,
  mismoDia,
} from '@/domain/horario';
import {
  finEstimadoPedido,
  OPERARIOS_POR_DEFECTO,
  planDelDia,
  trabajoSiguienteCaja,
  type DatosPlan,
  type Situacion,
} from '@/domain/planificacion';
import { useCargar } from '@/hooks/useCargar';

/** Hora actual, refrescada cada 30 s para que el plan siga "a la hora que es". */
function useAhora() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return ahora;
}

function cuando(fecha: Date, ahora: Date): string {
  const d = diasEntre(ahora, fecha);
  const dia = d === 0 ? 'hoy' : d === 1 ? 'mañana' : formatearDia(fecha);
  return `${dia} a las ${formatearHoraDe(fecha)}`;
}

function textoSituacion(s: Situacion): string {
  return s.cajas !== null
    ? `${s.cajas} ${s.cajas === 1 ? 'caja' : 'cajas'} · ${s.disponibles} placas listas`
    : `${s.disponibles} placas listas`;
}

export default function PlanificarPedido() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pedidoId = Number(id);
  const ahora = useAhora();
  const [dia, setDia] = useState<Date | null>(null);
  // null = aún no se ha tocado: se usan los trabajadores de Ajustes.
  const [operariosEditados, setOperariosEditados] = useState<string | null>(null);

  const { datos } = useCargar(
    async (db) => ({
      detalle: await obtenerPedido(db, pedidoId),
      horario: await obtenerHorario(db),
      operarios: await obtenerOperarios(db),
    }),
    [pedidoId],
  );

  const operariosTexto = operariosEditados ?? String(datos?.operarios ?? OPERARIOS_POR_DEFECTO);
  const operarios = Math.max(1, parsearEntero(operariosTexto) ?? 1);

  const plan: DatosPlan | null = useMemo(() => {
    if (!datos?.detalle) return null;
    const { pedido, pasos, placa, resumen } = datos.detalle;
    return {
      pasos,
      cantidad: pedido.cantidad,
      entregadas: resumen.unidadesEntregadas,
      porCaja: placa.encajado ? capacidad(placa.encajado).porCaja : null,
      horario: datos.horario,
      operarios,
    };
  }, [datos, operarios]);

  if (!datos) return null;
  if (!datos.detalle || !plan) return <Vacio texto="Pedido no encontrado." />;
  const { pedido, placa, pasos } = datos.detalle;

  const fin = finEstimadoPedido(plan, ahora);
  // Último día elegible: el del fin del pedido (si ya está fabricado, solo hoy).
  const limite = fin ?? ahora;
  // Si el fin se adelanta (p. ej. más operarios) y el día elegido queda después, se pasa al día del fin.
  const diaElegido = dia && inicioDelDia(dia) > inicioDelDia(limite) ? inicioDelDia(limite) : dia;
  const delDia = diaElegido ? planDelDia(plan, ahora, diaElegido) : null;
  const esDiaFin = diaElegido !== null && fin !== null && mismoDia(diaElegido, fin);
  const siguiente = trabajoSiguienteCaja(plan);
  const jornadaHoy = jornadaDe(ahora, plan.horario);
  const estado = enJornada(ahora, plan.horario)
    ? 'en jornada'
    : jornadaHoy && ahora.getHours() * 60 + ahora.getMinutes() < jornadaHoy.inicio
      ? `la jornada empieza a las ${formatearHora(jornadaHoy.inicio)}`
      : 'fuera de jornada';

  return (
    <Pantalla>
      <Tarjeta>
        <FotoVista nombre={placa.foto} alto={140} />
        <Titulo>
          {pedido.referencia} · {pedido.cantidad} × {placa.codigo}
        </Titulo>
        <Texto secundario>
          Ahora: {formatearDia(ahora)}, {formatearHoraDe(ahora)} ({estado})
        </Texto>
        {plan.porCaja ? (
          <Texto secundario>📦 {plan.porCaja} placas por caja</Texto>
        ) : (
          <Texto secundario>
            📦 La placa no tiene encajado: se calculan placas, no cajas. Defínelo en la ficha de la placa.
          </Texto>
        )}
        <Campo etiqueta="Operarios trabajando en el pedido" valor={operariosTexto} onCambio={setOperariosEditados} teclado="number-pad" />
        <Dato etiqueta="Pedido completo" valor={fin ? cuando(fin, ahora) : 'ya está fabricado'} />
      </Tarjeta>

      {siguiente && (
        <Tarjeta>
          <Titulo>Siguiente caja ({formatearMinutos(siguiente.minutos)})</Titulo>
          <Texto secundario>Para cerrarla, solo hace falta:</Texto>
          {pasos.map((p, i) =>
            siguiente.placasPorPaso[i] > 0 ? (
              <Texto key={p.id}>
                • {p.nombre}: {formatearPlacas(siguiente.placasPorPaso[i], placa.placasPorPanel)}
              </Texto>
            ) : null,
          )}
        </Tarjeta>
      )}

      <Tarjeta>
        <Titulo>Elige un día</Titulo>
        {fin ? (
          <Texto>
            🏁 Pedido completo: {formatearDia(fin)} a las {formatearHoraDe(fin)}
          </Texto>
        ) : (
          <Texto>🏁 El pedido ya está fabricado.</Texto>
        )}
        <Calendario
          hoy={ahora}
          seleccionado={diaElegido}
          onSeleccionar={setDia}
          esLaborable={(d) => jornadaDe(d, plan.horario) !== null}
          fin={limite}
        />
        <Texto secundario>Los días después del fin no se pueden elegir: el pedido ya estará completado.</Texto>
      </Tarjeta>

      {delDia && diaElegido && (
        <Tarjeta>
          <Titulo>{mismoDia(diaElegido, ahora) ? `Hoy, ${formatearDia(diaElegido)}` : formatearDia(diaElegido)}</Titulo>
          {esDiaFin && fin && (
            <Texto>🏁 Este día se termina el pedido: última caja a las {formatearHoraDe(fin)}.</Texto>
          )}
          {!delDia.laborable ? (
            <Texto>No es día laborable. Al llegar ese día tendrás: {textoSituacion(delDia.inicio)}.</Texto>
          ) : (
            <>
              <Fila>
                <Dato
                  etiqueta={mismoDia(diaElegido, ahora) ? 'Ahora' : 'Al empezar'}
                  valor={textoSituacion(delDia.inicio)}
                />
              </Fila>
              <Fila>
                <Dato etiqueta="Al terminar la jornada" valor={textoSituacion(delDia.fin)} />
              </Fila>

              {delDia.porHora.length > 0 && (
                <View style={{ gap: 4 }}>
                  <Texto secundario>Hora a hora</Texto>
                  {delDia.porHora.map((s) => (
                    <Texto key={s.instante.getTime()}>
                      {formatearHoraDe(s.instante)} → {textoSituacion(s)}
                    </Texto>
                  ))}
                </View>
              )}

              {delDia.cajasDelDia.length > 0 && (
                <View style={{ gap: 4 }}>
                  <Texto secundario>Cajas que se cierran este día</Texto>
                  {delDia.cajasDelDia.map((c) => (
                    <Texto key={c.numero}>
                      Caja {c.numero}
                      {c.llena ? '' : ` (última, ${c.placas} placas)`} lista a las {formatearHoraDe(c.instante)}
                    </Texto>
                  ))}
                </View>
              )}
              {plan.porCaja !== null && delDia.cajasDelDia.length === 0 && delDia.fin.terminadas < pedido.cantidad && (
                <Texto secundario>Este día no se llega a cerrar ninguna caja nueva.</Texto>
              )}
              {plan.porCaja !== null && delDia.fin.disponibles > 0 && (
                <Texto secundario>
                  Si entregas al final del día: {describirCajas(delDia.fin.disponibles, placa.encajado)}
                </Texto>
              )}
            </>
          )}
        </Tarjeta>
      )}

      <Texto secundario>
        Cálculo óptimo: se termina caja a caja (todos los pasos de una caja antes de empezar la siguiente), contando
        lo ya hecho y lo entregado. No incluye festivos ni imprevistos.
      </Texto>
      <Boton titulo="Cambiar horario de trabajo" variante="secundario" onPress={() => router.push('/ajustes')} />
    </Pantalla>
  );
}
