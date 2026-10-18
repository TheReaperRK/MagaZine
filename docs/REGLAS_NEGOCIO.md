# Reglas de negocio

Implementadas en `mobile/src/domain/calculos.ts` y cubiertas por
`mobile/src/domain/__tests__/calculos.test.ts`. **Si cambias una regla, cambia los dos y este documento.**

## Ejemplo de referencia

| Paso | Tiempo de referencia | Min / placa |
|---|---|---|
| 1. Puntear electrolítico | 10 placas = 54 min | 5,4 |
| 2. Soldar electrolítico | 10 placas = 30 min | 3,0 |
| 3. Cortar pata electrolítico | 10 placas = 5 min | 0,5 |
| **Total por placa** | | **8,9 min** |

Pedido de **500 placas** → 500 × 8,9 = **4.450 min ≈ 74 h 10 min ≈ 9,3 jornadas de 8 h**.

## Fórmulas

**Minutos por placa en un paso**
`mpu = minutos_lote / lote_referencia`

**Tiempo total del pedido**
`total = Σ (mpu_paso × cantidad_pedido)`

**Tiempo realizado / restante**
`realizado = Σ (mpu_paso × min(completadas_paso, cantidad))`
`restante = total − realizado`

**Progreso (%)** — ponderado por tiempo, no por unidades:
`progreso = realizado / total`
(soldar 100 placas pesa más que cortar 100 patas.)

**Placas terminadas** — aproximación: `min(completadas de cada paso)`.
Supone que los pasos son secuenciales y que una placa está terminada cuando ha pasado por todos.

**Disponibles para entregar** = `terminadas − entregadas`.

**Jornadas** = `minutos / (horas_jornada × 60)` (configurable en Ajustes, por defecto 8 h).

## Registro de avance

- Se registra por paso: "he hecho N placas de este paso".
- N debe ser entero > 0 y ≤ lo que falta en ese paso.
- **Finalizar paso** = registrar automáticamente todo lo que falta (origen `finalizar`).
- Los registros se pueden eliminar (deshacer).
- **No** se obliga a que un paso vaya por detrás del anterior (en el taller se trabaja por lotes
  y puede haber desfases). Ver pregunta abierta en VARIABLES.md.

## Entregas parciales

- Solo se pueden entregar placas **terminadas** y no entregadas.
- **Planificador:** "quiero entregar N placas más" →
  `objetivo = entregadas + N` (limitado a la cantidad del pedido) y
  `tiempo = Σ max(0, objetivo − completadas_paso) × mpu_paso`.
  Muestra el desglose por paso.

## Estado del pedido (automático)

| Condición (en este orden) | Estado |
|---|---|
| Marcado a mano como cancelado | `cancelado` (no cambia solo) |
| entregadas ≥ cantidad | `entregado` |
| terminadas ≥ cantidad | `completado` (se muestra "Fabricado") |
| hay algún avance o entrega | `en_curso` |
| nada | `abierto` |

Se recalcula tras cada registro, entrega o eliminación. "Reabrir" quita la cancelación.

## Encajado (cómo va la placa en la caja)

Implementado en `mobile/src/domain/encajado.ts` (tests en `encajado.test.ts`).

| Tipo | Datos | Ejemplo |
|---|---|---|
| **Por separadores** | separadores · placas por lado (A × B) · tapa | 16 separadores · 7 × 7 · con tapa |
| **Por peines** | pisos · peines · largos · placas por alojamiento · tapa | 1 piso · 4 peines · 5 largos · 1 · sin tapa |
| Sin definir | — | — |

La pregunta **"¿La caja lleva tapa?"** es obligatoria en los dos tipos.

### Placas por caja

**Separadores** (tapa definida con la empresa, 2026-10-18)
- `pisos útiles = separadores − 1` si lleva tapa (el último separador hace de tapa y no lleva placas);
  sin tapa, `pisos útiles = separadores`.
- `placas por caja = pisos útiles × A × B`

| Ejemplo | Cálculo | Placas/caja |
|---|---|---|
| 16 separadores, 7 × 7, sin tapa | 16 × 49 | **784** |
| 16 separadores, 7 × 7, con tapa | 15 × 49 | **735** |

Con tapa hacen falta al menos 2 separadores.

**Peines** (definido con la empresa, 2026-10-18)
- `filas = peines + 1`: no hay peine ni al principio ni al final de la caja, así que 4 peines dan 5 filas.
  *(Corregido 2026-10-18: al principio se había entendido peines + 2.)*
- `alojamientos por fila = largos − 1`: los largos hacen de pared (los dos extremos y los repartidos),
  así que 5 largos dan 4 alojamientos.
- `placas por caja = filas × alojamientos × placas por alojamiento × pisos`
- La **tapa no quita piso** en peines: se registra solo como información.

| Ejemplo | Cálculo | Placas/caja |
|---|---|---|
| 4 peines, 5 largos, 1 por alojamiento, 1 piso | 5 × 4 × 1 × 1 | **20** |
| ídem, 2 por alojamiento | 5 × 4 × 2 × 1 | **40** |
| ídem, 2 por alojamiento, 2 pisos | 5 × 4 × 2 × 2 | **80** |

### Cajas
`cajas = ⌈placas / placas por caja⌉`. Se indica cuántas van llenas y cuántas placas lleva la última,
p. ej. 500 placas a 40/caja = **13 cajas (12 llenas + 1 con 20 placas)**.

Se muestra en:
- **nuevo pedido**: cajas del pedido completo;
- **detalle del pedido**: cajas del pedido, de las placas listas para entregar, de la entrega que se está escribiendo, de cada entrega registrada y del planificador;
- botón **"Usar solo cajas llenas"** en entregas, que pone en la cantidad las placas de cajas completas disponibles.

### Reglas
- Todos los valores son enteros mayores que 0. Con peines hacen falta **al menos 2 largos**.
- Al cambiar de tipo se descartan los campos del otro tipo.
- El encajado es de la **placa**, no se copia en el pedido: si se cambia, cambian las cajas de los pedidos existentes.
- Placas guardadas con esquemas anteriores: las de peines pasan a 1 por alojamiento y "sin tapa"; las de
  separadores quedan "sin definir" hasta indicar las placas por lado y la tapa.
- Se puede añadir una **foto del encajado** además de la foto de la placa.

## Receta vs. pedido

Al crear un pedido se **copian** los pasos de la placa. Cambiar la receta después no
afecta a pedidos existentes.
