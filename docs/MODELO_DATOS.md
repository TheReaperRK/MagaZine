# Modelo de datos

Base de datos SQLite local `magazine.db` (expo-sqlite). Esquema definido en
`mobile/src/db/migraciones.ts`. Versión actual del esquema: **5**
(guardada en `PRAGMA user_version`).

## Diagrama

```
placas 1───* pasos_placa            (receta: plantilla)
   │
   1
   │
   *
pedidos 1───* pasos_pedido 1───* registros_progreso
   │               (copia de la receta al crear el pedido)
   1
   │
   *
entregas

ajustes (clave/valor)
```

## Tablas

### `placas` — modelo de producto
| Columna | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | autoincremental |
| codigo | TEXT UNIQUE NOT NULL | código interno de la placa |
| nombre | TEXT NOT NULL | |
| descripcion | TEXT | opcional |
| creado_en | TEXT | `datetime('now')`, UTC |
| placas_por_panel | INTEGER > 0 | *(v5)* placas que lleva un panel (12). Obligatorio en la app para placas nuevas; NULL solo en placas anteriores a v5 hasta que se indique |
| foto | TEXT | *(v2)* nombre del archivo en `<documentos>/fotos/`, o NULL |
| foto_encajado | TEXT | *(v2)* ídem, foto de cómo va en la caja |
| encajado_tipo | TEXT | *(v2)* `separadores` · `peines` · NULL (sin definir) |
| encajado_pisos | INTEGER > 0 | *(v2)* separadores: **nº de separadores**; peines: nº de pisos |
| encajado_peines | INTEGER > 0 | *(v2)* solo peines |
| encajado_largos | INTEGER > 0 | *(v2)* solo peines |
| encajado_lado_a | INTEGER > 0 | *(v3)* solo separadores: placas por lado (7 de 7 × 7) |
| encajado_lado_b | INTEGER > 0 | *(v3)* solo separadores |
| encajado_por_alojamiento | INTEGER > 0 | *(v3)* solo peines; la migración pone 1 en las placas por peines existentes |
| encajado_con_tapa | INTEGER 0/1 | *(v4)* ¿lleva tapa? En separadores resta 1 piso útil. La migración pone 0 en las de peines |

**Fotos:** en la BD se guarda solo el **nombre** del archivo (`1729270000000-ab12cd.jpg`), nunca la ruta:
en iOS la ruta de la app cambia en cada actualización. Las fotos se reducen a 1280 px de ancho (JPEG 70 %).

### `pasos_placa` — receta de la placa
| Columna | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| placa_id | → placas.id | `ON DELETE CASCADE` |
| orden | INTEGER | 1, 2, 3… secuencia del proceso |
| nombre | TEXT | "Puntear electrolítico" |
| tipo | TEXT | `punteado` · `soldadura` · `corte` · `montaje` · `inspeccion` · `otro` |
| componente | TEXT | "electrolítico" (opcional) |
| lote_referencia | INTEGER > 0 | nº de **placas** del tiempo de referencia (10; o 600 si es "50 paneles" de 12) |
| minutos_lote | REAL ≥ 0 | minutos para ese lote (54) |
| paneles_referencia | INTEGER > 0 | *(v5)* si el tiempo se escribió en paneles, nº de paneles (50); si no, NULL. `lote_referencia = paneles_referencia × placas_por_panel` |

Se guarda el tiempo **tal como viene en el Excel** (10 placas = 54 min) en vez de solo el
tiempo unitario, para no perder precisión ni el dato original.

### `pedidos`
| Columna | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| placa_id | → placas.id | `ON DELETE RESTRICT` (no se puede borrar una placa con pedidos) |
| referencia | TEXT | nº de pedido |
| cliente | TEXT | opcional |
| cantidad | INTEGER > 0 | placas pedidas |
| fecha_objetivo | TEXT | `AAAA-MM-DD`, opcional |
| estado | TEXT | `abierto` · `en_curso` · `completado` · `entregado` · `cancelado` |
| notas | TEXT | |
| creado_en | TEXT | UTC |

### `pasos_pedido` — copia (snapshot) de la receta
Mismas columnas de tiempo que `pasos_placa` + `pedido_id` (CASCADE) y `paso_placa_id`
(referencia informativa, `ON DELETE SET NULL`).

**Por qué una copia:** si mañana se cambia el tiempo de un paso en la placa, los pedidos
ya lanzados mantienen los tiempos con los que se presupuestaron.

### `registros_progreso` — avance
| Columna | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| paso_pedido_id | → pasos_pedido.id | CASCADE |
| cantidad | INTEGER > 0 | placas hechas en este registro |
| fecha | TEXT | UTC |
| nota | TEXT | |
| origen | TEXT | `manual` · `finalizar` · `excel` |

El avance de un paso = `SUM(cantidad)`. Se guarda como **historial** (no como un contador)
para poder deshacer, auditar y, en el futuro, calcular ritmos reales.

### `entregas`
| Columna | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| pedido_id | → pedidos.id | CASCADE |
| cantidad | INTEGER > 0 | |
| fecha | TEXT | UTC |
| nota | TEXT | nº albarán, etc. |

### `ajustes`
| clave | valor por defecto |
|---|---|
| `horas_jornada` | `8` — **obsoleto** (2026-10-19): ya no se usa; las jornadas salen del horario real |
| `horario` | (no existe hasta guardarlo) JSON del horario semanal; si falta, `HORARIO_POR_DEFECTO` |
| `operarios` | (no existe hasta guardarlo) nº de trabajadores de la empresa, 1–99; si falta, `1` |
| `ultima_copia` | (no existe hasta la primera copia) fecha ISO de la última copia exportada o restaurada |

## Migraciones

- `PRAGMA foreign_keys = ON` se activa en cada apertura (es por conexión en SQLite).
- Cada migración corre en una transacción y sube `user_version`.
- Para cambiar el esquema: añadir un nuevo string al final de `MIGRACIONES`, nunca editar uno ya publicado.
- Al cambiar columnas, actualizar también `TABLAS_COPIA` (copia de seguridad). El test
  `esquemaCopia.test.ts` crea el esquema real en memoria y falla si no coinciden.
