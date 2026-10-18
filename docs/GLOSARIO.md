# Glosario

| Término | Significado | En el código |
|---|---|---|
| **Placa** | Modelo de producto que se fabrica (una referencia de placa) | `Placa`, tabla `placas` |
| **Receta** | Lista ordenada de pasos para fabricar una placa | `PasoPlaca[]`, tabla `pasos_placa` |
| **Paso** | Una operación del proceso: "Puntear electrolítico" | `PasoPlaca` / `PasoPedido` |
| **Tiempo de referencia** | "10 placas = 54 min" tal como viene en el Excel | `loteReferencia`, `minutosLote` |
| **Min/placa** | Tiempo de un paso para una sola placa (54/10 = 5,4) | `minutosPorUnidad()` |
| **Pedido** | Encargo de fabricar N placas de un modelo | `Pedido`, tabla `pedidos` |
| **Avance / registro** | "He hecho N placas de este paso" | `RegistroProgreso` |
| **Finalizar paso** | Marcar como hechas todas las placas que faltan en un paso | origen `finalizar` |
| **Terminada** | Placa que ha pasado por todos los pasos | `unidadesTerminadas()` |
| **Entrega parcial** | Entregar parte del pedido antes de terminarlo entero | `Entrega` |
| **Jornada** | Día de trabajo de N horas (Ajustes) | `aJornadas()` |
| **Punteado** | Fijar con puntos de soldadura antes de soldar del todo | tipo `punteado` |
| **Soldadura TIG** | Soldadura con electrodo de tungsteno y gas inerte | tipo `soldadura` |
| **Electrolítico** | Condensador electrolítico (componente) | `componente` |
| **Snapshot** | Copia de la receta guardada en el pedido al crearlo | tabla `pasos_pedido` |
| **Expo Go** | App de la App Store para probar la app en desarrollo | — |
| **EAS** | Servicio de Expo para compilar y publicar en la nube | — |
