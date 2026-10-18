// Editor del horario semanal (entrada, salida y descanso de cada día).

import { useState } from 'react';
import { View } from 'react-native';

import {
  formatearHora,
  minutosEfectivos,
  NOMBRES_DIA,
  parsearHora,
  validarJornada,
  type Horario,
  type Jornada,
} from '@/domain/horario';
import { formatearMinutos, parsearEntero } from '@/domain/formato';

import { Boton, Campo, Fila, Selector, Texto } from './ui';

/** Lunes primero, domingo al final. */
const ORDEN = [1, 2, 3, 4, 5, 6, 0];

type FormularioDia = { laborable: boolean; inicio: string; fin: string; descansoInicio: string; descansoMinutos: string };

const aFormulario = (j: Jornada | null): FormularioDia =>
  j
    ? {
        laborable: true,
        inicio: formatearHora(j.inicio),
        fin: formatearHora(j.fin),
        descansoInicio: formatearHora(j.descansoInicio),
        descansoMinutos: String(j.descansoMinutos),
      }
    : { laborable: false, inicio: '7:00', fin: '15:00', descansoInicio: '10:00', descansoMinutos: '20' };

export function EditorHorario({
  horario,
  onGuardar,
}: {
  horario: Horario;
  onGuardar: (h: Horario) => Promise<void>;
}) {
  const [dias, setDias] = useState<FormularioDia[]>(() => horario.map(aFormulario));
  const [error, setError] = useState<string | null>(null);

  const cambiar = (dia: number, parcial: Partial<FormularioDia>) =>
    setDias((d) => d.map((f, i) => (i === dia ? { ...f, ...parcial } : f)));

  async function guardar() {
    const nuevo: Horario = [];
    for (let i = 0; i < 7; i++) {
      const f = dias[i];
      if (!f.laborable) {
        nuevo.push(null);
        continue;
      }
      const j = {
        inicio: parsearHora(f.inicio),
        fin: parsearHora(f.fin),
        descansoInicio: parsearHora(f.descansoInicio),
        descansoMinutos: parsearEntero(f.descansoMinutos),
      };
      if (j.inicio === null || j.fin === null || j.descansoInicio === null || j.descansoMinutos === null) {
        setError(`${NOMBRES_DIA[i]}: revisa las horas (formato 7:00) y los minutos de descanso.`);
        return;
      }
      const e = validarJornada(j as Jornada);
      if (e) {
        setError(`${NOMBRES_DIA[i]}: ${e}`);
        return;
      }
      nuevo.push(j as Jornada);
    }
    setError(null);
    await onGuardar(nuevo);
  }

  return (
    <>
      {ORDEN.map((i) => {
        const f = dias[i];
        const j: Jornada | null =
          f.laborable && parsearHora(f.inicio) !== null && parsearHora(f.fin) !== null
            ? {
                inicio: parsearHora(f.inicio)!,
                fin: parsearHora(f.fin)!,
                descansoInicio: parsearHora(f.descansoInicio) ?? 0,
                descansoMinutos: parsearEntero(f.descansoMinutos) ?? 0,
              }
            : null;
        return (
          <View key={i} style={{ gap: 6, paddingVertical: 6 }}>
            <Fila>
              <View style={{ flex: 1 }}>
                <Texto>{NOMBRES_DIA[i][0].toUpperCase() + NOMBRES_DIA[i].slice(1)}</Texto>
              </View>
              <Selector<'si' | 'no'>
                opciones={[
                  { valor: 'si', etiqueta: 'Laborable' },
                  { valor: 'no', etiqueta: 'Libre' },
                ]}
                valor={f.laborable ? 'si' : 'no'}
                onCambio={(v) => cambiar(i, { laborable: v === 'si' })}
              />
            </Fila>
            {f.laborable && (
              <>
                <Fila>
                  <Campo etiqueta="Entrada" valor={f.inicio} onCambio={(inicio) => cambiar(i, { inicio })} teclado="numbers-and-punctuation" flex />
                  <Campo etiqueta="Salida" valor={f.fin} onCambio={(fin) => cambiar(i, { fin })} teclado="numbers-and-punctuation" flex />
                </Fila>
                <Fila>
                  <Campo
                    etiqueta="Descanso (min)"
                    valor={f.descansoMinutos}
                    onCambio={(descansoMinutos) => cambiar(i, { descansoMinutos })}
                    teclado="number-pad"
                    flex
                  />
                  <Campo
                    etiqueta="Hora descanso"
                    valor={f.descansoInicio}
                    onCambio={(descansoInicio) => cambiar(i, { descansoInicio })}
                    teclado="numbers-and-punctuation"
                    flex
                  />
                </Fila>
                {j && validarJornada(j) === null && (
                  <Texto secundario>Trabajo efectivo: {formatearMinutos(minutosEfectivos(j))}</Texto>
                )}
              </>
            )}
          </View>
        );
      })}
      {error && <Texto>⚠️ {error}</Texto>}
      <Boton titulo="Guardar horario" onPress={guardar} />
    </>
  );
}
