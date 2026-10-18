# Glosario

| Término | Significado | En el código |
|---|---|---|
| **Placa** | Modelo de producto que se fabrica (una referencia de placa) | `Placa`, tabla `placas` |
| **Receta** | Lista ordenada de pasos para fabricar una placa | `PasoPlaca[]`, tabla `pasos_placa` |
| **Paso** | Una operación del proceso: "Puntear electrolítico" | `PasoPlaca` / `PasoPedido` |
| **Tiempo de referencia** | "10 placas = 54 min" o "50 paneles = 60 min", tal como viene en el Excel | `loteReferencia` (siempre en placas), `panelesReferencia`, `minutosLote` |
| **Panel** | Conjunto de placas que vienen juntas (p. ej. 12). Los tiempos del taller se miden por paneles | `placasPorPanel`, `paneles.ts` |
| **Min/placa** | Tiempo de un paso para una sola placa (54/10 = 5,4) | `minutosPorUnidad()` |
| **Pedido** | Encargo de fabricar N placas de un modelo | `Pedido`, tabla `pedidos` |
| **Avance / registro** | "He hecho N placas de este paso" | `RegistroProgreso` |
| **Finalizar paso** | Marcar como hechas todas las placas que faltan en un paso | origen `finalizar` |
| **Terminada** | Placa que ha pasado por todos los pasos | `unidadesTerminadas()` |
| **Entrega parcial** | Entregar parte del pedido antes de terminarlo entero | `Entrega` |
| **Jornada** | Día de trabajo con entrada, salida y descanso (Ajustes → Horario) | `Jornada`, `horario.ts` |
| **Trabajo efectivo** | Minutos de la jornada sin el descanso (L–J 460, V 400) | `minutosEfectivos()` |
| **Caja a caja** | Estrategia de planificación: todos los pasos de una caja antes de empezar la siguiente | `planificacion.ts` |
| **Encajado** | Cómo se colocan las placas en la caja | `Encajado`, columnas `encajado_*` |
| **Por separadores** | Encajado en pisos separados por láminas; se indican separadores, placas por lado (7 × 7) y tapa | tipo `separadores` |
| **Tapa** | Cierre de la caja. En separadores, el último separador hace de tapa: 16 separadores con tapa = 15 pisos útiles | `conTapa` |
| **Pisos útiles** | Pisos que llevan placas (separadores − tapa) | `pisosUtiles` |
| **Por peines** | Encajado con peines y largos; se indican pisos, peines, largos y placas por alojamiento | tipo `peines` |
| **Peine** | Pieza que divide la caja en filas. No hay peine en los extremos: N peines = N + 1 filas | `peines` |
| **Largo** | Pieza que hace de pared a lo largo de la fila (incluidos los extremos): N largos = N − 1 alojamientos | `largos` |
| **Alojamiento** | Hueco entre dos largos dentro de una fila, donde van 1 o más placas | `porAlojamiento` |
| **Placas por caja** | Capacidad de una caja según el encajado | `capacidad()` |
| **Punteado** | Fijar con puntos de soldadura antes de soldar del todo | tipo `punteado` |
| **Soldadura TIG** | Soldadura con electrodo de tungsteno y gas inerte | tipo `soldadura` |
| **Electrolítico** | Condensador electrolítico (componente) | `componente` |
| **Snapshot** | Copia de la receta guardada en el pedido al crearlo | tabla `pasos_pedido` |
| **Expo Go** | App de la App Store para probar la app en desarrollo | — |
| **EAS** | Servicio de Expo para compilar y publicar en la nube | — |
