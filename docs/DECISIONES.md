# Registro de decisiones (ADR)

Cada decisión técnica importante: contexto, decisión y consecuencias.
Para cambiar una, añadir una nueva entrada que la sustituya (no borrar).

---

## ADR-001 — Expo + React Native + TypeScript
**Fecha:** 2026-10-18 · **Estado:** aceptada

**Contexto:** iOS es prioritario, pero Android llegará después. El desarrollo se hace desde Windows.

**Opciones:** Swift/SwiftUI nativo (solo iOS, requiere Mac, Android desde cero) ·
Flutter (multiplataforma, Dart) · React Native con Expo (multiplataforma, TypeScript).

**Decisión:** Expo + React Native + TypeScript (SDK 58 al inicio; bajado a 57, ver ADR-011).

**Consecuencias:**
- ✅ Un solo código para iOS y Android.
- ✅ Se puede desarrollar y probar en iPhone desde Windows con Expo Go, y compilar para App Store en la nube (EAS) sin Mac.
- ✅ TypeScript: tipos estrictos y lógica testeable con Node.
- ⚠️ Expo publica cambios incompatibles en cada SDK: actualizar con `npx expo install --fix` y leer la guía de migración.

## ADR-002 — Expo Router para la navegación
**Fecha:** 2026-10-18 · **Estado:** aceptada

Navegación basada en archivos (`src/app/`), recomendada por Expo, con rutas tipadas.
Stack nativo de iOS (gestos de volver, modales nativos).

## ADR-003 — Datos solo locales con SQLite (expo-sqlite)
**Fecha:** 2026-10-18 · **Estado:** aceptada

**Contexto:** Se pidió una base de datos local en el propio móvil.

**Decisión:** SQLite vía `expo-sqlite`, con SQL escrito a mano y migraciones con `PRAGMA user_version`.
Sin ORM para mantener pocas dependencias y control total del esquema.

**Consecuencias:**
- ✅ Funciona sin conexión, rápido, sin costes de servidor.
- ✅ Relacional: claves foráneas y `CHECK` protegen la integridad.
- ⚠️ Los datos están solo en un dispositivo: si se borra la app se pierden → **copia de seguridad es prioridad alta** (TAREAS).
- ⚠️ Si en el futuro varias personas/dispositivos deben compartir datos, hará falta sincronización
  (p. ej. backend propio, Supabase, o sync de SQLite). El dominio está separado para facilitarlo.

## ADR-004 — Lógica de negocio en TypeScript puro (`src/domain`)
**Fecha:** 2026-10-18 · **Estado:** aceptada

Las fórmulas no dependen de React Native ni de SQLite. Se testean con el runner
nativo de Node (`node --test`, que ejecuta TypeScript directamente) sin instalar Jest.
Si en el futuro se necesitan tests de componentes, añadir `jest-expo`.

## ADR-005 — Pedido con copia de la receta (snapshot)
**Fecha:** 2026-10-18 · **Estado:** aceptada

Al crear un pedido se copian los pasos de la placa a `pasos_pedido`. Editar la receta no
cambia los tiempos de pedidos en marcha. Coste: algo de duplicación de datos (despreciable).

*Ampliación 2026-10-18:* al editar un paso, si hay pedidos en curso con ese paso, se pregunta si aplicar
también el cambio a ellos (se enlazan por `pasos_pedido.paso_placa_id`). Por defecto nada cambia sin preguntar.

## ADR-006 — Avance como historial de registros
**Fecha:** 2026-10-18 · **Estado:** aceptada

El avance de cada paso es la suma de registros (`registros_progreso`), no un contador.
Permite deshacer, ver quién/cuándo (futuro), importar avances y medir ritmos reales.

## ADR-007 — Tiempos guardados como "N placas = M minutos"
**Fecha:** 2026-10-18 · **Estado:** aceptada

Se guarda el dato original del Excel (`lote_referencia`, `minutos_lote`) y el tiempo unitario
se calcula. Evita errores de redondeo (54/10 = 5,4 está bien, pero 50/3 no).

## ADR-008 — SheetJS para leer Excel
**Fecha:** 2026-10-18 · **Estado:** aceptada

`xlsx` 0.20.3 instalado desde `cdn.sheetjs.com` (la versión del registro npm está abandonada
y tiene vulnerabilidades conocidas). JavaScript puro → funciona en Expo Go sin código nativo.

## ADR-010 — Copia de seguridad en JSON compartida con el menú del sistema
**Fecha:** 2026-10-18 · **Estado:** aceptada

**Opciones:** copiar el archivo `.db` de SQLite · exportar JSON · sincronizar con la nube.

**Decisión:** JSON con todas las tablas, compartido con `expo-sharing` y restaurado con `expo-document-picker`.

**Consecuencias:**
- ✅ Se puede validar entero antes de restaurar (un `.db` dañado o de otra versión es difícil de comprobar).
- ✅ Legible, independiente de la plataforma (iOS ↔ Android) y de la versión de SQLite.
- ✅ Funciona en Expo Go, sin servidor ni cuentas.
- ⚠️ Manual: depende de que el usuario la haga (de ahí el aviso semanal).
- ⚠️ Cada cambio de esquema obliga a actualizar `TABLAS_COPIA` y convertir copias antiguas (lo vigila un test).

## ADR-011 — Usar el SDK que soporte Expo Go de la App Store (SDK 57)
**Fecha:** 2026-10-18 · **Estado:** aceptada

**Contexto:** El proyecto se creó con SDK 58 (publicado el 2026-09-29). La versión de Expo Go en la
App Store de iOS aún no lo soportaba ("requires a newer version of Expo Go").

**Decisión:** Bajar a SDK 57 (React Native 0.86, React 19.2). Las APIs usadas (expo-sqlite,
expo-file-system `File`/`Paths`, expo-sharing, expo-router) son iguales en 57.

**Consecuencias:**
- ✅ Se puede probar en iPhone con Expo Go sin cuenta de Apple Developer.
- ⚠️ Antes de subir de SDK, comprobar que Expo Go de la App Store ya lo soporta
  (Expo Go → Ajustes muestra los SDK soportados). Una vez se use un *development build* propio, esta restricción desaparece.

## ADR-012 — Fotos como archivos; en la BD solo el nombre; en la copia en base64
**Fecha:** 2026-10-18 · **Estado:** aceptada

**Decisión:**
- Las fotos se guardan como JPEG en `<documentos de la app>/fotos/`, reducidas a 1280 px (≈150 KB).
  Se reduce con `expo-image-manipulator`; se hacen/eligen con `expo-image-picker` (ambos en Expo Go).
- En la BD solo el nombre del archivo, porque la ruta absoluta de la app en iOS cambia entre actualizaciones.
- En la copia de seguridad van dentro del JSON en base64 (formato de copia 2), para que siga siendo un
  único archivo fácil de compartir. Los nombres se validan con una lista blanca (`NOMBRE_ARCHIVO_SEGURO`)
  para que un archivo manipulado no pueda escribir fuera de la carpeta de fotos.

**Consecuencias:**
- ✅ BD ligera; copia en un solo archivo; funciona igual en iOS y Android.
- ⚠️ La copia crece ~200 KB por foto (base64). Con cientos de fotos convendría un `.zip` (ver TAREAS).
- ⚠️ Las fotos y la BD no se escriben en una misma transacción: al restaurar se escribe primero la BD
  (transacción) y luego las fotos.

## ADR-013 — Planificación caja a caja sobre el horario real
**Fecha:** 2026-10-18 · **Estado:** aceptada

**Decisión:**
- El horario semanal se guarda como JSON en `ajustes` (clave `horario`), sin migración de esquema. Va incluido
  en la copia de seguridad (tabla `ajustes`). Si el JSON no es válido se usa el horario por defecto.
- La planificación supone que se termina **caja a caja**. Con trabajo secuencial es óptimo para todas las cajas a
  la vez (el trabajo para N placas está contenido en el de N + 1), así que no hace falta un optimizador.
- Los cálculos de fechas usan hora local y construyen las fechas con `new Date(año, mes, día, 0, minutos)`,
  así que los cambios de hora (último domingo de octubre/marzo) se gestionan bien (hay test).
- Calendario propio (sin librerías) para que funcione en Expo Go.

**Consecuencias:**
- ✅ Cálculo exacto e instantáneo, probado con tests.
- ⚠️ Varios operarios = reparto ideal del trabajo; no modela máquinas compartidas ni pasos en paralelo.
- ⚠️ Sin festivos (TAREAS).

## ADR-014 — EAS Update + Expo Go para usar la app sin el PC
**Fecha:** 2026-10-18 · **Estado:** aceptada (provisional hasta tener cuenta Apple Developer)

**Contexto:** En modo desarrollo Expo Go descarga la app del PC (`npm start`) cada vez: sin PC o sin cobertura no abre.
Instalar la app de verdad en iPhone exige cuenta Apple Developer (99 €/año) y puede tardar 24–72 h.

**Decisión:** Publicar la app con **EAS Update** en el canal `preview` del proyecto `@thereaperrk/magazine` y abrirla en
Expo Go con `exp://u.expo.dev/0c4d3ad7-a245-4098-bcb3-17721278c9f9?channel-name=preview`.
`runtimeVersion` con `policy: sdkVersion` (`exposdk:57.0.0`), que es lo que acepta Expo Go.

**Consecuencias:**
- ✅ Gratis, sin Mac ni cuenta de Apple. Expo Go guarda la versión descargada.
- ⚠️ La primera apertura necesita internet. Sin conexión depende de la caché de Expo Go (pendiente de confirmar en uso real).
- ⚠️ Expo Go guarda **datos separados** para la versión publicada y la de desarrollo: se pasan con la copia de seguridad.
- ⚠️ Hay que **volver a publicar** (`eas update`) para que el móvil reciba cambios.
- ⚠️ El enlace del canal es público para quien lo conozca (solo el código de la app; los datos nunca salen del móvil).
- Al pasar a build propio (TestFlight / ad hoc) se puede cambiar `runtimeVersion` a `appVersion`.

## ADR-009 — Diseño mínimo, estilos centralizados
**Fecha:** 2026-10-18 · **Estado:** aceptada

El diseño no es prioritario. Todos los estilos están en `src/components/ui.tsx` para poder
rediseñar sin tocar la lógica de las pantallas.
