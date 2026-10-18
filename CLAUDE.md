# Instrucciones para asistentes de IA

- La app está en `mobile/` (Expo SDK 57; no subir de SDK hasta que Expo Go de la App Store lo soporte, ver ADR-011). Lee también `mobile/AGENTS.md` (reglas de Expo: no fiarse de la memoria, consultar docs versionadas).
- Documentación en `docs/`; backlog en `TAREAS.md`; historial en `CHANGELOG.md`. Mantenerlos al día con cada cambio.
- iOS es la plataforma prioritaria, pero no usar nada que impida Android.
- Toda la lógica de cálculo va en `mobile/src/domain` (TypeScript puro, con tests). Si cambia una regla, actualizar `docs/REGLAS_NEGOCIO.md`.
- Cambios de esquema: nueva migración al final de `MIGRACIONES`, actualizar `TABLAS_COPIA` (copia de seguridad) y `docs/MODELO_DATOS.md`. Checklist en `docs/COPIA_SEGURIDAD.md`.
- Antes de terminar: `npm test` y `npm run typecheck` desde `mobile/`.
- Código y textos en español.
