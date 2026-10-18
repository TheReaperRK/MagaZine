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
| P8 | Horas por jornada | 8 h (configurable en Ajustes) |
| P9 | ¿Cuántos operarios / puestos de soldadura trabajan a la vez? | 1 (el tiempo es "tiempo de una persona") |
| P10 | Días laborables (L–V), festivos, turnos | No se usan aún |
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

## Pedidos y entregas

| # | Pregunta | Supuesto actual |
|---|---|---|
| P12 | ¿Un pedido puede incluir varios modelos de placa? | No: 1 pedido = 1 placa × cantidad |
| P13 | ¿Se puede entregar una placa a medio hacer? | No: solo terminadas |
| P14 | ¿Datos de la entrega necesarios (albarán, transportista)? | Solo cantidad, fecha y nota |
| P15 | ¿Se puede cambiar la cantidad de un pedido ya empezado? | No implementado |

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
| Horas por jornada por defecto | `src/db/ajustes.ts` → `HORAS_JORNADA_POR_DEFECTO` | 8 |
| Tipos de operación | `src/domain/tipos.ts` → `TIPOS_OPERACION` | punteado, soldadura, corte, montaje, inspección, otro |
| Verbos para deducir el tipo | `src/domain/importacion.ts` → `VERBOS` | puntear, soldar, cortar, montar, inspeccionar, revisar |
| Cabeceras Excel reconocidas | `src/domain/importacion.ts` → `CABECERAS` | ver IMPORTACION_EXCEL.md |
| Nombre del archivo de BD | `src/app/_layout.tsx` → `NOMBRE_BD` | `magazine.db` |
| Tamaño de las fotos | `src/archivos/fotos.ts` → `ANCHO_MAXIMO`, `CALIDAD_JPEG` | 1280 px, 0.7 |
| Tipos de encajado | `src/domain/tipos.ts` → `TIPOS_ENCAJADO` | separadores, peines |
| Días para el aviso de copia | `src/domain/copiaSeguridad.ts` → `DIAS_AVISO_COPIA` | 7 |
| Colores | `src/components/ui.tsx` → `colores` | — |
