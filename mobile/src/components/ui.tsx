// Componentes de interfaz mínimos. El diseño no es prioritario (ver docs/DECISIONES.md):
// todo el estilo está centralizado aquí para poder rediseñar más adelante sin tocar pantallas.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  InputAccessoryView,
  Keyboard,
  Platform,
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

// --- Teclado -----------------------------------------------------------------
// Expo Go no incluye react-native-keyboard-controller, así que el "scroll hasta el
// campo enfocado" se hace a mano: al aparecer el teclado se mide el campo y, si
// queda tapado, se desplaza la pantalla lo justo.

/** Barra "Listo" sobre el teclado de iOS (el teclado numérico no tiene tecla para cerrar). */
const ID_BARRA_TECLADO = 'barra-teclado';
/** Espacio libre entre el campo y el teclado. */
const MARGEN_TECLADO = 24;

type ContextoTeclado = { campoEnfocado: (campo: View | null) => void };
const ContextoPantalla = createContext<ContextoTeclado | null>(null);

export function Pantalla({ children }: { children: ReactNode }) {
  const scroll = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  /** Coordenada Y (pantalla) del borde superior del teclado, o null si está oculto. */
  const bordeTeclado = useRef<number | null>(null);
  const campoActivo = useRef<View | null>(null);

  const mostrarCampo = useCallback((campo: View) => {
    const borde = bordeTeclado.current;
    if (borde === null) return;
    campo.measureInWindow((_x, y, _ancho, alto) => {
      const tapado = y + alto + MARGEN_TECLADO - borde;
      if (tapado > 0) scroll.current?.scrollTo({ y: scrollY.current + tapado, animated: true });
    });
  }, []);

  useEffect(() => {
    // "Did" y no "Will": así el ScrollView ya ha ajustado sus márgenes y el scroll no se recorta.
    const alMostrar = Keyboard.addListener('keyboardDidShow', (e) => {
      bordeTeclado.current = e.endCoordinates.screenY;
      if (campoActivo.current) mostrarCampo(campoActivo.current);
    });
    const alOcultar = Keyboard.addListener('keyboardDidHide', () => {
      bordeTeclado.current = null;
    });
    return () => {
      alMostrar.remove();
      alOcultar.remove();
    };
  }, [mostrarCampo]);

  const contexto = useMemo<ContextoTeclado>(
    () => ({
      campoEnfocado: (campo) => {
        campoActivo.current = campo;
        // Si el teclado ya estaba abierto (cambio de campo), no habrá nuevo keyboardDidShow.
        if (campo && bordeTeclado.current !== null) mostrarCampo(campo);
      },
    }),
    [mostrarCampo],
  );

  return (
    <ContextoPantalla.Provider value={contexto}>
      <ScrollView
        ref={scroll}
        style={{ backgroundColor: colores.fondo }}
        contentContainerStyle={estilos.pantalla}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
      >
        {children}
      </ScrollView>
      {Platform.OS === 'ios' && (
        <InputAccessoryView nativeID={ID_BARRA_TECLADO}>
          <View style={estilos.barraTeclado}>
            <Pressable onPress={Keyboard.dismiss} hitSlop={12}>
              <Text style={estilos.barraTecladoBoton}>Listo</Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      )}
    </ContextoPantalla.Provider>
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
  const contenedor = useRef<View>(null);
  const pantalla = useContext(ContextoPantalla);
  return (
    <View ref={contenedor} style={[{ gap: 4 }, flex && { flex: 1 }]}>
      <Text style={estilos.secundario}>{etiqueta}</Text>
      <TextInput
        value={valor}
        onChangeText={onCambio}
        // Se mide el contenedor (etiqueta + campo) para que también se vea la etiqueta.
        onFocus={() => pantalla?.campoEnfocado(contenedor.current)}
        onBlur={() => pantalla?.campoEnfocado(null)}
        inputAccessoryViewID={Platform.OS === 'ios' ? ID_BARRA_TECLADO : undefined}
        returnKeyType={multilinea ? 'default' : 'done'}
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
  barraTeclado: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#F7F7F7',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  barraTecladoBoton: { fontSize: 17, fontWeight: '600', color: colores.primario },
  barra: { height: 8, borderRadius: 4, backgroundColor: colores.borde, overflow: 'hidden' },
  barraRelleno: { height: 8, backgroundColor: colores.exito },
});
