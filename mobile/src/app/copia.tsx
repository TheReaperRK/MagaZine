import { useState } from 'react';
import { Alert } from 'react-native';

import { Boton, Pantalla, Tarjeta, Texto, Titulo } from '@/components/ui';
import {
  copiaAnteriorARestauracion,
  deshacerRestauracion,
  elegirCopia,
  exportarCopia,
  restaurarCopia,
} from '@/archivos/copiaSeguridad';
import { obtenerUltimaCopia } from '@/db/ajustes';
import { hayDatos } from '@/db/copiaSeguridad';
import { necesitaCopia, type ResumenCopia } from '@/domain/copiaSeguridad';
import { useCargar } from '@/hooks/useCargar';

function formatearFecha(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
}

function describir(r: ResumenCopia): string {
  return `${r.placas} placas, ${r.pedidos} pedidos, ${r.registros} registros de avance, ${r.entregas} entregas y ${r.fotos} fotos`;
}

export default function CopiaSeguridad() {
  const [ocupado, setOcupado] = useState(false);
  const { db, datos, recargar } = useCargar(
    async (db) => {
      const ultima = await obtenerUltimaCopia(db);
      const anterior = await copiaAnteriorARestauracion();
      return {
        ultima,
        aviso: necesitaCopia(ultima, await hayDatos(db), new Date()),
        anterior: anterior?.ok ? anterior : null,
      };
    },
    [],
  );

  async function conBloqueo(accion: () => Promise<void>) {
    setOcupado(true);
    try {
      await accion();
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
      recargar();
    }
  }

  const exportar = () =>
    conBloqueo(async () => {
      if (!(await exportarCopia(db))) {
        Alert.alert('No disponible', 'Este dispositivo no permite compartir archivos.');
      }
    });

  const restaurar = () =>
    conBloqueo(async () => {
      const leida = await elegirCopia();
      if (!leida) return;
      if (!leida.ok) {
        Alert.alert('Copia no válida', `${leida.error}\n\nNo se ha cambiado nada.`);
        return;
      }
      Alert.alert(
        'Restaurar copia',
        `Copia del ${formatearFecha(leida.copia.creadoEn)} con ${describir(leida.resumen)}.\n\n` +
          'TODOS los datos actuales se sustituirán por los de la copia. ' +
          'Se guardará una copia de lo actual para poder deshacerlo.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Restaurar',
            style: 'destructive',
            onPress: () =>
              conBloqueo(async () => {
                await restaurarCopia(db, leida.copia);
                Alert.alert('Restaurado', 'Los datos se han restaurado correctamente.');
              }),
          },
        ],
      );
    });

  const deshacer = () => {
    if (!datos?.anterior) return;
    Alert.alert(
      'Deshacer restauración',
      `Volver a los datos que había el ${formatearFecha(datos.anterior.copia.creadoEn)} ` +
        `(${describir(datos.anterior.resumen)})? Se perderán los cambios hechos desde la restauración.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Deshacer',
          style: 'destructive',
          onPress: () =>
            conBloqueo(async () => {
              if (await deshacerRestauracion(db)) Alert.alert('Hecho', 'Se han recuperado los datos anteriores.');
            }),
        },
      ],
    );
  };

  return (
    <Pantalla>
      <Tarjeta>
        <Titulo>Tus datos están solo en este dispositivo</Titulo>
        <Texto secundario>
          Si se borra la app o se pierde el móvil, se pierden los datos. Guarda una copia con regularidad en
          Archivos / iCloud Drive, o envíatela por correo o AirDrop.
        </Texto>
        <Texto>{datos?.ultima ? `Última copia: ${formatearFecha(datos.ultima)}` : 'Aún no has hecho ninguna copia.'}</Texto>
        {datos?.aviso && <Texto secundario>⚠️ Conviene hacer una copia ahora.</Texto>}
      </Tarjeta>

      <Boton titulo="Exportar copia de seguridad" onPress={exportar} deshabilitado={ocupado} />

      <Tarjeta>
        <Titulo>Restaurar</Titulo>
        <Texto secundario>
          Sirve para recuperar datos o pasarlos a otro iPhone / Android. Sustituye todos los datos actuales.
        </Texto>
        <Boton titulo="Restaurar desde archivo…" variante="secundario" onPress={restaurar} deshabilitado={ocupado} />
        {datos?.anterior && (
          <Boton titulo="Deshacer última restauración" variante="peligro" onPress={deshacer} deshabilitado={ocupado} />
        )}
      </Tarjeta>
    </Pantalla>
  );
}
