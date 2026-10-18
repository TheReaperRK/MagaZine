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

## Receta vs. pedido

Al crear un pedido se **copian** los pasos de la placa. Cambiar la receta después no
afecta a pedidos existentes.
