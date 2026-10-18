# iOS (prioritario) y Android

Un solo código (React Native + Expo) para las dos plataformas. No hay código nativo
escrito a mano: las carpetas `ios/` y `android/` **no existen** y se generan
(Continuous Native Generation) a partir de `mobile/app.json`. No crearlas ni editarlas a mano.

## Desarrollo diario desde Windows con iPhone

No hace falta Mac para desarrollar:

1. Instalar **Expo Go** desde la App Store en el iPhone.
2. PC e iPhone en la misma Wi-Fi.
3. `cd mobile && npm start`
4. Escanear el QR con la cámara del iPhone.

Todas las librerías usadas (expo-sqlite, expo-document-picker, expo-file-system, expo-router)
están incluidas en Expo Go, así que no hace falta un build propio por ahora.
Si se añade una librería con código nativo que no esté en Expo Go → hará falta un
*development build* (`npx eas-cli@latest build --profile development`).

Si la Wi-Fi bloquea la conexión: `npx expo start --tunnel`.

**"The project you requested requires a newer version of Expo Go":** el SDK del proyecto es más nuevo
que el que soporta Expo Go de la App Store (pasa justo después de cada lanzamiento de SDK). Solución:
usar el SDK anterior (`npx expo install expo@^<versión>.0.0` + `npx expo install --fix`). Ver ADR-011.

## Instalar la app de verdad en iPhone (TestFlight / App Store)

Se compila en la nube con **EAS Build** (no hace falta Xcode ni Mac):

1. Cuenta **Apple Developer Program** (99 €/año).
2. Cuenta en expo.dev.
3. `npx eas-cli@latest login`
4. `npx eas-cli@latest build:configure` → crea `eas.json`
5. `npx eas-cli@latest build --platform ios`
6. `npx eas-cli@latest submit --platform ios` → TestFlight.

Bundle identifier provisional: `com.magazine.produccion` (en `app.json`, cambiar antes del primer build;
después ya no se puede cambiar en App Store).

## Android (cuando toque)

Ya está preparado: `android.package` en `app.json` e iconos adaptativos.

- Probar: Expo Go para Android + QR, igual que en iOS.
- APK interno: `npx eas-cli@latest build --platform android --profile preview`
  (con `"buildType": "apk"` en el perfil de `eas.json`).
- Google Play: cuenta de desarrollador (25 $ pago único) + `eas submit --platform android`.

### Diferencias a revisar en Android
- `Alert.alert` con varios botones: Android muestra máx. 3 botones (hoy usamos ≤ 2). ✅
- Selector de archivos: los tipos MIME de Excel pueden variar según el gestor de archivos.
  Si no aparece el archivo, añadir `'*/*'` a `TIPOS_EXCEL` en `src/excel/leerExcel.ts`.
- Teclado `decimal-pad`: en algunos teclados Android sale punto en vez de coma → `parsearNumero` acepta ambos. ✅
- Botón atrás físico: Expo Router lo gestiona.

## Reglas para no romper la compatibilidad

- Usar componentes de `react-native` / Expo, no APIs exclusivas de una plataforma.
- Si algo tiene que ser distinto: `Platform.OS === 'ios'` o archivos `*.ios.tsx` / `*.android.tsx`.
- Probar cada funcionalidad nueva al menos en iOS; anotar en TAREAS.md si queda pendiente en Android.
