# Instrucciones para asistentes de IA

> **Si el usuario pregunta qué queda pendiente:** la lista está en `TAREAS.md` (sección "⭐ Pendiente pedido por el
> usuario" primero) y las preguntas abiertas en `docs/VARIABLES.md`. Pendiente destacado: **trabajadores
> predeterminados de la empresa en Ajustes** (P38), para usarlos como nº de operarios por defecto en la planificación.

- La app está en `mobile/` (Expo SDK 57; no subir de SDK hasta que Expo Go de la App Store lo soporte, ver ADR-011). Lee también `mobile/AGENTS.md` (reglas de Expo: no fiarse de la memoria, consultar docs versionadas).
- Documentación en `docs/`; backlog en `TAREAS.md`; historial en `CHANGELOG.md`. Mantenerlos al día con cada cambio.
- iOS es la plataforma prioritaria, pero no usar nada que impida Android.
- Toda la lógica de cálculo va en `mobile/src/domain` (TypeScript puro, con tests). Si cambia una regla, actualizar `docs/REGLAS_NEGOCIO.md`.
- Cambios de esquema: nueva migración al final de `MIGRACIONES`, actualizar `TABLAS_COPIA` (copia de seguridad) y `docs/MODELO_DATOS.md`. Checklist en `docs/COPIA_SEGURIDAD.md`.
- Antes de terminar: `npm test` y `npm run typecheck` desde `mobile/`.
- Código y textos en español.
- Para que el usuario use la app sin el PC se publica con EAS Update (canal `preview`, proyecto `@thereaperrk/magazine`).
  Tras cambios que deba ver en el móvil sin el PC, publicar de nuevo (comando en `docs/IOS_ANDROID.md`).
  `runtimeVersion` debe seguir con `policy: sdkVersion` mientras se use Expo Go.
- En Windows/PowerShell 5.1 no escribir JSON con `Set-Content -Encoding utf8` (añade BOM y rompe `package.json`).
