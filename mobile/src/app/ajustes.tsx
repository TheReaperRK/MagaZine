import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Boton, Campo, Pantalla, Tarjeta, Texto, Titulo } from '@/components/ui';
import { guardarHorasJornada, obtenerHorasJornada } from '@/db/ajustes';
import { VERSION_ESQUEMA } from '@/db/migraciones';
import { parsearNumero } from '@/domain/formato';
import { useCargar } from '@/hooks/useCargar';

export default function Ajustes() {
  const { db, datos } = useCargar((db) => obtenerHorasJornada(db), []);
  const [horas, setHoras] = useState('');

  useEffect(() => {
    if (datos !== null) setHoras(String(datos));
  }, [datos]);

  async function guardar() {
    const n = parsearNumero(horas);
    if (n === null || n <= 0 || n > 24) {
      Alert.alert('No válido', 'Indica las horas de una jornada (entre 0 y 24).');
      return;
    }
    await guardarHorasJornada(db, n);
    Alert.alert('Guardado', `Jornada de ${n} h.`);
  }

  return (
    <Pantalla>
      <Tarjeta>
        <Titulo>Jornada laboral</Titulo>
        <Texto secundario>Se usa para convertir minutos en jornadas de trabajo.</Texto>
        <Campo etiqueta="Horas por jornada" valor={horas} onCambio={setHoras} teclado="decimal-pad" />
        <Boton titulo="Guardar" onPress={guardar} />
      </Tarjeta>
      <Boton titulo="Copia de seguridad" variante="secundario" onPress={() => router.push('/copia')} />
      <Tarjeta>
        <Titulo>Información</Titulo>
        <Texto secundario>Versión app: {Constants.expoConfig?.version ?? '—'}</Texto>
        <Texto secundario>Versión esquema BD: {VERSION_ESQUEMA}</Texto>
        <Texto secundario>Los datos se guardan solo en este dispositivo.</Texto>
      </Tarjeta>
    </Pantalla>
  );
}
