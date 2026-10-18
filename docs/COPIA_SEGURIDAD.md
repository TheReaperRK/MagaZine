# Copia de seguridad

Los datos solo están en el dispositivo (ADR-003). La copia de seguridad es la única
protección frente a borrar la app, perder o cambiar de móvil.

## Uso

**Inicio → Ajustes y copia de seguridad → Copia de seguridad**

| Acción | Qué hace |
|---|---|
| **Exportar copia** | Genera `magazine-copia-AAAA-MM-DD-HHMM.json` y abre el menú de compartir de iOS: *Guardar en Archivos* (iCloud Drive / En mi iPhone), AirDrop, Mail, WhatsApp… |
| **Restaurar desde archivo** | Elige un `.json`, lo **valida entero** y muestra su contenido (fecha, nº de placas, pedidos…). Al confirmar, **sustituye todos los datos**. |
| **Deshacer última restauración** | Antes de restaurar se guarda automáticamente lo que había. Este botón lo recupera. |

**Aviso en Inicio:** si hay datos y han pasado más de 7 días desde la última copia (o nunca se ha hecho),
aparece un aviso. Días configurables en `DIAS_AVISO_COPIA` (`src/domain/copiaSeguridad.ts`).

Recomendación para el taller: exportar a **iCloud Drive** al final de cada semana (o de cada día con mucho movimiento).

## Pasar los datos a otro móvil (también iPhone → Android)

1. En el móvil viejo: Exportar copia → enviarla (AirDrop, correo, nube).
2. En el nuevo: instalar la app → Copia de seguridad → Restaurar desde archivo.

El formato es JSON, igual en iOS y Android.

## Formato del archivo

```json
{
  "app": "magazine",
  "formato": 1,
  "versionEsquema": 1,
  "versionApp": "0.2.0",
  "creadoEn": "2026-10-18T17:30:00.000Z",
  "tablas": {
    "placas": [{ "id": 1, "codigo": "PL-1", "nombre": "…", "descripcion": null, "creado_en": "…" }],
    "pasos_placa": [ … ],
    "pedidos": [ … ],
    "pasos_pedido": [ … ],
    "registros_progreso": [ … ],
    "entregas": [ … ],
    "ajustes": [{ "clave": "horas_jornada", "valor": "8" }]
  }
}
```

- Las filas van **tal cual** están en SQLite (columnas `snake_case`, mismos ids). Ver MODELO_DATOS.md.
- `formato`: versión de la estructura del archivo. `versionEsquema`: versión de la BD (`PRAGMA user_version`).
- Es legible: en caso de emergencia se puede abrir con cualquier editor de texto.

## Seguridad de la restauración

1. **Validación completa antes de tocar nada** (`validarCopia`): que sea de MagaZine, versión compatible,
   que estén todas las tablas y columnas, tipos correctos, valores permitidos (estados, tipos de operación),
   ids sin repetir, códigos de placa únicos y que todas las referencias (pedido → placa, registro → paso…) existan.
   Si algo falla: mensaje claro y **no se cambia nada**.
2. Se guarda `antes-de-restaurar.json` en la carpeta de documentos de la app (para *Deshacer*).
3. Borrado + inserción en **una sola transacción**: si falla a mitad, se revierte todo.

## Compatibilidad de versiones

| Copia | App | Resultado |
|---|---|---|
| misma `versionEsquema` | | ✅ se restaura |
| `versionEsquema` mayor | más antigua | ❌ "actualiza la app" |
| `versionEsquema` menor | más nueva | ❌ hoy. **Al crear la migración v2 hay que añadir la conversión** de copias v1 en `validarCopia` |

## Al cambiar el esquema de la BD (checklist)

- [ ] Nueva migración en `src/db/migraciones.ts`
- [ ] Actualizar `TABLAS_COPIA` en `src/domain/copiaSeguridad.ts` (el test `esquemaCopia.test.ts` falla si no coinciden)
- [ ] Convertir copias de la versión anterior (para poder seguir restaurándolas)
- [ ] Actualizar este documento y MODELO_DATOS.md

## Código

| Archivo | Responsabilidad |
|---|---|
| `src/domain/copiaSeguridad.ts` | Formato, validación, resumen, aviso (puro, con tests) |
| `src/db/copiaSeguridad.ts` | Leer todas las tablas / restaurar en transacción |
| `src/archivos/copiaSeguridad.ts` | Crear archivo, compartir (expo-sharing), elegir archivo, deshacer |
| `src/app/copia.tsx` | Pantalla |
| `src/domain/__tests__/copiaSeguridad.test.ts` | Validación |
| `src/domain/__tests__/esquemaCopia.test.ts` | Copia vs. esquema SQLite real (node:sqlite) |

## Limitaciones / futuro

- La copia es **manual**. No hay copia automática a la nube (ver TAREAS: copia automática a iCloud).
- No se sabe si el usuario llegó a guardar el archivo en el menú de compartir: la fecha de "última copia"
  se actualiza al abrir ese menú.
- El archivo no está cifrado (contiene datos de producción y clientes: tratarlo como documento interno).
