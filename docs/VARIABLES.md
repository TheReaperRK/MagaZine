# Variables y preguntas abiertas

Cosas que afectan al diseño o a los cálculos y que **aún no están decididas**.
Cuando se responda una, anotar la respuesta, la fecha y qué cambió en el código.

## Proceso de fabricación

| # | Pregunta | Supuesto actual | Impacto |
|---|---|---|---|
| P1 | ¿Los pasos son estrictamente secuenciales? ¿Se puede soldar una placa que no está punteada? | No se fuerza el orden | Validación de avance; cálculo de terminadas |
| P2 | ¿Hay pasos en paralelo (dos operarios a la vez en pasos distintos)? | No se modela | Tiempo real vs. suma de tiempos |
| P3 | ¿Hay tiempos de preparación fijos por lote (montar utillaje, calentar)? | No, todo es proporcional | Tiempos de pedidos pequeños subestimados |
| P4 | ¿Se registra merma / placas defectuosas / retrabajos? | No | Cantidad real a fabricar > pedida |
| P5 | ¿Una placa puede tener varios componentes iguales (p. ej. 4 electrolíticos)? ¿El tiempo del Excel ya lo incluye? | Sí, el tiempo es por placa completa | Interpretación del Excel |
| P6 | ¿Interesa registrar qué operario hizo cada avance? | No | Nueva columna en `registros_progreso` |
| P7 | ¿Interesa registrar el tiempo real empleado? | No | Recalibrar recetas |

## Planificación

| # | Pregunta | Supuesto actual |
|---|---|---|
| P8 | Horas por jornada | ✅ Horario real: L–J 7–15, V 7–14, 20 min de descanso (Ajustes). Las 8 h quedan solo para estimaciones rápidas |
| P9 | ¿Cuántos operarios / puestos de soldadura trabajan a la vez? | Nº de trabajadores de Ajustes (por defecto 1); en el calendario se puede indicar otro número |
| P10 | Días laborables (L–V), festivos, turnos | L–V según horario; festivos no (P30) |
| P11 | ¿Varios pedidos se reparten la misma capacidad? ¿Prioridades? | No se modela |

## Encajado

| # | Pregunta | Supuesto actual | Impacto |
|---|---|---|---|
| P22 | ¿Cuántas placas caben en una caja según el encajado? | ✅ **Respondida 2026-10-18**: separadores = pisos útiles (separadores − tapa) × A × B; peines = (peines + 1) × (largos − 1) × por alojamiento × pisos | Implementado (REGLAS_NEGOCIO.md) |
| P26 | ¿Se puede mezclar en una caja placas de distintos pedidos? ¿Se aceptan cajas incompletas? | Sí, la última caja puede ir incompleta | Cálculo de cajas por entrega |
| P27 | ¿El encajado debería copiarse en el pedido (como los pasos) para que no cambie si se edita la placa? | No, se usa el actual de la placa | Cajas de pedidos antiguos |
| P23 | ¿Hay más tipos de encajado aparte de separadores y peines? | Solo esos dos | Nuevo valor en `TIPOS_ENCAJADO` + migración |
| P24 | ¿Hace falta registrar medidas o referencia de la caja? | No | Nuevas columnas |
| P25 | ¿Más de una foto por placa (cara/cruz, detalle de soldadura)? | 1 de placa + 1 de encajado | Tabla `fotos` en vez de columnas |

## Planificación por calendario

| # | Pregunta | Supuesto actual | Impacto |
|---|---|---|---|
| P28 | ¿A qué hora es el descanso de 20 min? | 10:00 (editable en Ajustes) | Hora exacta de cada caja |
| P29 | ¿El viernes también hay 20 min de descanso? | Sí ("20 minutos diarios") | Viernes: 6 h 40 min efectivos |
| P30 | ¿Festivos, vacaciones, puentes? | No se tienen en cuenta | Fechas demasiado optimistas esas semanas |
| P31 | ¿Varios pedidos a la vez comparten operarios? ¿Prioridades? | 2026-10-19: planificación conjunta de hasta 3 pedidos (comparten operarios; prioridad = orden de selección). El detalle y el calendario de un pedido siguen planificándolo como si fuera el único | Fechas optimistas si hay varios pedidos en marcha |
| P32 | ¿Hay pasos que no puede hacer cualquiera / máquinas limitadas (p. ej. 1 equipo TIG)? | Operarios intercambiables | Con varios operarios el cálculo es aproximado |
| P38 | **Trabajadores de la empresa** (pedido 2026-10-18): ¿cuántos trabajadores hay? ¿Se guardan con nombre? ¿Todos hacen todos los pasos? ¿Trabajan todos en el mismo pedido o se reparten? | 2026-10-19: implementado solo el **número** (Ajustes → Trabajadores, por defecto 1); se usa en calendario y fin estimado. Sin nombres; todos hacen todos los pasos y trabajan en el pedido planificado | Valor por defecto de "Operarios" en calendario y fin estimado; base para planificar varios pedidos (P31) y asignar avances a personas (P6) |
| P39 | Planificación conjunta: ¿se trabaja un pedido entero (sus cajas) y luego el siguiente, o se intercalan cajas de varios? | Orden sugerido: todos con el 1.º, luego el 2.º. El nº de cajas a la hora elegida es el mismo en ambos casos | Solo cambia la hora a la que queda listo cada pedido |
| P40 | ¿Hace falta planificar juntos pedidos sin encajado (contando placas) o más de 3 pedidos? | No: solo con encajado y hasta 3 | Pedidos que no se pueden elegir |
| P41 | ¿La caja de pico de un pedido puede ir con otra entrega antes de cerrar el pedido? | No: solo sale cuando cierra el pedido (pedido 2026-10-19) | Cajas por entrega |

## Paneles

| # | Pregunta | Supuesto actual | Impacto |
|---|---|---|---|
| P33 | ¿Los pedidos se piden en paneles o en placas? | En placas (se muestra la equivalencia en paneles) | Campo de cantidad del pedido |
| P34 | ¿Las entregas y las cajas se cuentan en paneles? | En placas | Entregas / encajado |
| P35 | Si cambian las placas por panel de una placa, ¿hay que actualizar también los pedidos en curso? | No, solo la receta | Tiempos de pedidos abiertos |
| P36 | ¿Una misma placa puede venir en paneles de distinto tamaño? | No, un tamaño por placa | Habría que guardar el tamaño por pedido |
| P37 | ¿Hay alguna placa que NO vaya en paneles? | ✅ 2026-10-18: todo va por paneles; los tiempos se piden por panel | Placas por panel obligatorio |

## Pedidos y entregas

| # | Pregunta | Supuesto actual |
|---|---|---|
| P12 | ¿Un pedido puede incluir varios modelos de placa? | No: 1 pedido = 1 placa × cantidad |
| P13 | ¿Se puede entregar una placa a medio hacer? | No: solo terminadas |
| P14 | ¿Datos de la entrega necesarios (albarán, transportista)? | Solo cantidad, fecha y nota |
| P15 | ¿Se puede cambiar la cantidad de un pedido ya empezado? | Sí (2026-10-19), pero no por debajo de lo ya hecho en algún paso o entregado |

## Uso y datos

| # | Pregunta | Supuesto actual |
|---|---|---|
| P16 | ¿Lo usa una sola persona en un solo móvil? | Sí (datos solo locales) |
| P17 | ¿iPhone, iPad o ambos? | Ambos (`supportsTablet: true`) |
| P18 | ¿Qué volumen de datos? (placas, pedidos/año) | Decenas de placas, cientos de pedidos |
| P19 | ¿Copia de seguridad a dónde? (iCloud, correo, PC) ¿Cada cuánto? | Manual vía menú compartir; aviso a los 7 días |
| P20 | ¿Idioma: solo español? | Sí |
| P21 | Nombre definitivo de la app y bundle id | "MagaZine" / `com.magazine.produccion` |

## Valores configurables en el código

| Valor | Dónde | Actual |
|---|---|---|
| Jornada para pasar tiempo a jornadas | `src/domain/horario.ts` → `minutosMediosJornada` | media del horario (7 h 28 min) |
| Tipos de operación | `src/domain/tipos.ts` → `TIPOS_OPERACION` | punteado, soldadura, corte, montaje, inspección, otro |
| Verbos para deducir el tipo | `src/domain/importacion.ts` → `VERBOS` | puntear, soldar, cortar, montar, inspeccionar, revisar |
| Cabeceras Excel reconocidas | `src/domain/importacion.ts` → `CABECERAS` | ver IMPORTACION_EXCEL.md |
| Nombre del archivo de BD | `src/app/_layout.tsx` → `NOMBRE_BD` | `magazine.db` |
| Tamaño de las fotos | `src/archivos/fotos.ts` → `ANCHO_MAXIMO`, `CALIDAD_JPEG` | 1280 px, 0.7 |
| Tipos de encajado | `src/domain/tipos.ts` → `TIPOS_ENCAJADO` | separadores, peines |
| Operarios por defecto (calendario y fin estimado) | `src/app/pedidos/planificar.tsx` (`'1'`) y `src/app/pedidos/[id].tsx` (`operarios: 1`) → **pendiente pasar a Ajustes (P38)** | 1 |
| Horario por defecto | `src/domain/horario.ts` → `HORARIO_POR_DEFECTO` (el guardado está en `ajustes.horario`) | L–J 7–15, V 7–14, 20 min a las 10:00 |
| Días para el aviso de copia | `src/domain/copiaSeguridad.ts` → `DIAS_AVISO_COPIA` | 7 |
| Colores | `src/components/ui.tsx` → `colores` | — |
