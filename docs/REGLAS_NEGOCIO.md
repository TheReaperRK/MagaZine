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

**Jornadas** = `minutos / jornada media del horario real` (`minutosMediosJornada`: media de minutos efectivos de
los días laborables; con el horario por defecto (4 × 460 + 400) / 5 = 448 min = 7 h 28 min). Se usa en toda la app.
El antiguo ajuste "Horas por jornada" (8 h) ya no existe.

**Editar un pedido**: referencia, cliente, cantidad, fecha objetivo y notas (no la placa: los pasos se copiaron al
crearlo). La cantidad no puede bajar de lo ya hecho en algún paso ni de lo entregado (`cantidadMinimaPedido`); al
guardar se recalcula el estado (p. ej. bajar la cantidad a lo terminado lo deja "completado"). Fechas: AAAA-MM-DD
que exista (`fechaValida`).

**Búsqueda** (listas de placas y pedidos): sin mayúsculas ni tildes; cada palabra tiene que aparecer en algún campo
(placas: código, nombre, descripción; pedidos: referencia, cliente, placa, notas, estado). `domain/busqueda.ts`.

**Carga de trabajo en Inicio** = minutos pendientes de los pedidos activos repartidos entre los trabajadores de Ajustes
(`cargaDeTrabajo`: `minutos / trabajadores`), en horas y jornadas. Debajo, en gris, el total de trabajo de una persona.

## Paneles

Implementado en `mobile/src/domain/paneles.ts` (tests en `paneles.test.ts`).

En el taller las placas vienen en **paneles** de N placas y los tiempos se miden por paneles:
**"50 paneles (12 placas x panel) = 60 min"**.

- **Placas por panel es obligatorio** al crear una placa (se puede cambiar en su ficha, pero no quitar).
- **Los tiempos se piden y se muestran siempre por panel** (no por placa): "Nº paneles = minutos".
  Por dentro todo se guarda y calcula en placas:
  `lote en placas = paneles × placas por panel` → 50 × 12 = **600 placas = 60 min** → **1,2 min por panel**.
  El nº de paneles se guarda también (`paneles_referencia`) para mostrarlo y editarlo tal como se escribió.
- La ficha de la placa muestra el **tiempo por panel** (suma de pasos); cada paso, su tiempo por panel.
- Pasos antiguos guardados en placas: se marcan "Definido en placas" y al editarlos se pasan a paneles
  (si el lote son paneles completos se convierte directo; si no, 1 panel con el mismo ritmo:
  10 placas = 54 min con panel de 12 → 1 panel = 64,8 min).
- **Cambiar las placas por panel** recalcula los pasos definidos en paneles manteniendo sus **minutos por panel**
  (50 paneles = 60 min sigue siendo 50 paneles = 60 min, ahora con más o menos placas). Los pasos en placas no cambian.
  Solo afecta a la receta; los pedidos ya creados conservan su copia.
- **Avance:** se registra en "Paneles hechos" por defecto (se multiplica por las placas por panel); también se
  puede en "Placas hechas" para un último panel incompleto.
- Se muestran equivalencias en paneles en el pedido, en el avance de cada paso, al crear el pedido y en
  "Siguiente caja" del calendario.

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

## Planificación por calendario

Implementado en `mobile/src/domain/horario.ts` y `planificacion.ts` (tests en `horario.test.ts` y
`planificacion.test.ts`). Pantalla: detalle del pedido → **🗓 Planificar por calendario**.

### Horario (Ajustes → Horario de trabajo)

| Día | Entrada | Salida | Descanso | Trabajo efectivo |
|---|---|---|---|---|
| Lunes a jueves | 7:00 | 15:00 | 20 min a las 10:00 | 7 h 40 min |
| Viernes | 7:00 | 14:00 | 20 min a las 10:00 | 6 h 40 min |
| Sábado y domingo | — | — | — | — |

La hora del descanso (10:00) y que el viernes también tenga descanso son **supuestos** (ver P28 y P29 en VARIABLES.md).
Todo es editable por día.

### Qué calcula
Desde **la hora actual** (lo que queda de la jornada de hoy + los días siguientes), para el día elegido:
- placas terminadas y **cajas completas** al empezar y al acabar la jornada;
- **hora a hora** (cada hora en punto de la jornada y la hora de salida);
- a qué hora se **cierra cada caja** ese día (y la última caja incompleta, si el pedido termina ese día);
- qué hay que hacer en cada paso para cerrar la **siguiente caja**;
- **fin estimado** del pedido (también en el detalle del pedido, con los trabajadores de Ajustes).

### Día de fin en el calendario
- El día en que se termina el pedido (última caja) se marca con 🏁 y la hora, y encima del calendario
  aparece "Pedido completo: <día> a las <hora>".
- Los días posteriores salen tachados y **no se pueden elegir**, y no se puede avanzar a meses posteriores.
  Si el pedido ya está fabricado, solo se puede elegir hoy.
- Si el fin se adelanta (p. ej. al poner más operarios) y el día elegido queda después, se pasa al día del fin.

### Estrategia óptima: caja a caja
Trabajo para tener N placas terminadas: `W(N) = Σ pasos max(0, N − hechas_paso) × min/placa_paso`.
- Cuenta lo ya hecho en cada paso y lo ya entregado (las cajas se cuentan sobre las placas terminadas no entregadas).
- El trabajo de N está contenido en el de N + 1, así que terminando **caja a caja** (todos los pasos de las placas de una
  caja antes de empezar la siguiente) cada caja sale lo antes posible. **No se trabajan placas que no hagan falta**:
  de un pedido de 5000 solo se tocan las de las cajas que se van a cerrar.
- Placas terminadas con M minutos = el mayor N con `W(N) ≤ M` (búsqueda binaria).
- **Operarios:** el trabajo se reparte entre N personas (M = minutos de horario × N). Es una aproximación: supone que
  pueden trabajar a la vez sin estorbarse. N por defecto = **Ajustes → Trabajadores** (entero de 1 a 99, por defecto 1;
  `operariosValidos`); en el calendario se puede cambiar para esa consulta sin tocar el ajuste.

Ejemplo (receta 8,9 min/placa, 40 placas/caja, lunes desde las 7:00): 40 × 8,9 = 356 min →
7:00–10:00 (180) + desde 10:20, 176 min → **1.ª caja a las 13:16**; al acabar el lunes, 51 placas = 1 caja.

### No tiene en cuenta
Festivos, vacaciones, averías, tiempos de preparación ni otros pedidos que compartan a los operarios (para eso,
la planificación conjunta de abajo).

## Planificación conjunta (varios pedidos)

Implementado en `mobile/src/domain/planificacionConjunta.ts` (tests en `planificacionConjunta.test.ts`).
Pantalla: Pedidos → **🗓 Planificar varios pedidos juntos**.

- Se eligen **hasta 3 pedidos activos** con encajado (sin encajado no hay cajas que repartir). El **orden en que se
  marcan es la prioridad**. Operarios por defecto: Ajustes → Trabajadores; todos comparten el mismo tiempo.
- Se elige **día y hora** de la entrega (horas en punto de la jornada y la hora de salida). Tiempo disponible
  `M = minutos de horario desde ahora hasta esa hora × operarios`.
- **Niveles** de cada pedido: nivel k = k cajas listas para entregar = `min(entregadas + k × porCaja, cantidad)`
  placas terminadas. Coste = `W(N)` (cuenta lo hecho en cada paso y lo entregado). El primer nivel es lo que ya
  está listo (0 min).
- **Caja de pico** (última, incompleta): solo es un nivel cuando **cierra el pedido**. Mientras el pedido no se
  termine, no se envía. Ej.: 100 placas en cajas de 40 con 90 terminadas → 2 cajas listas; la 3.ª (20 placas)
  solo cuando estén las 100.
- Un reparto cabe si `Σ coste ≤ M`. **Opciones** = repartos que caben y no desperdician tiempo (no se puede añadir
  ni una caja más a ningún pedido). Se muestran hasta 6: dando prioridad a cada pedido y varias intermedias.
  Ej. (A: 100 placas, cajas de 40, 356 min/caja; B: 200 placas, cajas de 50, 445 min/caja; 1200 min):
  3 A + 0 B (890), 2 A + 1 B (1157), 0 A + 2 B (890). "1 A + 1 B" (801) no sale: aún cabe otra caja de A.
- **Ajuste a mano** (−/+ por pedido): dice si llega, cuánto sobra o falta y cuándo estaría listo.
  "Aprovechar el tiempo que sobra" sube los pedidos por orden de prioridad.
- **Orden de trabajo**: todos los operarios con el 1.er pedido (caja a caja), luego el 2.º… con la hora a la que
  queda listo cada uno y las placas a hacer en cada paso.
- Supone que cualquier operario hace cualquier paso de cualquier pedido (P32) y no cuenta festivos (P30).

## Receta vs. pedido

Al crear un pedido se **copian** los pasos de la placa. Cambiar la receta después no
afecta a pedidos existentes, **salvo** que al editar un paso se elija **"Placa y pedidos"**:
- se aplica a los pedidos **en curso** (no entregados ni cancelados) que tienen ese paso;
- cambian nombre, tipo, componente y tiempo; **lo ya registrado como hecho no cambia**, solo se recalculan
  los tiempos restantes, la planificación y el fin estimado;
- los pedidos entregados o cancelados conservan siempre los tiempos con los que se hicieron.
