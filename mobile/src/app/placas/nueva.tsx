import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { borrarFoto } from '@/archivos/fotos';
import { EditorEncajado } from '@/components/encajado';
import { FotoEditable } from '@/components/foto';
import { Boton, Campo, Pantalla, Tarjeta, Titulo } from '@/components/ui';
import { crearPlaca } from '@/db/placas';
import { encajadoAFormulario, validarFormularioEncajado } from '@/domain/encajado';
import { parsearEntero } from '@/domain/formato';

export default function NuevaPlaca() {
  const db = useSQLiteContext();
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [placasPorPanel, setPlacasPorPanel] = useState('');
  const [encajado, setEncajado] = useState(encajadoAFormulario(null));
  const [foto, setFoto] = useState<string | null>(null);
  const [fotoEncajado, setFotoEncajado] = useState<string | null>(null);

  // Si se sale sin guardar, borrar las fotos ya hechas para no dejar archivos huérfanos.
  const fotos = useRef({ foto, fotoEncajado, guardada: false });
  fotos.current.foto = foto;
  fotos.current.fotoEncajado = fotoEncajado;
  useEffect(
    () => () => {
      if (!fotos.current.guardada) {
        borrarFoto(fotos.current.foto);
        borrarFoto(fotos.current.fotoEncajado);
      }
    },
    [],
  );

  async function guardar() {
    if (codigo.trim() === '' || nombre.trim() === '') {
      Alert.alert('Faltan datos', 'El código y el nombre son obligatorios.');
      return;
    }
    // Los tiempos se miden por panel: sin placas por panel no se pueden definir los pasos.
    const ppp = parsearEntero(placasPorPanel);
    if (ppp === null || ppp <= 0) {
      Alert.alert('Falta el panel', 'Indica cuántas placas lleva un panel (número entero, p. ej. 12).');
      return;
    }
    const e = validarFormularioEncajado(encajado);
    if (!e.ok) {
      Alert.alert('Encajado no válido', e.error);
      return;
    }
    try {
      const id = await crearPlaca(db, {
        codigo: codigo.trim(),
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        placasPorPanel: ppp,
        encajado: e.encajado,
        foto,
        fotoEncajado,
      });
      fotos.current.guardada = true;
      router.replace({ pathname: '/placas/[id]', params: { id } });
    } catch (err) {
      const msg = String(err).includes('UNIQUE') ? 'Ya existe una placa con ese código.' : String(err);
      Alert.alert('No se pudo guardar', msg);
    }
  }

  return (
    <Pantalla>
      <Tarjeta>
        <Campo etiqueta="Código *" valor={codigo} onCambio={setCodigo} placeholder="Ej: PL-0001" />
        <Campo etiqueta="Nombre *" valor={nombre} onCambio={setNombre} placeholder="Ej: Placa fuente 24V" />
        <Campo
          etiqueta="Placas por panel *"
          valor={placasPorPanel}
          onCambio={setPlacasPorPanel}
          teclado="number-pad"
          placeholder="Ej: 12"
        />
        <Campo etiqueta="Descripción" valor={descripcion} onCambio={setDescripcion} multilinea />
      </Tarjeta>

      <Tarjeta>
        <FotoEditable titulo="Foto de la placa" nombre={foto} onCambiar={async (n) => setFoto(n)} />
      </Tarjeta>

      <Tarjeta>
        <Titulo>Encajado</Titulo>
        <EditorEncajado valor={encajado} onCambio={setEncajado} />
        <FotoEditable titulo="Foto del encajado" nombre={fotoEncajado} onCambiar={async (n) => setFotoEncajado(n)} />
      </Tarjeta>

      <Boton titulo="Guardar y añadir pasos" onPress={guardar} />
    </Pantalla>
  );
}
