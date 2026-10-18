# Arquitectura

## Visión general

App 100 % local: no hay servidor. Todo vive en el dispositivo.

```
 Pantallas (src/app)            ← React Native + Expo Router
      │  usan
      ▼
 Hooks / componentes            ← useCargar, ui.tsx
      │
      ▼
 Acceso a datos (src/db)        ← SQL sobre expo-sqlite
      │  usa                     ┌──────────────────────────┐
      ├─────────────────────────►│ Dominio (src/domain)     │
 Excel (src/excel) ─────────────►│ tipos, cálculos, parser  │
                                 │ SIN dependencias de RN   │
                                 └──────────────────────────┘
      ▼
 SQLite (magazine.db en el dispositivo)
```

**Regla principal:** `src/domain` es TypeScript puro (no importa React, React Native,
Expo ni SQLite). Ahí están todas las fórmulas. Así se pueden testear con `npm test`
sin simulador y reutilizar si algún día hay versión web o servidor.

## Carpetas (`mobile/src`)

| Carpeta | Contenido |
|---|---|
| `app/` | Pantallas. Cada archivo es una ruta (Expo Router). `_layout.tsx` monta la BD y la navegación. |
| `domain/` | `tipos.ts` (modelo), `calculos.ts` (tiempos/progreso/entregas), `encajado.ts`, `horario.ts` (horario laboral sobre el calendario), `planificacion.ts` (cajas por día/hora), `formato.ts`, `importacion.ts` (filas Excel → pasos), `copiaSeguridad.ts`, `__tests__/`. |
| `db/` | `migraciones.ts` (esquema versionado), `placas.ts`, `pedidos.ts`, `ajustes.ts`. Mapean filas `snake_case` a tipos `camelCase`. |
| `excel/` | `leerExcel.ts`: abre el selector de archivos, lee con SheetJS y delega en `domain/importacion`. |
| `archivos/` | `copiaSeguridad.ts`: crear/compartir/elegir el archivo de copia y deshacer restauración (ver COPIA_SEGURIDAD.md). `fotos.ts`: cámara/galería, reducir, guardar y borrar fotos. |
| `components/` | `ui.tsx` (todos los estilos centralizados), `etiquetas.ts` (textos de enums), `foto.tsx` (foto editable, de solo lectura y miniatura), `encajado.tsx` (formulario de encajado), `calendario.tsx` (calendario mensual), `editorHorario.tsx`. |
| `hooks/` | `useCargar`: carga datos de la BD al enfocar la pantalla. |

## Rutas

| Ruta | Pantalla |
|---|---|
| `/` | Inicio: resumen de carga de trabajo |
| `/placas` | Lista de placas |
| `/placas/nueva` | Crear placa (modal) |
| `/placas/[id]` | Detalle: foto, encajado (+ foto), pasos, añadir/ordenar/eliminar, importar Excel |
| `/pedidos` | Lista de pedidos (activos / todos) |
| `/pedidos/nuevo?placaId=` | Crear pedido con estimación de tiempo (modal) |
| `/pedidos/[id]` | Detalle: foto, avance por paso, entregas, planificador, fin estimado |
| `/pedidos/planificar?id=` | Planificación por calendario: cajas por día y hora |
| `/ajustes` | Horario de trabajo, horas por jornada, versión |
| `/copia` | Copia de seguridad: exportar, restaurar, deshacer |

## Flujo de datos

1. Cada pantalla usa `useCargar(fn, deps)`, que ejecuta `fn(db)` cada vez que la pantalla
   gana el foco → al volver atrás los datos se refrescan solos.
2. Las acciones llaman a funciones de `src/db/*` y luego a `recargar()`.
3. Las validaciones de negocio (`validarRegistroProgreso`, `validarEntrega`) se ejecutan
   en la pantalla antes de escribir; la BD además tiene `CHECK` y claves foráneas.
4. Tras cada cambio de avance o entrega, `recalcularEstado()` actualiza el estado del pedido.

## Convenciones

- Código, nombres y comentarios **en español** (dominio del taller).
- Añadir dependencias **siempre** con `npx expo install <paquete>` (versiones compatibles con el SDK).
- Imports con alias `@/` → `mobile/src/`.
- No crear ni editar a mano `ios/` ni `android/` (se generan; ver IOS_ANDROID.md).
- Antes de dar algo por terminado: `npm test` y `npm run typecheck`.
- Cambios de esquema: **nueva** migración al final de `MIGRACIONES` (nunca editar una existente)
  y actualizar MODELO_DATOS.md y `TABLAS_COPIA` (checklist en COPIA_SEGURIDAD.md).
- Los módulos de `src/domain` se importan entre sí con extensión `.ts` (p. ej. `'./tipos.ts'`) cuando
  importan valores, porque los tests corren en Node sin bundler. Los `import type` no la necesitan.
