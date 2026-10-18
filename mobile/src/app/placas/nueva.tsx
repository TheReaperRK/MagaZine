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

export default function NuevaPlaca() {
  const db = useSQLiteContext();
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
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
