// Formulario del encajado con el cálculo de placas por caja en vivo.
// Separadores: nº de separadores, placas por lado (7 × 7) y tapa (la tapa ocupa un separador).
// Peines: pisos, peines, largos, placas por alojamiento y tapa (informativa).

import { explicarCapacidad, validarFormularioEncajado, type FormularioEncajado } from '@/domain/encajado';
import type { TipoEncajado } from '@/domain/tipos';

import { Campo, Fila, Selector, Texto } from './ui';

type OpcionTipo = TipoEncajado | 'ninguno';
type OpcionTapa = 'si' | 'no';

export function EditorEncajado({
  valor,
  onCambio,
}: {
  valor: FormularioEncajado;
  onCambio: (v: FormularioEncajado) => void;
}) {
  const cambiar = (parcial: Partial<FormularioEncajado>) => onCambio({ ...valor, ...parcial });
  const validado = validarFormularioEncajado(valor);

  const selectorTapa = (
    <>
      <Texto secundario>¿La caja lleva tapa? *</Texto>
      <Selector<OpcionTapa>
        opciones={[
          { valor: 'no', etiqueta: 'Sin tapa' },
          { valor: 'si', etiqueta: 'Con tapa' },
        ]}
        valor={valor.conTapa === null ? null : valor.conTapa ? 'si' : 'no'}
        onCambio={(t) => cambiar({ conTapa: t === 'si' })}
      />
    </>
  );

  return (
    <>
      <Selector<OpcionTipo>
        opciones={[
          { valor: 'ninguno', etiqueta: 'Sin definir' },
          { valor: 'separadores', etiqueta: 'Por separadores' },
          { valor: 'peines', etiqueta: 'Por peines' },
        ]}
        valor={valor.tipo ?? 'ninguno'}
        onCambio={(t) => cambiar({ tipo: t === 'ninguno' ? null : t })}
      />

      {valor.tipo === 'separadores' && (
        <>
          <Campo
            etiqueta="Separadores"
            valor={valor.pisos}
            onCambio={(pisos) => cambiar({ pisos })}
            teclado="number-pad"
            placeholder="Ej: 16"
          />
          <Fila>
            <Campo
              etiqueta="Placas por lado"
              valor={valor.ladoA}
              onCambio={(ladoA) => cambiar({ ladoA })}
              teclado="number-pad"
              placeholder="7"
              flex
            />
            <Texto>×</Texto>
            <Campo
              etiqueta=" "
              valor={valor.ladoB}
              onCambio={(ladoB) => cambiar({ ladoB })}
              teclado="number-pad"
              placeholder="7"
              flex
            />
          </Fila>
          {selectorTapa}
          {valor.conTapa && <Texto secundario>Con tapa, el último separador hace de tapa y no lleva placas.</Texto>}
        </>
      )}

      {valor.tipo === 'peines' && (
        <>
          <Fila>
            <Campo etiqueta="Pisos" valor={valor.pisos} onCambio={(pisos) => cambiar({ pisos })} teclado="number-pad" placeholder="1" flex />
            <Campo etiqueta="Peines" valor={valor.peines} onCambio={(peines) => cambiar({ peines })} teclado="number-pad" placeholder="4" flex />
            <Campo etiqueta="Largos" valor={valor.largos} onCambio={(largos) => cambiar({ largos })} teclado="number-pad" placeholder="5" flex />
          </Fila>
          <Campo
            etiqueta="Placas por alojamiento"
            valor={valor.porAlojamiento}
            onCambio={(porAlojamiento) => cambiar({ porAlojamiento })}
            teclado="number-pad"
            placeholder="1"
          />
          {selectorTapa}
        </>
      )}

      {valor.tipo === null && <Texto secundario>Elige cómo se encaja esta placa.</Texto>}
      {validado.ok && validado.encajado && <Texto>= {explicarCapacidad(validado.encajado)}</Texto>}
    </>
  );
}
