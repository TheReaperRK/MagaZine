# TAREAS

Backlog del proyecto. Marca `[x]` al terminar y anota la versión en CHANGELOG.md.
Prioridad: 🔴 alta · 🟠 media · 🟢 baja.

## Hecho (v0.1.0)

- [x] Proyecto Expo + TypeScript + Expo Router (iOS prioritario, Android compatible)
- [x] Base de datos SQLite local con migraciones versionadas
- [x] CRUD de placas y pasos (receta), reordenar pasos
- [x] Pedidos con copia de la receta (snapshot)
- [x] Registro de avance parcial / finalizar paso / deshacer registros
- [x] Entregas parciales y planificador de entrega
- [x] Estado automático del pedido
- [x] Importación Excel con formato provisional (tabla con cabeceras o texto "N placas = M min")
- [x] Ajuste de horas por jornada
- [x] Tests unitarios de cálculos e importación
- [x] Documentación inicial

## Hecho (v0.2.0)

- [x] Copia de seguridad: exportar JSON (menú compartir), restaurar con validación completa,
      deshacer restauración, aviso semanal en Inicio — ver [docs/COPIA_SEGURIDAD.md](docs/COPIA_SEGURIDAD.md)

## Hecho (v0.3.0)

- [x] Foto de la placa y foto del encajado
- [x] Encajado por separadores (pisos, A × B) o por peines (pisos, peines, largos, por alojamiento)
- [x] Cálculo de placas por caja y nº de cajas en pedidos y entregas
- [x] Tapa de la caja (en separadores resta un piso útil)
- [x] Fotos incluidas en la copia de seguridad (y compatibilidad con copias anteriores)

## Hecho (v0.4.0)

- [x] Planificación por calendario: cajas completas por día y hora, caja a caja, desde la hora actual
- [x] Horario de trabajo editable (L–J 7–15, V 7–14, descanso 20 min)
- [x] Fin estimado del pedido según horario
- [x] Foto de la placa en pedidos
- [x] Editar los pasos (tiempos) de una placa, y opcionalmente de sus pedidos en curso
- [x] Paneles: placas por panel, tiempos por paneles, avance en paneles, Excel con paneles

## ⭐ Pendiente pedido por el usuario

- [x] **Trabajadores predeterminados en Ajustes** (pedido 2026-10-18, hecho 2026-10-19): nº de trabajadores en
      Ajustes, usado por defecto en "Operarios" del calendario y en el fin estimado del pedido.
- [ ] 🟠 Trabajadores con nombre (y quién puede hacer cada paso), si hace falta: depende de P38 en
      [docs/VARIABLES.md](docs/VARIABLES.md).
- [ ] 🔴 Confirmar en un uso real sin cobertura que la app publicada (EAS Update) abre en Expo Go en modo avión.

## Siguiente: depende del usuario

- [ ] 🔴 **Recibir el formato real de los Excel** y adaptar `mobile/src/domain/importacion.ts` + tests
      (ver preguntas en [docs/IMPORTACION_EXCEL.md](docs/IMPORTACION_EXCEL.md))
- [ ] 🔴 Responder las preguntas abiertas de [docs/VARIABLES.md](docs/VARIABLES.md)
- [ ] 🔴 Definir el bundle identifier definitivo (ahora `com.magazine.produccion`) y nombre de la app

## Fase 1 — Robustez del MVP

- [ ] 🔴 Probar en iPhone real con Expo Go (flujo completo: placa → pedido → avance → entrega
      → exportar copia → borrar app → reinstalar → restaurar)
- [ ] 🟠 Copia automática (p. ej. a iCloud Drive) sin tener que acordarse — requiere development build
- [ ] 🟢 Cifrar la copia con contraseña (opcional)
- [ ] 🟠 Editar placa (código, nombre, descripción) — la función `actualizarPlaca` ya existe, falta pantalla
- [x] Editar un paso existente (tiempos, nombre, tipo, componente), con opción de aplicarlo a pedidos en curso (v0.4.0)
- [ ] 🟠 Editar datos de un pedido (cliente, fecha, notas, cantidad)
- [ ] 🟠 Añadir nota al registrar avance o entrega (la BD ya lo soporta)
- [ ] 🟠 Duplicar una placa (para variantes con receta parecida)
- [ ] 🟠 Configurar ESLint (`npx expo lint`) y añadirlo a la comprobación previa
- [ ] 🟢 Selector de fecha nativo en lugar de texto AAAA-MM-DD
- [ ] 🟢 Fechas mostradas en hora local (SQLite guarda UTC con `datetime('now')`)

## Encajado y fotos

- [ ] 🟠 Responder P23–P27 (VARIABLES.md): más tipos de encajado, medidas de caja, varias fotos, encajado en el pedido
- [ ] 🟢 Registrar entregas por cajas (indicar nº de cajas en vez de placas)
- [ ] 🟢 Varias fotos por placa (tabla `fotos`) si hace falta
- [ ] 🟢 Copia de seguridad en `.zip` si hay muchas fotos (hoy van en base64 dentro del JSON)
- [ ] 🟢 Textos de permisos de cámara/fotos: en Expo Go salen los de Expo; los de `app.json` se verán en el build propio

## Paneles

- [ ] 🟠 Responder P33–P36 (VARIABLES.md): ¿pedidos y entregas en paneles?
- [ ] 🟢 Crear el pedido indicando paneles en vez de placas

## Fase 2 — Excel

- [ ] 🔴 Parser con el formato definitivo
- [ ] 🟠 Pantalla de previsualización de la importación (ahora es un Alert)
- [ ] 🟠 Importar varias placas desde un mismo libro (una por hoja o por bloque)
- [ ] 🟠 Decidir: ¿importar reemplaza la receta o añade pasos? (hoy añade al final)
- [ ] 🟢 Importar avance desde Excel (origen `excel` ya previsto en `registros_progreso`)
- [ ] 🟢 Exportar pedido/progreso a Excel o PDF para compartir

## Fase 3 — Planificación

- [x] Fecha estimada de fin según horario, días laborables y nº de operarios (v0.4.0)
- [ ] 🟠 Confirmar hora del descanso y descanso del viernes (P28, P29)
- [ ] 🟠 Festivos y vacaciones en el calendario (P30)
- [x] Trabajadores predeterminados en Ajustes (nº de operarios por defecto, 2026-10-19; nombres según P38)
- [x] Planificar varios pedidos a la vez compartiendo operarios: opciones de cajas por pedido para un día y hora,
      ajuste a mano y orden de trabajo (2026-10-19, P31)
- [ ] 🟠 Confirmar supuestos de la planificación conjunta (P39–P41 en VARIABLES.md)
- [ ] 🟢 Planificación conjunta con pedidos sin encajado (en placas) o más de 3 pedidos, si hace falta
- [ ] 🟠 Aviso si un pedido no llega a su fecha objetivo (ya se calcula el fin estimado)
- [ ] 🟠 Carga de trabajo total por tipo de operación (cuántas horas de soldadura TIG pendientes, etc.)
- [ ] 🟢 Registrar tiempo real empleado vs. estimado (para recalibrar los tiempos de la receta)
- [ ] 🟢 Prioridad entre pedidos

## Fase 4 — Diseño y UX

- [ ] 🟢 Rediseño visual (todo el estilo está en `mobile/src/components/ui.tsx`)
- [ ] 🟢 Modo oscuro
- [ ] 🟢 Icono y splash definitivos
- [ ] 🟢 Búsqueda/filtro de placas y pedidos

## Fase 5 — Publicación

- [x] EAS Update en canal `preview` para abrir la app en Expo Go sin el PC (2026-10-18)
- [ ] 🔴 Confirmar en uso real que abre sin conexión (visto bueno inicial del usuario el 2026-10-18) — ver IOS_ANDROID.md
- [ ] 🟠 Cuenta Apple Developer + build propio para no depender de Expo Go (ADR-014)

- [ ] 🟠 Cuenta Apple Developer (99 €/año) y configurar EAS (`eas.json`)
- [ ] 🟠 Build de desarrollo / TestFlight para iOS
- [ ] 🟢 Build Android (APK interno) — ver [docs/IOS_ANDROID.md](docs/IOS_ANDROID.md)

## Deuda técnica / a vigilar

- [ ] Teclado: el scroll al campo enfocado está hecho a mano (`Pantalla` en `ui.tsx`) porque Expo Go no
      incluye react-native-keyboard-controller. Al pasar a development build, valorar sustituirlo por
      `KeyboardAwareScrollView` + `KeyboardToolbar`. Probar en Android (edge-to-edge).
- [ ] Volver a SDK 58 (o el último) cuando Expo Go de la App Store lo soporte (ADR-011).
- [ ] `listarPedidos` hace 2 consultas por pedido. Bien para cientos; si crece, agregar en una sola consulta SQL.
- [ ] `npm install` necesita `legacy-peer-deps` (archivo `mobile/.npmrc`) por un conflicto react / react-dom
      de dependencias web opcionales de expo-router. Revisar al actualizar SDK.
- [ ] SheetJS se instala desde su CDN (no desde npm, donde la versión está desactualizada).
- [ ] Si algún día hay varios dispositivos compartiendo datos → hace falta sincronización (ver DECISIONES ADR-003).
