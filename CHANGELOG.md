# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).
Versionado semántico: `MAYOR.MENOR.PARCHE`. La versión de la app está en `mobile/app.json`.

## [Sin publicar]

### Añadido
- Publicación con **EAS Update** (canal `preview`, proyecto `@thereaperrk/magazine`) para abrir la app en Expo Go
  sin el PC. Dependencia `expo-updates`; `runtimeVersion` = `exposdk:57.0.0` (ADR-014).
- **Trabajadores en Ajustes:** nº de trabajadores de la empresa (1–99, por defecto 1; ajuste `operarios`). Es el
  valor inicial de "Operarios" en la planificación por calendario (se puede cambiar allí para ese momento) y el que
  usa el fin estimado del detalle del pedido (antes siempre 1). Entra en la copia de seguridad con los demás ajustes.
- **Planificar varios pedidos juntos** (Pedidos → 🗓 Planificar varios pedidos juntos): hasta 3 pedidos activos
  con encajado compartiendo operarios; prioridad = orden de selección. Para un día y hora, propone combinaciones
  de cajas listas por pedido (p. ej. 4 de A y 3 de B, o 6 y 2) contando lo ya hecho y entregado; ajuste a mano
  con −/+ (dice si llega o cuándo estaría), "aprovechar el tiempo que sobra" y orden de trabajo con las placas por
  paso. La caja de pico (incompleta) solo cuenta cuando cierra el pedido.
- **Editar pedido** (referencia, cliente, cantidad, fecha objetivo, notas) desde el detalle del pedido. La cantidad
  no puede bajar de lo ya hecho o entregado; el estado se recalcula al guardar.
- **Editar placa** (código, nombre, descripción) desde la ficha de la placa.
- **Buscador** en las listas de placas y pedidos (sin mayúsculas ni tildes, varias palabras).
- Las fechas objetivo se validan de verdad (2026-02-30 ya no se acepta).

### Cambiado
- **Jornadas según el horario real en toda la app** (detalle y nuevo pedido incluidos). Se quita de Ajustes
  "Jornada para estimaciones rápidas" (8 h); Ajustes muestra la jornada media del horario.
- Inicio: la carga de trabajo (tiempo restante y jornadas) se muestra repartida entre los trabajadores de Ajustes;
  debajo, en gris, el total de trabajo. Las jornadas usan el horario real (jornada media, 7 h 28 min por defecto).
- `useAhora` pasa a `mobile/src/hooks/useAhora.ts` (compartido por los dos planificadores).

## [0.4.0] — 2026-10-18

### Añadido
- **Planificación por calendario** de un pedido: desde la hora actual, para el día elegido muestra placas y cajas
  completas al empezar y al acabar la jornada, hora a hora, a qué hora se cierra cada caja, qué hacer para la
  siguiente caja y el fin estimado del pedido. Estrategia óptima caja a caja, contando lo hecho y lo entregado.
  Permite indicar el nº de operarios. El día de fin del pedido se marca en el calendario con la hora (🏁) y los
  días posteriores no se pueden elegir.
- Horario de trabajo editable en Ajustes (por defecto L–J 7–15, V 7–14, 20 min de descanso a las 10:00).
- Fin estimado del pedido según el horario en el detalle del pedido.
- Foto de la placa en la lista y en el detalle de pedidos (ampliable).
- Editar los pasos de una placa (tiempos, nombre, tipo, componente), con vista previa del tiempo por placa.
  Si hay pedidos en curso con esa placa, se pregunta si aplicar el cambio también a ellos.
- **Paneles:** placas por panel obligatorio en la placa; los tiempos de los pasos se piden y muestran
  **por panel** ("50 paneles (12 placas x panel) = 60 min" → 1,2 min/panel); los pasos antiguos en placas se
  pasan a paneles al editarlos; avance registrable en paneles; equivalencias en paneles en pedidos y
  calendario; importación de Excel con paneles. Esquema de BD v5.

## [0.3.0] — 2026-10-18

### Añadido
- Foto de la placa y foto del encajado (cámara o galería, reducidas a 1280 px), ampliables a pantalla completa.
- Encajado de la placa: por separadores (separadores, placas por lado A × B) o por peines (pisos, peines,
  largos, placas por alojamiento), al crear y en el detalle, con el cálculo de placas por caja en vivo.
- Pregunta obligatoria "¿La caja lleva tapa?": en separadores la tapa ocupa un separador
  (16 separadores con tapa = 15 pisos útiles); en peines es informativa.
- Cálculo de cajas (llenas + última incompleta) en nuevo pedido, detalle del pedido, entregas y planificador.
- Botón "Usar solo cajas llenas" al registrar una entrega.
- Miniatura y encajado en la lista de placas.
- Esquemas de BD v2 (fotos y encajado en `placas`), v3 (placas por lado y por alojamiento) y v4 (tapa).
- Copia de seguridad formato 2: incluye las fotos; las copias anteriores se siguen pudiendo restaurar.
- Dependencias `expo-image-picker` y `expo-image-manipulator`.

### Corregido
- El teclado tapaba el campo que se estaba escribiendo: ahora la pantalla se desplaza hasta el campo enfocado.

### Añadido
- Barra "Listo" sobre el teclado en iOS (el teclado numérico no tenía forma de cerrarse).
- Cerrar el teclado arrastrando hacia abajo, y automáticamente tras registrar avance, entrega o paso.

### Cambiado
- Expo SDK 58 → 57 (React Native 0.86, React 19.2) para poder probar con Expo Go de la App Store (ADR-011).

## [0.2.0] — 2026-10-18

### Añadido
- Copia de seguridad en JSON: exportar con el menú de compartir (Archivos/iCloud, AirDrop, correo).
- Restaurar desde archivo con validación completa (tipos, valores, ids, referencias) y transacción única.
- Deshacer la última restauración (copia automática previa).
- Aviso en Inicio si no hay copia en los últimos 7 días.
- Tests de la copia y test que compara la copia con el esquema SQLite real.
- Dependencia `expo-sharing`.

## [0.1.0] — 2026-10-18

### Añadido
- Proyecto base Expo SDK 58 con TypeScript y Expo Router.
- Base de datos SQLite local, esquema v1 (placas, pasos, pedidos, progreso, entregas, ajustes).
- Pantallas: inicio, placas (lista / nueva / detalle), pedidos (lista / nuevo / detalle), ajustes.
- Cálculo de tiempo total, restante, progreso y jornadas.
- Registro de avance parcial, finalizar paso y deshacer.
- Entregas parciales y planificador de entrega.
- Importación de pasos desde Excel (formato provisional).
- Tests unitarios de la lógica de dominio.
- Documentación del proyecto (`docs/`, `TAREAS.md`).
