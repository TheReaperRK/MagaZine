import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Keyboard } from 'react-native';

import { ETIQUETA_OPERACION } from '@/components/etiquetas';
import { Boton, Campo, Dato, Fila, Pantalla, Selector, Tarjeta, Texto, Titulo, Vacio } from '@/components/ui';
import {
  agregarPaso,
  agregarPasosImportados,
  contarPedidosDePlaca,
  eliminarPaso,
  eliminarPlaca,
  listarPasosPlaca,
  moverPaso,
  obtenerPlaca,
} from '@/db/placas';
import { minutosPorPlaca, minutosPorUnidad } from '@/domain/calculos';
import { formatearMinutos, parsearEntero, parsearNumero } from '@/domain/formato';
import { interpretarNombre } from '@/domain/importacion';
import { TIPOS_OPERACION, type PasoPlaca, type TipoOperacion } from '@/domain/tipos';
import { elegirYLeerExcel } from '@/excel/leerExcel';
import { useCargar } from '@/hooks/useCargar';

export default function DetallePlaca() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const placaId = Number(id);
  const { db, datos, recargar } = useCargar(
    async (db) => ({
      placa: await obtenerPlaca(db, placaId),
      pasos: await listarPasosPlaca(db, placaId),
    }),
    [placaId],
  );

  if (!datos) return null;
  if (!datos.placa) return <Vacio texto="Placa no encontrada." />;
  const { placa, pasos } = datos;

  async function importarExcel() {
    try {
      const r = await elegirYLeerExcel();
      if (!r) return;
      if (r.pasos.length === 0) {
        Alert.alert('Sin pasos', `No se reconoció ningún paso en "${r.nombreArchivo}".\n\n${resumenErrores(r.errores)}`);
        return;
      }
      const lista = r.pasos.map((p) => `${p.orden}. ${p.nombre}: ${p.loteReferencia} placas = ${p.minutosLote} min`);
      Alert.alert(
        `Importar ${r.pasos.length} pasos`,
        `${lista.join('\n')}${r.errores.length ? `\n\nFilas ignoradas:\n${resumenErrores(r.errores)}` : ''}`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Añadir a la receta',
            onPress: async () => {
              await agregarPasosImportados(db, placaId, r.pasos);
              recargar();
            },
          },
        ],
      );
    } catch (e) {
      Alert.alert('Error al leer el Excel', String(e));
    }
  }

  async function borrarPlaca() {
    if ((await contarPedidosDePlaca(db, placaId)) > 0) {
      Alert.alert('No se puede eliminar', 'Esta placa tiene pedidos. Elimina antes sus pedidos.');
      return;
    }
    Alert.alert('Eliminar placa', `¿Eliminar ${placa.codigo} y todos sus pasos?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await eliminarPlaca(db, placaId);
          router.back();
        },
      },
    ]);
  }

  return (
    <Pantalla>
      <Stack.Screen options={{ title: placa.codigo }} />
      <Tarjeta>
        <Titulo>{placa.nombre}</Titulo>
        {placa.descripcion && <Texto secundario>{placa.descripcion}</Texto>}
        <Fila>
          <Dato etiqueta="Pasos" valor={pasos.length} />
          <Dato etiqueta="Tiempo por placa" valor={formatearMinutos(minutosPorPlaca(pasos))} />
        </Fila>
      </Tarjeta>

      <Boton
        titulo="Nuevo pedido de esta placa"
        deshabilitado={pasos.length === 0}
        onPress={() => router.push({ pathname: '/pedidos/nuevo', params: { placaId } })}
      />

      <Titulo>Pasos del proceso</Titulo>
      {pasos.length === 0 && <Vacio texto="Sin pasos. Añádelos a mano o impórtalos desde un Excel." />}
      {pasos.map((paso, i) => (
        <TarjetaPaso
          key={paso.id}
          paso={paso}
          esPrimero={i === 0}
          esUltimo={i === pasos.length - 1}
          onMover={async (dir) => {
            await moverPaso(db, paso, dir);
            recargar();
          }}
          onEliminar={() =>
            Alert.alert('Eliminar paso', `¿Eliminar "${paso.nombre}"?`, [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Eliminar',
                style: 'destructive',
                onPress: async () => {
                  await eliminarPaso(db, paso);
                  recargar();
                },
              },
            ])
          }
        />
      ))}

      <FormularioPaso
        onGuardar={async (nuevo) => {
          await agregarPaso(db, placaId, nuevo);
          recargar();
        }}
      />
      <Boton titulo="Importar pasos desde Excel" variante="secundario" onPress={importarExcel} />
      <Texto secundario>
        Los cambios en los pasos no afectan a pedidos ya creados (cada pedido guarda su propia copia).
      </Texto>
      <Boton titulo="Eliminar placa" variante="peligro" onPress={borrarPlaca} />
    </Pantalla>
  );
}

function resumenErrores(errores: { fila: number; mensaje: string }[]) {
  const max = 5;
  const lineas = errores.slice(0, max).map((e) => `Fila ${e.fila}: ${e.mensaje}`);
  if (errores.length > max) lineas.push(`… y ${errores.length - max} más`);
  return lineas.join('\n');
}

function TarjetaPaso({
  paso,
  esPrimero,
  esUltimo,
  onMover,
  onEliminar,
}: {
  paso: PasoPlaca;
  esPrimero: boolean;
  esUltimo: boolean;
  onMover: (dir: -1 | 1) => void;
  onEliminar: () => void;
}) {
  return (
    <Tarjeta>
      <Titulo>
        {paso.orden}. {paso.nombre}
      </Titulo>
      <Texto secundario>
        {ETIQUETA_OPERACION[paso.tipo]}
        {paso.componente ? ` · ${paso.componente}` : ''}
      </Texto>
      <Texto>
        {paso.loteReferencia} placas = {paso.minutosLote} min → {formatearMinutos(minutosPorUnidad(paso))} / placa
      </Texto>
      <Fila>
        <Boton titulo="↑" variante="secundario" deshabilitado={esPrimero} onPress={() => onMover(-1)} />
        <Boton titulo="↓" variante="secundario" deshabilitado={esUltimo} onPress={() => onMover(1)} />
        <Boton titulo="Eliminar" variante="peligro" onPress={onEliminar} />
      </Fila>
    </Tarjeta>
  );
}

function FormularioPaso({
  onGuardar,
}: {
  onGuardar: (p: {
    nombre: string;
    tipo: TipoOperacion;
    componente: string | null;
    loteReferencia: number;
    minutosLote: number;
  }) => Promise<void>;
}) {
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoOperacion | null>(null);
  const [componente, setComponente] = useState('');
  const [lote, setLote] = useState('10');
  const [minutos, setMinutos] = useState('');

  function cambiarNombre(v: string) {
    setNombre(v);
    // Sugerir tipo/componente a partir del verbo ("Soldar electrolítico")
    const sugerido = interpretarNombre(v);
    setTipo(sugerido.tipo);
    setComponente(sugerido.componente ?? '');
  }

  async function guardar() {
    const loteN = parsearEntero(lote);
    const minutosN = parsearNumero(minutos);
    if (nombre.trim() === '' || loteN === null || loteN <= 0 || minutosN === null || minutosN < 0) {
      Alert.alert('Datos no válidos', 'Indica nombre, nº de placas (entero > 0) y minutos.');
      return;
    }
    await onGuardar({
      nombre: nombre.trim(),
      tipo: tipo ?? 'otro',
      componente: componente.trim() || null,
      loteReferencia: loteN,
      minutosLote: minutosN,
    });
    Keyboard.dismiss();
    setNombre('');
    setTipo(null);
    setComponente('');
    setMinutos('');
  }

  return (
    <Tarjeta>
      <Titulo>Añadir paso</Titulo>
      <Campo etiqueta="Nombre" valor={nombre} onCambio={cambiarNombre} placeholder="Ej: Puntear electrolítico" />
      <Selector
        opciones={TIPOS_OPERACION.map((t) => ({ valor: t, etiqueta: ETIQUETA_OPERACION[t] }))}
        valor={tipo}
        onCambio={setTipo}
      />
      <Campo etiqueta="Componente" valor={componente} onCambio={setComponente} placeholder="Ej: electrolítico" />
      <Fila>
        <Campo etiqueta="Nº placas" valor={lote} onCambio={setLote} teclado="number-pad" flex />
        <Texto>=</Texto>
        <Campo etiqueta="Minutos" valor={minutos} onCambio={setMinutos} teclado="decimal-pad" flex />
      </Fila>
      <Boton titulo="Añadir paso" onPress={guardar} />
    </Tarjeta>
  );
}
