import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Keyboard, View } from 'react-native';

import { borrarFoto } from '@/archivos/fotos';
import { EditorEncajado } from '@/components/encajado';
import { ETIQUETA_OPERACION } from '@/components/etiquetas';
import { FotoEditable } from '@/components/foto';
import { Boton, Campo, Dato, Fila, Pantalla, Selector, Tarjeta, Texto, Titulo, Vacio } from '@/components/ui';
import {
  actualizarEncajado,
  actualizarFoto,
  actualizarPaso,
  actualizarPlacasPorPanel,
  agregarPaso,
  agregarPasosImportados,
  aplicarPasoAPedidosActivos,
  contarPedidosActivosConPaso,
  contarPedidosDePlaca,
  type NuevoPaso,
  eliminarPaso,
  eliminarPlaca,
  listarPasosPlaca,
  moverPaso,
  obtenerPlaca,
} from '@/db/placas';
import { minutosPorPlaca, minutosPorUnidad } from '@/domain/calculos';
import {
  describirEncajado,
  encajadoAFormulario,
  explicarCapacidad,
  validarFormularioEncajado,
} from '@/domain/encajado';
import { formatearMinutos, parsearEntero, parsearNumero } from '@/domain/formato';
import { convertirImportados, interpretarNombre } from '@/domain/importacion';
import { describirTiempoPaso, tiempoEnPaneles } from '@/domain/paneles';
import { TIPOS_OPERACION, type Encajado, type PasoPlaca, type Placa, type TipoOperacion } from '@/domain/tipos';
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
      const conversion = convertirImportados(r.pasos, placa.placasPorPanel);
      if (!conversion.ok) {
        Alert.alert('No se puede importar', conversion.error);
        return;
      }
      const lista = conversion.pasos.map((p, i) => `${i + 1}. ${p.nombre}: ${describirTiempoPaso(p)}`);
      const avisoPanel =
        placa.placasPorPanel === null && conversion.placasPorPanel !== null
          ? `\n\nSe guardará en la placa: ${conversion.placasPorPanel} placas por panel.`
          : '';
      Alert.alert(
        `Importar ${conversion.pasos.length} pasos`,
        `${lista.join('\n')}${avisoPanel}${r.errores.length ? `\n\nFilas ignoradas:\n${resumenErrores(r.errores)}` : ''}`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Añadir a la receta',
            onPress: async () => {
              await agregarPasosImportados(db, placaId, conversion.pasos, conversion.placasPorPanel);
              recargar();
            },
          },
        ],
      );
    } catch (e) {
      Alert.alert('Error al leer el Excel', String(e));
    }
  }

  /** Guarda el paso y, si hay pedidos en curso con esta placa, pregunta si aplicarlo también a ellos. */
  async function editarPaso(paso: PasoPlaca, nuevo: NuevoPaso): Promise<boolean> {
    const activos = await contarPedidosActivosConPaso(db, paso.id);
    const guardarSolo = async (aplicarAPedidos: boolean) => {
      await db.withTransactionAsync(async () => {
        await actualizarPaso(db, paso.id, nuevo);
        if (aplicarAPedidos) await aplicarPasoAPedidosActivos(db, paso.id, nuevo);
      });
      await recargar();
    };

    if (activos === 0) {
      await guardarSolo(false);
      return true;
    }
    return new Promise((resolver) =>
      Alert.alert(
        'Pedidos en curso',
        `Hay ${activos} ${activos === 1 ? 'pedido en curso' : 'pedidos en curso'} de esta placa. ` +
          '¿Aplicar también el cambio a esos pedidos? (lo ya registrado como hecho no cambia; ' +
          'solo se recalculan los tiempos)',
        [
          { text: 'Cancelar', style: 'cancel', onPress: () => resolver(false) },
          {
            text: 'Solo la placa',
            onPress: async () => {
              await guardarSolo(false);
              resolver(true);
            },
          },
          {
            text: 'Placa y pedidos',
            onPress: async () => {
              await guardarSolo(true);
              resolver(true);
            },
          },
        ],
      ),
    );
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
          borrarFoto(placa.foto);
          borrarFoto(placa.fotoEncajado);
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
        <Boton
          titulo="Editar código, nombre y descripción"
          variante="secundario"
          onPress={() => router.push({ pathname: '/placas/editar', params: { id: placaId } })}
        />
        <Fila>
          <Dato etiqueta="Pasos" valor={pasos.length} />
          {placa.placasPorPanel ? (
            <Dato etiqueta="Tiempo por panel" valor={formatearMinutos(minutosPorPlaca(pasos) * placa.placasPorPanel)} />
          ) : (
            <Dato etiqueta="Tiempo por panel" valor="—" />
          )}
        </Fila>
        <EditorPanel
          placasPorPanel={placa.placasPorPanel}
          onGuardar={async (n) => {
            await actualizarPlacasPorPanel(db, placaId, n);
            await recargar();
          }}
        />
        <FotoEditable
          titulo="Foto de la placa"
          nombre={placa.foto}
          onCambiar={async (n) => {
            await actualizarFoto(db, placaId, 'foto', n);
            await recargar();
          }}
        />
      </Tarjeta>

      <TarjetaEncajado
        placa={placa}
        onGuardar={async (e) => {
          await actualizarEncajado(db, placaId, e);
          await recargar();
        }}
        onCambiarFoto={async (n) => {
          await actualizarFoto(db, placaId, 'fotoEncajado', n);
          await recargar();
        }}
      />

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
          placasPorPanel={placa.placasPorPanel}
          esPrimero={i === 0}
          esUltimo={i === pasos.length - 1}
          onMover={async (dir) => {
            await moverPaso(db, paso, dir);
            recargar();
          }}
          onEditar={(nuevo) => editarPaso(paso, nuevo)}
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
        placasPorPanel={placa.placasPorPanel}
        onGuardar={async (nuevo) => {
          await agregarPaso(db, placaId, nuevo);
          recargar();
        }}
      />
      <Boton titulo="Importar pasos desde Excel" variante="secundario" onPress={importarExcel} />
      <Texto secundario>
        Cada pedido guarda su propia copia de los pasos. Al editar un paso se puede aplicar el cambio también a los
        pedidos en curso.
      </Texto>
      <Boton titulo="Eliminar placa" variante="peligro" onPress={borrarPlaca} />
    </Pantalla>
  );
}

/** Placas por panel: se ve y se edita en la cabecera de la placa. */
function EditorPanel({
  placasPorPanel,
  onGuardar,
}: {
  placasPorPanel: number | null;
  onGuardar: (n: number | null) => Promise<void>;
}) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');

  async function guardar() {
    const n = parsearEntero(texto);
    if (n === null || n <= 0) {
      Alert.alert('Panel no válido', 'Indica cuántas placas lleva un panel (número entero mayor que 0).');
      return;
    }
    try {
      await onGuardar(n);
      Keyboard.dismiss();
      setEditando(false);
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  }

  if (editando) {
    return (
      <>
        <Campo etiqueta="Placas por panel" valor={texto} onCambio={setTexto} teclado="number-pad" placeholder="Ej: 12" />
        <Texto secundario>Los pasos definidos en paneles mantienen sus minutos por panel.</Texto>
        <Fila>
          <Boton titulo="Cancelar" variante="secundario" onPress={() => setEditando(false)} />
          <Boton titulo="Guardar" onPress={guardar} />
        </Fila>
      </>
    );
  }
  return (
    <Fila>
      <View style={{ flex: 1 }}>
        <Texto>
          {placasPorPanel ? `Panel: ${placasPorPanel} placas` : '⚠️ Falta indicar cuántas placas lleva un panel'}
        </Texto>
      </View>
      <Boton
        titulo={placasPorPanel ? 'Cambiar' : 'Indicar'}
        variante="secundario"
        onPress={() => {
          setTexto(placasPorPanel ? String(placasPorPanel) : '');
          setEditando(true);
        }}
      />
    </Fila>
  );
}

function TarjetaEncajado({
  placa,
  onGuardar,
  onCambiarFoto,
}: {
  placa: Placa;
  onGuardar: (e: Encajado | null) => Promise<void>;
  onCambiarFoto: (nombre: string | null) => Promise<void>;
}) {
  const [editando, setEditando] = useState(false);
  const [formulario, setFormulario] = useState(encajadoAFormulario(placa.encajado));

  async function guardar() {
    const r = validarFormularioEncajado(formulario);
    if (!r.ok) {
      Alert.alert('Encajado no válido', r.error);
      return;
    }
    await onGuardar(r.encajado);
    Keyboard.dismiss();
    setEditando(false);
  }

  return (
    <Tarjeta>
      <Titulo>Encajado</Titulo>
      {editando ? (
        <>
          <EditorEncajado valor={formulario} onCambio={setFormulario} />
          <Fila>
            <Boton titulo="Cancelar" variante="secundario" onPress={() => setEditando(false)} />
            <Boton titulo="Guardar" onPress={guardar} />
          </Fila>
        </>
      ) : (
        <>
          <Texto>{describirEncajado(placa.encajado)}</Texto>
          {placa.encajado && <Texto secundario>{explicarCapacidad(placa.encajado)}</Texto>}
          <Boton
            titulo={placa.encajado ? 'Editar encajado' : 'Definir encajado'}
            variante="secundario"
            onPress={() => {
              setFormulario(encajadoAFormulario(placa.encajado));
              setEditando(true);
            }}
          />
        </>
      )}
      <FotoEditable titulo="Foto del encajado" nombre={placa.fotoEncajado} onCambiar={onCambiarFoto} />
    </Tarjeta>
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
  placasPorPanel,
  esPrimero,
  esUltimo,
  onMover,
  onEliminar,
  onEditar,
}: {
  paso: PasoPlaca;
  placasPorPanel: number | null;
  esPrimero: boolean;
  esUltimo: boolean;
  onMover: (dir: -1 | 1) => void;
  onEliminar: () => void;
  /** Devuelve true si se guardó (para cerrar el formulario). */
  onEditar: (p: NuevoPaso) => Promise<boolean>;
}) {
  const [editando, setEditando] = useState(false);

  if (editando) {
    return (
      <FormularioPaso
        titulo={`Editar paso ${paso.orden}`}
        textoBoton="Guardar cambios"
        inicial={paso}
        placasPorPanel={placasPorPanel}
        onCancelar={() => setEditando(false)}
        onGuardar={async (nuevo) => {
          if (await onEditar(nuevo)) setEditando(false);
        }}
      />
    );
  }

  return (
    <Tarjeta>
      <Titulo>
        {paso.orden}. {paso.nombre}
      </Titulo>
      <Texto secundario>
        {ETIQUETA_OPERACION[paso.tipo]}
        {paso.componente ? ` · ${paso.componente}` : ''}
      </Texto>
      <Texto>{describirTiempoPaso(paso)}</Texto>
      {placasPorPanel ? (
        <Texto secundario>→ {formatearMinutos(minutosPorUnidad(paso) * placasPorPanel)} / panel</Texto>
      ) : null}
      {!paso.panelesReferencia && (
        <Texto secundario>Definido en placas: edítalo para pasarlo a paneles.</Texto>
      )}
      <Fila>
        <Boton titulo="↑" variante="secundario" deshabilitado={esPrimero} onPress={() => onMover(-1)} />
        <Boton titulo="↓" variante="secundario" deshabilitado={esUltimo} onPress={() => onMover(1)} />
        <Boton titulo="Editar" variante="secundario" onPress={() => setEditando(true)} />
        <Boton titulo="Eliminar" variante="peligro" onPress={onEliminar} />
      </Fila>
    </Tarjeta>
  );
}

/** Formulario para añadir un paso nuevo o, con `inicial`, editar uno existente. */
function FormularioPaso({
  onGuardar,
  inicial,
  placasPorPanel,
  titulo = 'Añadir paso',
  textoBoton = 'Añadir paso',
  onCancelar,
}: {
  onGuardar: (p: NuevoPaso) => Promise<void>;
  inicial?: NuevoPaso;
  /** Los tiempos se piden por panel: sin placas por panel no se puede definir el paso. */
  placasPorPanel: number | null;
  titulo?: string;
  textoBoton?: string;
  onCancelar?: () => void;
}) {
  const inicialEnPaneles = inicial && placasPorPanel ? tiempoEnPaneles(inicial, placasPorPanel) : null;
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [tipo, setTipo] = useState<TipoOperacion | null>(inicial?.tipo ?? null);
  const [componente, setComponente] = useState(inicial?.componente ?? '');
  const [paneles, setPaneles] = useState(inicialEnPaneles ? String(inicialEnPaneles.paneles) : '');
  const [minutos, setMinutos] = useState(
    inicialEnPaneles ? String(inicialEnPaneles.minutos).replace('.', ',') : '',
  );

  function cambiarNombre(v: string) {
    setNombre(v);
    // Al añadir, sugerir tipo/componente a partir del verbo ("Soldar electrolítico").
    // Al editar no, para no pisar lo que ya estaba elegido.
    if (inicial) return;
    const sugerido = interpretarNombre(v);
    setTipo(sugerido.tipo);
    setComponente(sugerido.componente ?? '');
  }

  const panelesN = parsearEntero(paneles);
  const minutosN = parsearNumero(minutos);
  const valido = placasPorPanel !== null && panelesN !== null && panelesN > 0 && minutosN !== null && minutosN >= 0;
  const vistaPrevia = valido
    ? `${formatearMinutos(minutosN / panelesN)} por panel · ${panelesN * placasPorPanel} placas`
    : null;

  if (!placasPorPanel) {
    return (
      <Tarjeta>
        <Titulo>{titulo}</Titulo>
        <Texto>Los tiempos se indican por panel. Indica primero cuántas placas lleva un panel (arriba, en la ficha).</Texto>
        {onCancelar && <Boton titulo="Cerrar" variante="secundario" onPress={onCancelar} />}
      </Tarjeta>
    );
  }

  async function guardar() {
    if (nombre.trim() === '' || !valido || placasPorPanel === null) {
      Alert.alert('Datos no válidos', 'Indica nombre, nº de paneles (entero > 0) y minutos.');
      return;
    }
    await onGuardar({
      nombre: nombre.trim(),
      tipo: tipo ?? 'otro',
      componente: componente.trim() || null,
      loteReferencia: panelesN! * placasPorPanel,
      minutosLote: minutosN!,
      panelesReferencia: panelesN,
    });
    Keyboard.dismiss();
    if (inicial) return; // al editar, el formulario lo cierra quien lo abrió
    setNombre('');
    setTipo(null);
    setComponente('');
    setPaneles('');
    setMinutos('');
  }

  return (
    <Tarjeta>
      <Titulo>{titulo}</Titulo>
      <Campo etiqueta="Nombre" valor={nombre} onCambio={cambiarNombre} placeholder="Ej: Puntear electrolítico" />
      <Selector
        opciones={TIPOS_OPERACION.map((t) => ({ valor: t, etiqueta: ETIQUETA_OPERACION[t] }))}
        valor={tipo}
        onCambio={setTipo}
      />
      <Campo etiqueta="Componente" valor={componente} onCambio={setComponente} placeholder="Ej: electrolítico" />
      <Fila>
        <Campo
          etiqueta={`Nº paneles (${placasPorPanel} placas)`}
          valor={paneles}
          onCambio={setPaneles}
          teclado="number-pad"
          placeholder="Ej: 50"
          flex
        />
        <Texto>=</Texto>
        <Campo etiqueta="Minutos" valor={minutos} onCambio={setMinutos} teclado="decimal-pad" flex />
      </Fila>
      {vistaPrevia && <Texto secundario>→ {vistaPrevia}</Texto>}
      <Fila>
        {onCancelar && <Boton titulo="Cancelar" variante="secundario" onPress={onCancelar} />}
        <Boton titulo={textoBoton} onPress={guardar} />
      </Fila>
    </Tarjeta>
  );
}
