# Rendimiento de URBA Manager

Base f23d54368665 de la rama jugable. El HTML público identifica el mismo merge del PR 39. El paquete es una IIFE ES2022 de esbuild 0.25.12 con CSS por revisión, dos recursos locales y escudos remotos. No hay dependencias de ejecución de npm.

## Diagnóstico previo

Node 24.24.0 en Linux virtualizado. En prototypes/a1, node --cpu-prof diagnostics/season.mjs 13 2 produjo 8063 muestras con 798 en la función anónima de spatial.mjs:2654, 558 en withSpacing, 550 en GC y 266 en nearest. La separación vuelve a filtrar los dos equipos por jugador. La cinta se captura aparte del resultado y la simulación se adelanta al visor. Los rivales ya usan resúmenes. Se mantienen ese modelo y el de M19.

La carrera sella el sobre completo, compara todos sus datos dentro de la transacción y vuelve a ejecutar el diario tras escribir. El guardado al pasar al segundo año ya supera 11 MB en la simulación rápida de San Cirano. La primera medición figura en docs/perf/initial.jsonl. El lote deportivo y la prueba larga están en ejecución. Esta revisión solo agrega instrumentos.
