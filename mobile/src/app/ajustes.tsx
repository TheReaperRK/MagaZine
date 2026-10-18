import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { EditorHorario } from '@/components/editorHorario';
import { Boton, Campo, Pantalla, Tarjeta, Texto, Titulo } from '@/components/ui';
import { guardarHorario, guardarHorasJornada, obtenerHorario, obtenerHorasJornada } from '@/db/ajustes';
import { VERSION_ESQUEMA } from '@/db/migraciones';
import { parsearNumero } from '@/domain/formato';
import { useCargar } from '@/hooks/useCargar';

export default function Ajustes() {
  const { db, datos } = useCargar(
    async (db) => ({ horas: await obtenerHorasJornada(db), horario: await obtenerHorario(db) }),
    [],
  );
  const [horas, setHoras] = useState('');

  useEffect(() => {
    if (datos !== null) setHoras(String(datos.horas));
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
        <Titulo>Horario de trabajo</Titulo>
        <Texto secundario>
          Se usa en la planificación por calendario y en la fecha estimada de fin de los pedidos.
        </Texto>
        {datos && (
          <EditorHorario
            horario={datos.horario}
            onGuardar={async (h) => {
              await guardarHorario(db, h);
              Alert.alert('Guardado', 'Horario actualizado.');
            }}
          />
        )}
      </Tarjeta>
      <Tarjeta>
        <Titulo>Jornada para estimaciones rápidas</Titulo>
        <Texto secundario>Convierte minutos en "jornadas" en los resúmenes (no se usa en el calendario).</Texto>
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
