import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { EditorHorario } from '@/components/editorHorario';
import { Boton, Campo, Pantalla, Tarjeta, Texto, Titulo } from '@/components/ui';
import { guardarHorario, guardarOperarios, obtenerHorario, obtenerOperarios } from '@/db/ajustes';
import { VERSION_ESQUEMA } from '@/db/migraciones';
import { formatearMinutos } from '@/domain/formato';
import { minutosMediosJornada } from '@/domain/horario';
import { MAX_OPERARIOS, operariosValidos } from '@/domain/planificacion';
import { useCargar } from '@/hooks/useCargar';

export default function Ajustes() {
  const { db, datos, recargar } = useCargar(
    async (db) => ({
      horario: await obtenerHorario(db),
      operarios: await obtenerOperarios(db),
    }),
    [],
  );
  const [operarios, setOperarios] = useState('');

  useEffect(() => {
    if (datos !== null) setOperarios(String(datos.operarios));
  }, [datos]);

  async function guardarTrabajadores() {
    const n = operariosValidos(operarios);
    if (n === null) {
      Alert.alert('No válido', `Indica cuántos trabajadores hay (número entero entre 1 y ${MAX_OPERARIOS}).`);
      return;
    }
    await guardarOperarios(db, n);
    Alert.alert('Guardado', `${n} ${n === 1 ? 'trabajador' : 'trabajadores'} por defecto.`);
  }

  return (
    <Pantalla>
      <Tarjeta>
        <Titulo>Horario de trabajo</Titulo>
        <Texto secundario>
          Se usa en la planificación por calendario, en la fecha estimada de fin de los pedidos y para pasar el
          tiempo a jornadas.
        </Texto>
        {datos && (
          <Texto secundario>
            Jornada media: {formatearMinutos(minutosMediosJornada(datos.horario))} de trabajo efectivo.
          </Texto>
        )}
        {datos && (
          <EditorHorario
            horario={datos.horario}
            onGuardar={async (h) => {
              await guardarHorario(db, h);
              await recargar();
              Alert.alert('Guardado', 'Horario actualizado.');
            }}
          />
        )}
      </Tarjeta>
      <Tarjeta>
        <Titulo>Trabajadores</Titulo>
        <Texto secundario>
          Cuántas personas trabajan en la empresa. Es el nº de operarios por defecto en la planificación por
          calendario (se puede cambiar allí) y en el fin estimado de los pedidos.
        </Texto>
        <Campo etiqueta="Nº de trabajadores" valor={operarios} onCambio={setOperarios} teclado="number-pad" />
        <Boton titulo="Guardar" onPress={guardarTrabajadores} />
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
