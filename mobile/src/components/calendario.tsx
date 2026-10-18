// Calendario mensual simple (lunes primero). Sin dependencias: funciona en Expo Go.

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatearHoraDe, inicioDelDia, mismoDia, NOMBRES_MES } from '@/domain/horario';

import { colores } from './ui';

const CABECERA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const COLOR_FIN = '#2E7D32';

export function Calendario({
  hoy,
  seleccionado,
  onSeleccionar,
  esLaborable,
  fin,
}: {
  hoy: Date;
  seleccionado: Date | null;
  onSeleccionar: (dia: Date) => void;
  esLaborable: (dia: Date) => boolean;
  /**
   * Momento en que se termina el pedido. Ese día se marca con la hora y los
   * días posteriores no se pueden elegir. null = sin límite.
   */
  fin?: Date | null;
}) {
  const [mes, setMes] = useState(() => new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const primerDiaHoy = inicioDelDia(hoy);
  const diaFin = fin ? inicioDelDia(fin) : null;
  const esMesActual = mes.getFullYear() === hoy.getFullYear() && mes.getMonth() === hoy.getMonth();
  const siguienteMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 1);
  const hayMasMeses = !diaFin || siguienteMes <= diaFin;

  // Huecos antes del día 1 (getDay: 0 = domingo → 6 huecos con lunes primero)
  const huecos = (mes.getDay() + 6) % 7;
  const diasMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celdas: (Date | null)[] = [
    ...Array.from({ length: huecos }, () => null),
    ...Array.from({ length: diasMes }, (_, i) => new Date(mes.getFullYear(), mes.getMonth(), i + 1)),
  ];
  while (celdas.length % 7 !== 0) celdas.push(null);

  const cambiarMes = (delta: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + delta, 1));

  return (
    <View style={{ gap: 8 }}>
      <View style={estilos.cabecera}>
        <Pressable onPress={() => cambiarMes(-1)} disabled={esMesActual} hitSlop={12}>
          <Text style={[estilos.flecha, esMesActual && { opacity: 0.25 }]}>‹</Text>
        </Pressable>
        <Text style={estilos.mes}>
          {NOMBRES_MES[mes.getMonth()]} {mes.getFullYear()}
        </Text>
        <Pressable onPress={() => cambiarMes(1)} disabled={!hayMasMeses} hitSlop={12}>
          <Text style={[estilos.flecha, !hayMasMeses && { opacity: 0.25 }]}>›</Text>
        </Pressable>
      </View>

      <View style={estilos.semana}>
        {CABECERA.map((d) => (
          <Text key={d} style={[estilos.celda, estilos.diaSemana]}>
            {d}
          </Text>
        ))}
      </View>

      {Array.from({ length: celdas.length / 7 }, (_, fila) => (
        <View key={fila} style={estilos.semana}>
          {celdas.slice(fila * 7, fila * 7 + 7).map((dia, i) => {
            if (!dia) return <View key={i} style={estilos.celda} />;
            const pasado = dia < primerDiaHoy;
            const despuesDelFin = diaFin !== null && dia > diaFin;
            const bloqueado = pasado || despuesDelFin;
            const esFin = diaFin !== null && mismoDia(dia, diaFin);
            const laborable = esLaborable(dia);
            const activo = seleccionado !== null && mismoDia(dia, seleccionado);
            const esHoy = mismoDia(dia, hoy);
            return (
              <Pressable
                key={i}
                style={[
                  estilos.celda,
                  estilos.dia,
                  esHoy && estilos.hoy,
                  esFin && estilos.fin,
                  activo && (esFin ? estilos.finActivo : estilos.activo),
                ]}
                disabled={bloqueado}
                onPress={() => onSeleccionar(dia)}
              >
                <Text
                  style={[
                    estilos.numero,
                    (bloqueado || !laborable) && { color: colores.secundario, opacity: bloqueado ? 0.3 : 0.7 },
                    despuesDelFin && { textDecorationLine: 'line-through' },
                    esFin && { color: COLOR_FIN, fontWeight: '700', opacity: 1 },
                    activo && { color: '#FFFFFF', opacity: 1 },
                  ]}
                >
                  {dia.getDate()}
                </Text>
                {esFin && fin && (
                  <Text style={[estilos.horaFin, activo && { color: '#FFFFFF' }]}>🏁{formatearHoraDe(fin)}</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  flecha: { fontSize: 28, color: colores.primario, paddingHorizontal: 8 },
  mes: { fontSize: 17, fontWeight: '600', color: colores.texto, textTransform: 'capitalize' },
  semana: { flexDirection: 'row' },
  celda: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  diaSemana: { fontSize: 12, color: colores.secundario, textAlign: 'center', textAlignVertical: 'center' },
  dia: { borderRadius: 999 },
  hoy: { borderWidth: 1.5, borderColor: colores.primario },
  activo: { backgroundColor: colores.primario },
  fin: { borderWidth: 2, borderColor: COLOR_FIN, borderRadius: 10 },
  finActivo: { backgroundColor: COLOR_FIN },
  numero: { fontSize: 16, color: colores.texto },
  horaFin: { fontSize: 9, color: COLOR_FIN, fontWeight: '600', marginTop: -1 },
});
