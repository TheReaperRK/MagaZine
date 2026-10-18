import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Boton, Campo, Pantalla, Tarjeta } from '@/components/ui';
import { crearPlaca } from '@/db/placas';

export default function NuevaPlaca() {
  const db = useSQLiteContext();
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');

  async function guardar() {
    if (codigo.trim() === '' || nombre.trim() === '') {
      Alert.alert('Faltan datos', 'El código y el nombre son obligatorios.');
      return;
    }
    try {
      const id = await crearPlaca(db, {
        codigo: codigo.trim(),
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
      });
      router.replace({ pathname: '/placas/[id]', params: { id } });
    } catch (e) {
      const msg = String(e).includes('UNIQUE') ? 'Ya existe una placa con ese código.' : String(e);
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
      <Boton titulo="Guardar y añadir pasos" onPress={guardar} />
    </Pantalla>
  );
}
