# MagaZine — Control de producción de placas (soldadura TIG)

App móvil para planificar y seguir la fabricación de placas por pasos de proceso
(puntear, soldar, cortar…), calcular el tiempo total de un pedido, ir marcando el
avance (total o parcial) y gestionar entregas parciales.

- **Plataforma prioritaria:** iOS (iPhone / iPad).
- **Plataforma secundaria:** Android (mismo código; ver [docs/IOS_ANDROID.md](docs/IOS_ANDROID.md)).
- **Datos:** 100 % locales en el dispositivo (SQLite). Sin servidor ni cuentas.
- **Estado:** v0.4.0, base funcional (MVP) con copia de seguridad, fotos, encajado y planificación por calendario. Ver [TAREAS.md](TAREAS.md).

## Qué hace hoy

| Función | Estado |
|---|---|
| Crear placas (modelo de producto) con su receta de pasos | ✅ |
| Paso = "N placas = M minutos" (p. ej. *Puntear electrolítico; 10 placas = 54 min*) | ✅ |
| Paneles: "50 paneles (12 placas x panel) = 60 min", avance en paneles | ✅ |
| Editar (tiempos), reordenar y eliminar pasos | ✅ |
| Foto de la placa y del encajado (cámara o galería) | ✅ |
| Encajado: por separadores (separadores, A × B, tapa) o por peines (pisos, peines, largos, por alojamiento, tapa) | ✅ |
| Placas por caja y nº de cajas por pedido / entrega | ✅ |
| Planificación por calendario: cajas completas por día y hora (caja a caja, desde ahora) | ✅ |
| Horario de trabajo editable y fin estimado del pedido | ✅ |
| Foto de la placa en pedidos | ✅ |
| Importar pasos desde Excel (formato provisional) | ✅ provisional |
| Crear pedido (p. ej. 500 placas) y ver el tiempo total estimado | ✅ |
| Registrar avance parcial de un paso o finalizarlo | ✅ |
| Tiempo restante, % de avance, conversión a jornadas | ✅ |
| Registrar entregas parciales (solo placas terminadas) | ✅ |
| Planificar: "¿cuánto tardo en poder entregar N placas?" | ✅ |
| Deshacer registros de avance y entregas | ✅ |
| Estado automático del pedido (abierto → en curso → fabricado → entregado) | ✅ |
| Copia de seguridad: exportar / restaurar / deshacer, aviso semanal | ✅ |

## Estructura del repositorio

```
MagaZine/
├── README.md              ← este archivo
├── TAREAS.md              ← backlog y próximos pasos
├── CHANGELOG.md           ← historial de versiones
├── docs/
│   ├── ARQUITECTURA.md    ← capas, carpetas, flujo de datos
│   ├── MODELO_DATOS.md    ← tablas SQLite y relaciones
│   ├── REGLAS_NEGOCIO.md  ← fórmulas de tiempo, progreso, entregas
│   ├── IMPORTACION_EXCEL.md ← formato provisional y lo que falta definir
│   ├── COPIA_SEGURIDAD.md ← exportar/restaurar datos, formato del archivo
│   ├── IOS_ANDROID.md     ← cómo compilar/probar en cada plataforma
│   ├── DECISIONES.md      ← registro de decisiones técnicas (ADR)
│   ├── VARIABLES.md       ← preguntas abiertas y variables a tener en cuenta
│   └── GLOSARIO.md        ← términos del taller y del código
└── mobile/                ← la app (Expo + React Native + TypeScript)
    ├── src/app/           ← pantallas (Expo Router)
    ├── src/domain/        ← lógica pura + tests
    ├── src/db/            ← SQLite: migraciones y acceso a datos
    ├── src/excel/         ← lectura de archivos Excel
    ├── src/archivos/      ← copia de seguridad (archivos, compartir)
    ├── src/components/    ← componentes de interfaz
    └── src/hooks/
```

## Puesta en marcha rápida

Requisitos: Node.js 20+ (probado con 24) y, para probar en iPhone, la app **Expo Go**.

```bash
cd mobile
npm install
npm start          # muestra un QR: escanéalo con la cámara del iPhone (Expo Go)
```

Comandos útiles (desde `mobile/`):

```bash
npm test           # tests de la lógica de negocio (node:test)
npm run typecheck  # comprobación de tipos TypeScript
npx expo-doctor    # diagnóstico de dependencias Expo
npx expo install <paquete>   # SIEMPRE usar esto para añadir dependencias
```

**Sin el PC** (p. ej. en otro sitio sin cobertura): la app está publicada con EAS Update y se abre en Expo Go con
`exp://u.expo.dev/0c4d3ad7-a245-4098-bcb3-17721278c9f9?channel-name=preview` (la primera vez con internet). Para
publicar una versión nueva: `npx eas-cli@latest update --channel preview --message "…" --environment preview --platform ios`.

Detalles de compilación para App Store / Android en [docs/IOS_ANDROID.md](docs/IOS_ANDROID.md).

## Pendiente

Ver [TAREAS.md](TAREAS.md). Lo más inmediato: **trabajadores predeterminados en Ajustes** (nº de operarios por
defecto para la planificación) y confirmar el uso sin conexión.

## Stack

Expo SDK 57 · React Native 0.86 · React 19.2 · TypeScript 6 · Expo Router · expo-sqlite ·
expo-document-picker · expo-file-system · expo-sharing · expo-image-picker · expo-image-manipulator · expo-updates (EAS Update) · SheetJS (xlsx 0.20.3).
Motivos en [docs/DECISIONES.md](docs/DECISIONES.md).
