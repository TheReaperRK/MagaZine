// Foto editable: muestra la imagen, permite hacer/elegir otra, quitarla y verla a pantalla completa.

import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { borrarFoto, obtenerFoto, uriFoto, type OrigenFoto } from '@/archivos/fotos';

import { Boton, colores, Fila, Texto } from './ui';

export function FotoEditable({
  titulo,
  nombre,
  onCambiar,
}: {
  titulo: string;
  /** Nombre del archivo en la carpeta de fotos, o null si no hay. */
  nombre: string | null;
  /** Guarda el nuevo nombre (o null al quitarla). La foto anterior se borra después. */
  onCambiar: (nombre: string | null) => Promise<void>;
}) {
  const [ocupado, setOcupado] = useState(false);
  const [ampliada, setAmpliada] = useState(false);

  async function desde(origen: OrigenFoto) {
    setOcupado(true);
    try {
      const r = await obtenerFoto(origen);
      if (!r) return;
      if (!r.ok) {
        Alert.alert('No se pudo añadir la foto', r.error);
        return;
      }
      const anterior = nombre;
      try {
        await onCambiar(r.nombre);
      } catch (e) {
        borrarFoto(r.nombre); // no dejar archivos huérfanos
        throw e;
      }
      borrarFoto(anterior);
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  function elegirOrigen() {
    // Máx. 3 botones para que también funcione igual en Android.
    Alert.alert(titulo, undefined, [
      { text: 'Hacer foto', onPress: () => desde('camara') },
      { text: 'Elegir de la galería', onPress: () => desde('galeria') },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  function quitar() {
    Alert.alert('Quitar foto', `¿Quitar la ${titulo.toLowerCase()}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Quitar',
        style: 'destructive',
        onPress: async () => {
          const anterior = nombre;
          await onCambiar(null);
          borrarFoto(anterior);
        },
      },
    ]);
  }

  return (
    <View style={{ gap: 6 }}>
      <Texto secundario>{titulo}</Texto>
      {nombre ? (
        <Pressable onPress={() => setAmpliada(true)}>
          <Image source={{ uri: uriFoto(nombre) }} style={estilos.miniatura} resizeMode="cover" />
        </Pressable>
      ) : (
        <Pressable onPress={elegirOrigen} style={estilos.vacia} disabled={ocupado}>
          {ocupado ? <ActivityIndicator /> : <Text style={estilos.vaciaTexto}>＋ Añadir foto</Text>}
        </Pressable>
      )}
      {nombre && (
        <Fila>
          <Boton titulo="Cambiar" variante="secundario" onPress={elegirOrigen} deshabilitado={ocupado} />
          <Boton titulo="Quitar" variante="secundario" onPress={quitar} deshabilitado={ocupado} />
        </Fila>
      )}

      <Modal visible={ampliada} animationType="fade" onRequestClose={() => setAmpliada(false)}>
        <Pressable style={estilos.ampliadaFondo} onPress={() => setAmpliada(false)}>
          {nombre && <Image source={{ uri: uriFoto(nombre) }} style={estilos.ampliada} resizeMode="contain" />}
          <Text style={estilos.ampliadaCerrar}>Toca para cerrar</Text>
        </Pressable>
      </Modal>
    </View>
  );
}

/** Foto de solo lectura; al tocarla se ve a pantalla completa. No muestra nada si no hay foto. */
export function FotoVista({ nombre, alto = 160 }: { nombre: string | null; alto?: number }) {
  const [ampliada, setAmpliada] = useState(false);
  if (!nombre) return null;
  return (
    <>
      <Pressable onPress={() => setAmpliada(true)}>
        <Image source={{ uri: uriFoto(nombre) }} style={[estilos.miniatura, { height: alto }]} resizeMode="cover" />
      </Pressable>
      <Modal visible={ampliada} animationType="fade" onRequestClose={() => setAmpliada(false)}>
        <Pressable style={estilos.ampliadaFondo} onPress={() => setAmpliada(false)}>
          <Image source={{ uri: uriFoto(nombre) }} style={estilos.ampliada} resizeMode="contain" />
          <Text style={estilos.ampliadaCerrar}>Toca para cerrar</Text>
        </Pressable>
      </Modal>
    </>
  );
}

/** Miniatura pequeña para listas. */
export function MiniaturaFoto({ nombre }: { nombre: string | null }) {
  if (!nombre) return <View style={[estilos.mini, { backgroundColor: colores.fondo }]} />;
  return <Image source={{ uri: uriFoto(nombre) }} style={estilos.mini} resizeMode="cover" />;
}

const estilos = StyleSheet.create({
  miniatura: { width: '100%', height: 200, borderRadius: 8, backgroundColor: colores.fondo },
  vacia: {
    height: 120,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colores.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaciaTexto: { color: colores.primario, fontSize: 15, fontWeight: '600' },
  ampliadaFondo: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  ampliada: { width: '100%', height: '85%' },
  ampliadaCerrar: { color: '#FFFFFF', textAlign: 'center', marginTop: 12, opacity: 0.7 },
  mini: { width: 52, height: 52, borderRadius: 6 },
});
