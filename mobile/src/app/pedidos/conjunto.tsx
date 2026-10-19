// Planificación conjunta: 2–3 pedidos activos que comparten operarios.
// Para un día y una hora, qué combinaciones de cajas de cada pedido se pueden tener listas.

import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Calendario } from '@/components/calendario';
import { MiniaturaFoto } from '@/components/foto';
import { Boton, Campo, colores, Fila, Pantalla, Selector, Tarjeta, Texto, Titulo, Vacio } from '@/components/ui';
import { obtenerHorario, obtenerOperarios } from '@/db/ajustes';
import { listarPedidos, obtenerPedido, type PedidoDetalle } from '@/db/pedidos';
import { capacidad } from '@/domain/encajado';
import { formatearMinutos, parsearEntero } from '@/domain/formato';
import {
  formatearDia,
  formatearHoraDe,
  horasElegibles,
  inicioDelDia,
  instanteTrasMinutos,
  jornadaDe,
  minutosTrabajablesEntre,
} from '@/domain/horario';
import { formatearPlacas } from '@/domain/paneles';
import { OPERARIOS_POR_DEFECTO } from '@/domain/planificacion';
import {
  instanteReparto,
  MAX_PEDIDOS_CONJUNTOS,
  minutosReparto,
  nivelesDeCajas,
  opcionesReparto,
  ordenDeTrabajo,
  rellenarReparto,
  type NivelCajas,
  type PedidoConjunto,
  type Reparto,
} from '@/domain/planificacionConjunta';
import { useAhora } from '@/hooks/useAhora';
import { useCargar } from '@/hooks/useCargar';

const porCajaDe = (d: PedidoDetalle) => (d.placa.encajado ? capacidad(d.placa.encajado).porCaja : null);
const nombre = (d: PedidoDetalle) => `${d.pedido.referencia} · ${d.placa.codigo}`;

function textoCajas(n: NivelCajas, porCaja: number): string {
  const cajas = `${n.cajas} ${n.cajas === 1 ? 'caja' : 'cajas'}`;
  if (!n.cierraPedido) return cajas;
  const pico = n.placas % porCaja;
  return pico > 0 ? `${cajas} (la última de ${pico} placas, cierra el pedido)` : `${cajas} (cierra el pedido)`;
}

function cuando(fecha: Date | null): string {
  return fecha ? `${formatearDia(fecha)} a las ${formatearHoraDe(fecha)}` : 'nunca (revisa el horario)';
}

export default function PlanificacionConjunta() {
  const ahora = useAhora();
  /** Ids elegidos; el orden es la prioridad. */
  const [seleccion, setSeleccion] = useState<number[]>([]);
  const [operariosEditados, setOperariosEditados] = useState<string | null>(null);
  const [dia, setDia] = useState<Date | null>(null);
  const [hora, setHora] = useState<number | null>(null);
  /** Reparto ajustado a mano; solo vale para la misma entrada (pedidos, operarios, momento). */
  const [ajuste, setAjuste] = useState<{ clave: string; reparto: Reparto } | null>(null);

  const { datos } = useCargar(async (db) => {
    const detalles: PedidoDetalle[] = [];
    for (const p of await listarPedidos(db, { soloActivos: true })) {
      const d = await obtenerPedido(db, p.id);
      if (d) detalles.push(d);
    }
    return { detalles, horario: await obtenerHorario(db), operarios: await obtenerOperarios(db) };
  }, []);

  const operariosTexto = operariosEditados ?? String(datos?.operarios ?? OPERARIOS_POR_DEFECTO);
  const operarios = Math.max(1, parsearEntero(operariosTexto) ?? 1);

  // Pedidos elegidos (en orden de prioridad) con sus niveles de cajas.
  const elegidos = useMemo(() => {
    if (!datos) return [];
    return seleccion.flatMap((id) => {
      const d = datos.detalles.find((x) => x.pedido.id === id);
      const porCaja = d ? porCajaDe(d) : null;
      if (!d || !porCaja) return [];
      const pedido: PedidoConjunto = {
        pasos: d.pasos,
        cantidad: d.pedido.cantidad,
        entregadas: d.resumen.unidadesEntregadas,
        porCaja,
      };
      return [{ detalle: d, pedido, porCaja, niveles: nivelesDeCajas(pedido) }];
    });
  }, [datos, seleccion]);

  if (!datos) return null;
  const { horario } = datos;
  const niveles = elegidos.map((e) => e.niveles);
  const prioridad = elegidos.map((_, i) => i);

  // Todo terminado: a partir de ahí no hay nada que elegir en el calendario.
  const minutosTodo = niveles.reduce((t, n) => t + n[n.length - 1].minutos, 0);
  const finTodo = elegidos.length > 0 ? instanteTrasMinutos(ahora, minutosTodo / operarios, horario) : null;

  const diaElegido = dia && finTodo && inicioDelDia(dia) > inicioDelDia(finTodo) ? inicioDelDia(finTodo) : dia;
  const horas = diaElegido ? horasElegibles(diaElegido, horario, ahora) : [];
  const instante = horas.find((h) => h.getTime() === hora) ?? horas[horas.length - 1] ?? null;
  const presupuesto = instante ? minutosTrabajablesEntre(ahora, instante, horario) * operarios : 0;

  const opciones = instante && elegidos.length > 0 ? opcionesReparto(niveles, presupuesto) : [];
  const clave = [seleccion.join(','), operarios, instante?.getTime()].join('|');
  const porDefecto = elegidos.length > 0 ? rellenarReparto(niveles, presupuesto, prioridad.map(() => 0), prioridad) : [];
  const reparto = ajuste?.clave === clave ? ajuste.reparto : porDefecto;
  const elegir = (r: Reparto) => setAjuste({ clave, reparto: r });

  const minutosElegidos = elegidos.length > 0 ? minutosReparto(niveles, reparto) : 0;
  const llega = minutosElegidos <= presupuesto + 1e-6;
  const sobra = presupuesto - minutosElegidos;
  const listoReparto = elegidos.length > 0 ? instanteReparto(niveles, reparto, ahora, horario, operarios) : null;
  const orden =
    elegidos.length > 0
      ? ordenDeTrabajo(elegidos.map((e) => e.pedido), niveles, reparto, prioridad, ahora, horario, operarios)
      : [];

  function alternar(id: number) {
    setSeleccion((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < MAX_PEDIDOS_CONJUNTOS ? [...s, id] : s));
  }

  function cambiarCajas(i: number, delta: number) {
    const r = [...reparto];
    r[i] = Math.max(0, Math.min(niveles[i].length - 1, r[i] + delta));
    elegir(r);
  }

  return (
    <Pantalla>
      <Tarjeta>
        <Titulo>1. Elige los pedidos (hasta {MAX_PEDIDOS_CONJUNTOS})</Titulo>
        <Texto secundario>El orden en que los marcas es la prioridad: el 1.º se trabaja primero.</Texto>
        {datos.detalles.length === 0 && <Vacio texto="No hay pedidos activos." />}
        {datos.detalles.map((d) => {
          const posicion = seleccion.indexOf(d.pedido.id);
          const sinEncajado = porCajaDe(d) === null;
          const lleno = posicion < 0 && seleccion.length >= MAX_PEDIDOS_CONJUNTOS;
          return (
            <Pressable
              key={d.pedido.id}
              onPress={() => alternar(d.pedido.id)}
              disabled={sinEncajado || lleno}
              style={[estilos.opcion, posicion >= 0 && estilos.opcionActiva, (sinEncajado || lleno) && { opacity: 0.4 }]}
            >
              <Text style={[estilos.marca, posicion >= 0 && estilos.marcaActiva]}>
                {posicion >= 0 ? posicion + 1 : ''}
              </Text>
              <MiniaturaFoto nombre={d.placa.foto} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={estilos.opcionTitulo}>
                  {d.pedido.referencia} · {d.pedido.cantidad} × {d.placa.codigo}
                </Text>
                <Text style={estilos.opcionTexto}>
                  {sinEncajado
                    ? 'Sin encajado: defínelo en la placa para planificar por cajas'
                    : `Entregadas ${d.resumen.unidadesEntregadas}/${d.pedido.cantidad} · quedan ${formatearMinutos(d.resumen.minutosRestantes)}`}
                  {d.pedido.fechaObjetivo ? ` · Entrega ${d.pedido.fechaObjetivo}` : ''}
                </Text>
              </View>
            </Pressable>
          );
        })}
        <Campo
          etiqueta="Operarios trabajando en estos pedidos"
          valor={operariosTexto}
          onCambio={setOperariosEditados}
          teclado="number-pad"
        />
      </Tarjeta>

      {elegidos.length > 0 && (
        <Tarjeta>
          <Titulo>2. ¿Para cuándo?</Titulo>
          <Texto>🏁 Todos terminados: {cuando(finTodo)}</Texto>
          <Calendario
            hoy={ahora}
            seleccionado={diaElegido}
            onSeleccionar={setDia}
            esLaborable={(d) => jornadaDe(d, horario) !== null}
            fin={finTodo}
          />
          {diaElegido && horas.length === 0 && <Texto secundario>Ese día no queda jornada: elige otro.</Texto>}
          {horas.length > 0 && (
            <>
              <Texto secundario>Hora de la entrega</Texto>
              <Selector
                opciones={horas.map((h) => ({ valor: h.getTime(), etiqueta: formatearHoraDe(h) }))}
                valor={instante?.getTime() ?? null}
                onCambio={setHora}
              />
            </>
          )}
        </Tarjeta>
      )}

      {instante && elegidos.length > 0 && (
        <>
          <Tarjeta>
            <Titulo>3. Opciones para el {cuando(instante)}</Titulo>
            <Texto secundario>
              {formatearMinutos(presupuesto / operarios)} de trabajo hasta entonces
              {operarios > 1 ? ` × ${operarios} operarios` : ''}. Cajas listas para entregar, contando lo ya hecho.
            </Texto>
            {opciones.map((o) => {
              const activa = o.join(',') === reparto.join(',');
              return (
                <Pressable key={o.join(',')} onPress={() => elegir(o)} style={[estilos.opcion, activa && estilos.opcionActiva]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    {elegidos.map((e, i) => (
                      <Text key={e.detalle.pedido.id} style={estilos.opcionTexto}>
                        <Text style={estilos.opcionTitulo}>{textoCajas(e.niveles[o[i]], e.porCaja)}</Text> de{' '}
                        {nombre(e.detalle)}
                      </Text>
                    ))}
                  </View>
                  {activa && <Text style={{ color: colores.primario, fontSize: 18 }}>✓</Text>}
                </Pressable>
              );
            })}
          </Tarjeta>

          <Tarjeta>
            <Titulo>4. Ajusta el reparto</Titulo>
            {elegidos.map((e, i) => {
              const n = e.niveles[reparto[i]];
              const yaListas = e.niveles[0].cajas;
              return (
                <View key={e.detalle.pedido.id} style={{ gap: 4 }}>
                  <Texto>
                    {i + 1}. {nombre(e.detalle)}
                  </Texto>
                  <Fila>
                    <Pressable
                      onPress={() => cambiarCajas(i, -1)}
                      disabled={reparto[i] === 0}
                      style={[estilos.paso, reparto[i] === 0 && { opacity: 0.3 }]}
                      hitSlop={6}
                    >
                      <Text style={estilos.pasoTexto}>−</Text>
                    </Pressable>
                    <View style={{ flex: 1, alignItems: 'center' }}>
                      <Text style={estilos.opcionTitulo}>{textoCajas(n, e.porCaja)}</Text>
                      <Text style={estilos.opcionTexto}>
                        {n.placas} placas{yaListas > 0 ? ` · ${yaListas} ${yaListas === 1 ? 'caja ya lista' : 'cajas ya listas'}` : ''}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => cambiarCajas(i, 1)}
                      disabled={reparto[i] >= e.niveles.length - 1}
                      style={[estilos.paso, reparto[i] >= e.niveles.length - 1 && { opacity: 0.3 }]}
                      hitSlop={6}
                    >
                      <Text style={estilos.pasoTexto}>+</Text>
                    </Pressable>
                  </Fila>
                </View>
              );
            })}
            {llega ? (
              <Texto>
                ✅ Llega. {sobra >= 1 ? `Sobran ${formatearMinutos(sobra / operarios)}. ` : ''}Listo {cuando(listoReparto)}.
              </Texto>
            ) : (
              <Texto>
                ⚠️ No llega: faltan {formatearMinutos(-sobra / operarios)}. Estaría listo {cuando(listoReparto)}.
              </Texto>
            )}
            {llega && sobra >= 1 && (
              <Boton
                titulo="Aprovechar el tiempo que sobra"
                variante="secundario"
                onPress={() => elegir(rellenarReparto(niveles, presupuesto, reparto, prioridad))}
              />
            )}
          </Tarjeta>

          <Tarjeta>
            <Titulo>Qué hacer, en orden</Titulo>
            <Texto secundario>Todos los operarios con un pedido, caja a caja, y luego con el siguiente.</Texto>
            {orden.map((o) => {
              const e = elegidos[o.pedido];
              if (o.minutos <= 0) {
                return (
                  <Texto key={o.pedido}>
                    • {nombre(e.detalle)}: ya está listo, no hay que hacer nada.
                  </Texto>
                );
              }
              return (
                <View key={o.pedido} style={{ gap: 2 }}>
                  <Texto>
                    • {nombre(e.detalle)} ({formatearMinutos(o.minutos / operarios)}) → listo {cuando(o.listo)}
                  </Texto>
                  {e.detalle.pasos.map((p, k) =>
                    o.placasPorPaso[k] > 0 ? (
                      <Texto key={p.id} secundario>
                        {'    '}
                        {p.nombre}: {formatearPlacas(o.placasPorPaso[k], e.detalle.placa.placasPorPanel)}
                      </Texto>
                    ) : null,
                  )}
                </View>
              );
            })}
          </Tarjeta>
        </>
      )}

      <Texto secundario>
        Solo se cuentan cajas completas. La última caja de un pedido (incompleta) solo sale cuando cierra el pedido.
        Supone que los operarios pueden trabajar en cualquier pedido y paso. No incluye festivos ni imprevistos.
      </Texto>
      <Boton titulo="Cambiar horario o trabajadores" variante="secundario" onPress={() => router.push('/ajustes')} />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    padding: 10,
  },
  opcionActiva: { borderColor: colores.primario, borderWidth: 2, padding: 9 },
  opcionTitulo: { fontSize: 15, fontWeight: '600', color: colores.texto },
  opcionTexto: { fontSize: 13, color: colores.secundario },
  marca: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colores.borde,
    textAlign: 'center',
    lineHeight: 21,
    fontWeight: '700',
    color: '#FFFFFF',
    overflow: 'hidden',
  },
  marcaActiva: { backgroundColor: colores.primario, borderColor: colores.primario },
  paso: {
    width: 44,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pasoTexto: { fontSize: 22, fontWeight: '600', color: colores.primario },
});
