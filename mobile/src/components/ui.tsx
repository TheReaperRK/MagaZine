// Componentes de interfaz mínimos. El diseño no es prioritario (ver docs/DECISIONES.md):
// todo el estilo está centralizado aquí para poder rediseñar más adelante sin tocar pantallas.

import type { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';

export const colores = {
  fondo: '#F2F2F7',
  tarjeta: '#FFFFFF',
  texto: '#1C1C1E',
  secundario: '#6E6E73',
  primario: '#0A63C9',
  peligro: '#C62828',
  exito: '#2E7D32',
  borde: '#D1D1D6',
};

export function Pantalla({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      style={{ backgroundColor: colores.fondo }}
      contentContainerStyle={estilos.pantalla}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Tarjeta({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [estilos.tarjeta, pressed && { opacity: 0.6 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={estilos.tarjeta}>{children}</View>;
}

export function Titulo({ children }: { children: ReactNode }) {
  return <Text style={estilos.titulo}>{children}</Text>;
}

export function Texto({ children, secundario }: { children: ReactNode; secundario?: boolean }) {
  return <Text style={secundario ? estilos.secundario : estilos.texto}>{children}</Text>;
}

export function Fila({ children }: { children: ReactNode }) {
  return <View style={estilos.fila}>{children}</View>;
}

export function Dato({ etiqueta, valor }: { etiqueta: string; valor: ReactNode }) {
  return (
    <View style={estilos.dato}>
      <Text style={estilos.secundario}>{etiqueta}</Text>
      <Text style={estilos.datoValor}>{valor}</Text>
    </View>
  );
}

type Variante = 'primario' | 'secundario' | 'peligro';

export function Boton({
  titulo,
  onPress,
  variante = 'primario',
  deshabilitado,
}: {
  titulo: string;
  onPress: () => void;
  variante?: Variante;
  deshabilitado?: boolean;
}) {
  const fondo = variante === 'primario' ? colores.primario : variante === 'peligro' ? colores.peligro : colores.tarjeta;
  const color = variante === 'secundario' ? colores.primario : '#FFFFFF';
  return (
    <Pressable
      onPress={onPress}
      disabled={deshabilitado}
      style={({ pressed }) => [
        estilos.boton,
        { backgroundColor: fondo, opacity: deshabilitado ? 0.4 : pressed ? 0.7 : 1 },
        variante === 'secundario' && { borderWidth: 1, borderColor: colores.primario },
      ]}
    >
      <Text style={[estilos.botonTexto, { color }]}>{titulo}</Text>
    </Pressable>
  );
}

export function Campo({
  etiqueta,
  valor,
  onCambio,
  teclado,
  placeholder,
  multilinea,
  flex,
}: {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  teclado?: KeyboardTypeOptions;
  placeholder?: string;
  multilinea?: boolean;
  /** Ocupar el espacio disponible dentro de una <Fila>. */
  flex?: boolean;
}) {
  return (
    <View style={[{ gap: 4 }, flex && { flex: 1 }]}>
      <Text style={estilos.secundario}>{etiqueta}</Text>
      <TextInput
        value={valor}
        onChangeText={onCambio}
        keyboardType={teclado}
        placeholder={placeholder}
        multiline={multilinea}
        style={[estilos.input, multilinea && { minHeight: 70, textAlignVertical: 'top' }]}
      />
    </View>
  );
}

/** Selector simple de una opción entre varias (chips). */
export function Selector<T extends string | number>({
  opciones,
  valor,
  onCambio,
}: {
  opciones: { valor: T; etiqueta: string }[];
  valor: T | null;
  onCambio: (v: T) => void;
}) {
  return (
    <View style={[estilos.fila, { flexWrap: 'wrap' }]}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <Pressable
            key={String(o.valor)}
            onPress={() => onCambio(o.valor)}
            style={[estilos.chip, activo && { backgroundColor: colores.primario, borderColor: colores.primario }]}
          >
            <Text style={{ color: activo ? '#FFFFFF' : colores.texto }}>{o.etiqueta}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function BarraProgreso({ fraccion }: { fraccion: number }) {
  const ancho = `${Math.round(Math.max(0, Math.min(1, fraccion)) * 100)}%` as const;
  return (
    <View style={estilos.barra}>
      <View style={[estilos.barraRelleno, { width: ancho }]} />
    </View>
  );
}

export function Vacio({ texto }: { texto: string }) {
  return <Text style={[estilos.secundario, { textAlign: 'center', padding: 24 }]}>{texto}</Text>;
}

const estilos = StyleSheet.create({
  pantalla: { padding: 16, gap: 12, paddingBottom: 48 },
  tarjeta: {
    backgroundColor: colores.tarjeta,
    borderRadius: 10,
    padding: 14,
    gap: 8,
  },
  titulo: { fontSize: 17, fontWeight: '600', color: colores.texto },
  texto: { fontSize: 15, color: colores.texto },
  secundario: { fontSize: 13, color: colores.secundario },
  fila: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  dato: { flex: 1, gap: 2 },
  datoValor: { fontSize: 16, fontWeight: '600', color: colores.texto },
  boton: { paddingVertical: 11, paddingHorizontal: 14, borderRadius: 8, alignItems: 'center', flexGrow: 1 },
  botonTexto: { fontSize: 15, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
    color: colores.texto,
  },
  chip: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
  },
  barra: { height: 8, borderRadius: 4, backgroundColor: colores.borde, overflow: 'hidden' },
  barraRelleno: { height: 8, backgroundColor: colores.exito },
});
