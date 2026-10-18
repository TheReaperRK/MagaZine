# Importación de Excel

> **Estado: PROVISIONAL.** El formato real de los Excel de la empresa aún no se ha
> entregado. Lo de abajo es un formato razonable para poder probar ya.

## Cómo funciona hoy

1. En el detalle de una placa → **Importar pasos desde Excel**.
2. Se abre el selector de archivos de iOS (Archivos, iCloud, AirDrop…). Acepta `.xlsx`, `.xls`, `.csv`.
3. Se lee la **primera hoja** con SheetJS.
4. `src/domain/importacion.ts` → `parsearFilas()` convierte las filas en pasos.
5. Se muestra un resumen (pasos reconocidos + filas ignoradas) y se confirma.
6. Los pasos se **añaden al final** de la receta.

## Formatos aceptados (provisionales)

### A) Tabla con cabeceras
Busca en las 20 primeras filas una fila de cabecera con tres columnas reconocibles
(sin importar mayúsculas ni tildes):

| Columna | Cabeceras aceptadas (empieza por…) |
|---|---|
| Nombre del paso | paso, proceso, operación, descripción, tarea |
| Nº de placas | placas, lote, cantidad, unidades, uds |
| Minutos | minutos, min, tiempo, duración |
| Componente (opcional) | componente, pieza, elemento |

```
| Paso                     | Placas | Minutos |
| Puntear electrolítico    | 10     | 54      |
| Soldar electrolítico     | 10     | 30      |
| Cortar pata electrolítico| 10     | 5       |
```

También se acepta una columna **Paneles** en lugar de Placas, y una columna **Placas por panel**:

```
| Paso    | Paneles | Placas por panel | Minutos |
| Soldar  | 50      | 12               | 60      |
```

### B) Texto libre en una celda
```
Puntear electrolítico; 10 placas = 54 min
Soldar electrolítico; 50 paneles (12 placas x panel) = 60 min
Cortar; 20 paneles = 30 min
```
Separador `;` `:` `,` o `-`. Unidad opcional (`placas`, `uds`, `paneles`…). Decimales con coma o punto.
El paréntesis de placas por panel acepta `x`, `por` o `/`.

### Paneles al importar
- Los pasos en paneles se convierten a placas con las **placas por panel de la placa**.
- Si la placa aún no las tiene y el Excel las indica, se guardan en la placa (se avisa antes de importar).
- Si el Excel y la placa no coinciden, o hay pasos en paneles sin saber cuántas placas lleva un panel, no se
  importa y se explica por qué.

### Deducción automática
- **Tipo** por el verbo inicial: puntear → punteado, soldar → soldadura, cortar → corte,
  montar → montaje, inspeccionar/revisar → inspección, resto → otro.
- **Componente** = el resto del nombre ("Cortar pata electrolítico" → "pata electrolítico").

## Preguntas para definir el formato definitivo

- [ ] ¿Un Excel = una placa, o un libro con varias placas (una por hoja / bloques)?
- [ ] ¿Dónde viene el código/nombre de la placa dentro del Excel?
- [ ] ¿Columnas exactas y su orden? ¿Hay celdas combinadas?
- [ ] ¿El tiempo siempre es "por N placas" o a veces por unidad / en horas / en segundos?
- [ ] ¿Hay columnas extra útiles (operario, máquina, material, nº de componentes por placa)?
- [ ] ¿Se reimporta cuando cambian los tiempos? → ¿reemplazar receta o añadir?
- [ ] ¿Vienen también pedidos o avances en Excel?
- [ ] Pedir 2–3 **Excel reales de ejemplo** y guardarlos (anonimizados) en `mobile/src/domain/__tests__/fixtures/`.

## Cuando llegue el formato real

1. Ajustar `parsearFilas()` en `mobile/src/domain/importacion.ts`.
2. Añadir tests con las filas reales en `importacion.test.ts`.
3. Si hace falta, ampliar `leerExcel.ts` (varias hojas, nombre de placa…).
4. Actualizar este documento y marcar la tarea en TAREAS.md.
