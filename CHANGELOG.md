# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).
Versionado semántico: `MAYOR.MENOR.PARCHE`. La versión de la app está en `mobile/app.json`.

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
