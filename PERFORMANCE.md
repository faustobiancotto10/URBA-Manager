# Rendimiento móvil y estabilidad de URBA Manager

## Pizarra en partido · PR 45

[36 partidos por nivel de práctica y pruebas de pantalla](docs/CIERRE-TACTICA.md). Las muestras deportivas no miden velocidad. No comparar huellas de simulación entre Node 24.24.0 y 22.16.0, las dos pruebas de V10 que fallan en 24 ya fallaban en la base 1339fc1.

## Pizarra v2 · regresión sin órdenes

[Serie nueva](docs/validacion/cierre-xv.jsonl) contra [PR 43](docs/validacion/cancha-xv.jsonl). Coincidencia exacta en 100/100 por marcador, cantidad de eventos y huellas de log, informe con destacados y cinta. Node 22.16.0, NODE_OPTIONS=--experimental-strip-types, desde prototypes/a1, ejecutar ALL_TAPES=1 node diagnostics/perf-xv.mjs i 3 100 con i igual a 0, 1 y 2 en paralelo y ordenar por i. Medianas de 2669,5 ms de pared y 3073,5 ms de CPU por partido con captura en esta ejecución. La concurrencia cambió respecto del PR 43. No calcular mejoras relativas de velocidad con estas muestras ni extrapolar FPS o autonomía de un teléfono. [Detalles de la validación](docs/CIERRE-TACTICA.md).

## PR 43 · control de equivalencia con cinta íntegra

Comparación con 90cd73e40a48, sin libro táctico. Node 22.16.0, dos procesos por versión simultáneos, seis cruces y cuatro estilos. En `prototypes/a1`, usar `NODE_OPTIONS=--experimental-strip-types ALL_TAPES=1 node diagnostics/perf-xv.mjs 0 1 100`. En la base aplicar el mismo diagnóstico de esta rama para capturar todos los partidos. [100 pares ordenados por i](docs/validacion/cancha-xv.jsonl). La columna control corresponde a la base.

| Medición | Base | Candidato | Cambio |
|---|---:|---:|---:|
| Mediana por partido con captura | 2368,5 ms | 2398,5 ms | +1,27 % |
| Mediana de CPU por partido | 2616 ms | 2681,5 ms | +2,50 % |
| Eventos | 368957 | 368957 | 0 |
| Marcador, log, informe y cinta coincidentes | 100 | 100 | 0 |

Las duraciones son de procesos en competencia en el mismo entorno y no prueban mejora ni degradación sistemática. La comparación válida aquí es la igualdad deportiva y visual. Los 100 hashes de cinta incluyen todas las muestras. La pizarra ensaya en el trabajador de carrera cuando está disponible, extrae solo ventanas con inicio y mantiene una cinta de ensayo por editor. El RAF de ensayo se cancela al pausar, editar, ocultar o salir. La prueba de navegador registró 82 secuencias de ensayo y un partido con 15 repeticiones, 14 retornos automáticos y uno manual. Reloj virtual para los retornos, sin deducción de FPS físicos.

Base jugable y publicada al iniciar la auditoría `f23d54368665`, integración de [#39](https://github.com/faustobiancotto10/URBA-Manager/pull/39). Cambios en [#40](https://github.com/faustobiancotto10/URBA-Manager/pull/40). Mediciones en Linux virtualizado. La primera serie y las pruebas de motor usaron Intel Xeon Platinum 8573C. El cierre del PR y los ensayos de guardado usaron AMD EPYC 9V74. Se comparan corridas con el mismo equipo dentro de cada serie. Los tiempos fluctúan y no representan un teléfono físico.

## Comparación del paquete final

Se midieron la base `f23d54368665` y el código jugable `f494b829adeb` con los comandos de Pages y esbuild 0.25.12. [Mediciones de la base](docs/perf/packaged-before.jsonl) y [mediciones finales](docs/perf/packaged-after.jsonl). Los cambios posteriores del informe y de los diagnósticos no forman parte del juego distribuido.

Tres recorridos por versión, en orden A B B A A B, con Chromium 143.0.7499.0 y Playwright 1.62.1 en modo headless, pantalla táctil emulada de 874 × 402 CSS y escala 2. San Cirano, Top 14, semilla `00112233445566778899aabbccddeeff`, misma selección y táctica. Servidor local en un contexto nuevo, escudos externos bloqueados. La tabla usa medianas y muestra la variación respecto de la base. Las cifras negativas indican una reducción.

| Indicador | Antes | Después | Variación |
|---|---:|---:|---:|
| Menú montado, ms | 46 | 42 | −8,7 % |
| Evento load, ms | 74 | 62 | −16,2 % |
| Crear carrera, ms | 150 | 108 | −28 % |
| Manejador de navegación, ms | 4 | 4 | 0 % |
| Navegación hasta dos callbacks, ms | 33 | 33 | 0 % |
| Abrir Captación, ms | 50 | 33 | −34 % |
| Entrenar, ms | 246 | 111 | −54,9 % |
| Descansar, ms | 244 | 83 | −66 % |
| Elegir XV, ms | 81 | 55 | −32,1 % |
| Jugar y abrir el visor, ms | 7.026 | 3.511 | −50 % |
| Ir al final, ms | 24 | 19 | −20,8 % |
| Seis rivales, ms | 1.185 | 291 | −75,4 % |
| Cerrar fecha, ms | 1.250 | 272 | −78,2 % |
| Fecha completa, ms | 10.031 | 4.381 | −56,3 % |
| Reabrir después de recargar, ms | 3.450 | 2.807 | −18,6 % |
| Tareas largas de la ventana | 22 | 1 | −95,5 % |
| Duración total de esas tareas, ms | 9.642 | 97 | −99 % |
| Tarea más larga, ms | 3.155 | 97 | −96,9 % |
| Callbacks por segundo | 59,8 | 60 | +0,3 % |
| Intervalo p95, ms | 16,8 | 16,7 | −0,6 % |
| Heap JS de la ventana durante el partido, MB | 91,7 | 14,03 | −84,7 % |
| Heap JS de la ventana al cerrar la fecha, MB | 91,1 | 4,29 | −95,3 % |
| Guardado de la fecha, bytes | 3.449.104 | 3.449.104 | 0 % |
| Recursos al evento load, bytes | 1.042.461 | 815.830 | −21,7 % |
| JS completo en disco, bytes | 828.537 | 481.016 | −42,0 % |

El menú se considera montado cuando aparece `#universe`. Se miden el manejador síncrono y dos `requestAnimationFrame` tras liberarse `aria-busy` en tres vueltas por doce secciones. La fecha suma entrenamiento, descanso, selección, jugar, ir al final, rivales y cierre por recorrido. Se excluyen los cinco segundos de observación. Los seis recorridos acabaron 41 a 5 y reabrieron la fecha 2. Los recursos de `load` incluyen los cuerpos locales ya recibidos, sin HTML, cabeceras ni compresión. Algunas descargas del Worker pueden terminar después.

Las tareas largas de `PerformanceObserver` se cuentan en la ventana hasta el cierre de la fecha. El heap se tomó por CDP tras solicitar GC. **Excluye el Worker, los buffers transferidos, la GPU e IndexedDB.** La caída del heap de la ventana no permite deducir el ahorro total de RAM. La medición del manejador por separado permite distinguir el procesamiento síncrono del tiempo hasta la siguiente actualización de pantalla. Aún hay tareas de más de 50 ms. Las tasas de callbacks por sí solas no miden la presentación en la pantalla física.

## Crear y recuperar partidas

En una primera medición de tres arranques la creación pasó de 149 a 184 ms. La revisión mostró que la apertura de una partida nueva volvía a generar todos los jugadores para comprobar el estado creado en la misma operación. Ahora se reutiliza ese estado recién sellado solo después de confirmar la inserción. Las aperturas en frío y los cambios de otra pestaña conservan la verificación del diario. Hay una prueba de igualdad del modelo leído desde otra conexión, de inserción duplicada y de independencia de partidas.

Se aisló la creación con [nueve arranques por versión](docs/perf/create.jsonl), intercalando las tres versiones. Medianas de 157 ms en la base, 133 ms en `a286384644e2` y 101 ms al reutilizar el plantel inicial de `6091f44ca0c9`. El primer aumento no se reprodujo en esta muestra mayor. La mejora sobre la base fue del 35,7 %.

## Repeticiones con la caché llena

Una vez alcanzado el tope de doce, cada inserción deserializaba todas las cintas para elegir la más antigua. Se probó indexar directamente el registro completo. En Chromium las primeras doce escrituras pasaron de 168,5 a 327 ms de mediana. Se descartó esa variante. El índice definitivo opera sobre fechas separadas del contenido. Los dos registros se insertan y eliminan en la misma transacción. Los empates se resuelven por la misma clave primaria que antes.

[Pruebas intermedias](docs/perf/replay-trials.jsonl) en orden sin índice y con índice directo. [Comparación de la base y la implementación elegida](docs/perf/replay-final.jsonl). En cada versión se generó una cinta del partido real del juego y se escribió bajo 18 claves de ensayo. Se verificaron las doce claves retenidas, la igualdad de la última cinta, el marcador y el hash del registro dentro de cada navegador. Las duraciones incluyen la transacción de IndexedDB. Cada celda resume las escrituras consecutivas de un ensayo, sin simular 18 encuentros distintos.

| Navegador y escrituras | Base, ms | Final, ms | Variación |
|---|---:|---:|---:|
| Chromium 143, 1 a 12 | 1.261,5 | 171,5 | −86,4 % |
| Chromium 143, 13 a 18 | 2.230 | 152 | −93,2 % |
| WebKit 26.5, 1 a 12 | 851,5 | 90 | −89,4 % |
| WebKit 26.5, 13 a 18 | 1.310,5 | 131 | −90,0 % |

La base opcional `:replays` migra de versión 1 a 2 al primer uso y lee las fechas anteriores una sola vez. Las cintas conservan la versión 1 y el formato de las partidas sigue en `career-v1`. Las pruebas cubren un índice con doce cintas antiguas, una actualización bloqueada por otra pestaña, un fallo entre ambas escrituras y la limpieza de una partida sin tocar las otras. Ante una apertura bloqueada el visor puede reconstruir desde la simulación. El coste inicial de migrar doce cintas pesadas no se midió en un teléfono.

## Compatibilidad y reproducción gráfica

En Chromium se recorrieron las quince secciones, menú, selector de clubes, ficha individual y aviso de orientación en 667 × 375, 844 × 390, 852 × 393, 932 × 430, 1024 × 768, 1366 × 768 y 1920 × 1080. En 852 × 393 se inyectaron márgenes de 59 px a los lados y 21 px abajo. Se abrió el partido dirigido, con plan, datos y suplentes, se avanzó al descanso y al final, se confirmó el resultado y se llegó a la fecha 2 con una sola acta de M19 A. Los escudos externos se bloquearon en ese ensayo local. También se repitió el recorrido de gestión y partido con `Worker` deshabilitado. Se obtuvo el mismo 41 a 5 y un guardado de 3.449.104 bytes. Esa alternativa no ofrece el mismo aislamiento del trabajo pesado.

Se abrió en cada navegador el guardado que había producido la versión anterior, en el mismo origen. Se comprobó que conserva revisión, checksum, un resultado de M19 A y longitud del registro. Se abrieron los 299 rivales en Captación, se suspendió y reanudó la reproducción, se giró el visor pausado y se entrenó después de recargar. Se probaron 390 × 844, 844 × 390, 932 × 430, 667 × 375 y 874 × 402. El aviso vertical preservó el estado.

[Dibujos de la cancha](docs/perf/frames.jsonl) durante cinco segundos por perfil sobre la misma repetición, con treinta jugadores, en el mismo orden que la tabla. Se cuentan actualizaciones de `data-action` del canvas agrupadas por notificación, incluyendo el sorteo. El p95 mide los milisegundos entre esas actualizaciones. El ensayo mide trabajo de dibujo en navegadores sin pantalla. Se desconoce cuántos cuadros presentó una GPU física.

| Perfil | Chromium, dibujos/s | p95, ms | WebKit, dibujos/s | p95, ms |
|---|---:|---:|---:|---:|
| Automático | 60,1 | 17,4 | 54,7 | 25 |
| Ahorro de batería | 29,8 | 33,7 | 30 | 48 |
| Equilibrado | 60 | 17,1 | 58,1 | 21 |
| Alta calidad | 60 | 17 | 54,3 | 26 |
| Automático al volver | 60 | 17,8 | 54,4 | 25 |

En la [prueba anterior](docs/perf/frames-before.jsonl) de ahorro, WebKit dibujó 22,6 veces por segundo. El visor volvía a esperar un intervalo entero desde cada cuadro tardío. Al conservar el próximo vencimiento, el promedio subió a 30. El p95 de 48 ms muestra que los intervalos siguen siendo irregulares. Chromium pasó de 29,6 a 29,8. El tiempo transcurrido sigue midiendo el movimiento y no se acumula trabajo durante una suspensión. La prueba unitaria incluye 30, 50, 55, 60, 90, 120 y 144 Hz.

Al volver cinco veces a Inicio, Chromium conservó 1.150 nodos, 47 escuchas de eventos y un documento. El heap de la ventana tras solicitar GC pasó de 4,52 a 4,63 MB. Es una observación breve. Quedan por medir sesiones de varias horas, el Worker y el consumo de un dispositivo real. Ni los 60 cuadros/s ni los 30 de ahorro están garantizados.

En la base, a igualdad de semilla e inputHash, Chromium produjo 41 a 5 y WebKit 43 a 5. La primera diferencia observada fue la velocidad del portador en el offload del tick 223, 0,8156900863506373 frente a 0,8156900863506318. En cada navegador, el resultado y el logHash se mantuvieron de la base a la optimización. No se redondeó la física para forzar igualdad entre motores JavaScript. Queda pendiente investigar la reproducibilidad numérica entre navegadores antes de compartir partidas entre ellos.

## Perfil y cambios

- En Node 24.24.0, `node --cpu-prof diagnostics/season.mjs 13 2` produjo 8.063 muestras, con 798 en el callback de spatial.mjs:2654, 558 en withSpacing, 550 en GC y 266 en nearest. El motor evalúa la pertenencia a los equipos después de las decisiones y antes de mover a nadie. Busca el mínimo en una pasada cuando solo hace falta un jugador. Conserva desempate por puesto, reloj, 30 jugadores, orden de acumulación, físicas, reglas, táctica y frecuencia de decisión. Los consumos de minutos y carga se comparten por identidad entre mitades y sustituciones. La cinta conserva los datos de cada tick sin arrays intermedios por atleta. No se justificó una grilla espacial para 30 jugadores.
- En el perfil de una temporada rápida hubo 10.750 muestras, 3.543 en visit, 1.665 en structuredClone y 1.207 en stringJSON. El calendario construido y congelado por el catálogo admite memoización. Los objetos externos siguen validándose. Los años cerrados se reincorporan tras cada comando y se consultan en el cambio de temporada. Las proyecciones clonan el plantel que modifican. Rivales agrupa una vez por equipo y usa el cálculo resumido existente. No se generan cámaras para esos encuentros.
- El controlador de carrera trabaja en un Worker de módulo. La entrada del Worker y la interfaz comparten el mismo sufijo de revisión en Pages. La alternativa local se activa si no arranca. Un error con una escritura en curso deja el comando pendiente para su reintento idempotente. La ventana recibe las vistas y la cinta mediante buffers Float64 transferibles con marcas de ausencia de ruck. Se conservan los valores numéricos y los dorsales, sin redondeos. El resultado se calcula antes de animar. El coste del transporte está incluido en Jugar.
- Se conserva el formato career-v1 y el almacenamiento nativo. El adaptador compara todo el registro leído con la base privada inmutable, incluidos recibos rechazados a igual revisión. Vuelve a verificar el checksum ante diferencias. Solo después de completar la transacción se reutiliza el resultado de la transición local. Se reconstruyen exposición y tabla a partir del log sellado. Una apertura en frío verifica el diario. La caché de verificación se limita a una carrera. Las cintas usan el límite de 12 existente, la expulsión se decide por fecha y se borran por clave al eliminar un slot.
- Se libera la referencia al canvas anterior, se desconectan observadores y se evita reconstruir la interfaz completa al entrar en espera. Captación crea grupos de 40 filas al desplazarse con botón alternativo, manteniendo filtros sobre la lista completa. Se conservan las vistas de gestión, formación, historial y M19 A. Se suspende la animación al ocultarse y se evita sumar ese intervalo al reloj.
- Configuración ofrece Automático, Ahorro de batería, Equilibrado y Alta calidad. Automático reduce la densidad en escalones de 0,5 tras dos ventanas consecutivas de 120 cuadros con más de 30 por encima de 24 ms. Evita oscilar dentro del partido. Los límites fijos son 1, 1,5 y 2 respectivamente y se mantiene el tope original de 2,35 millones de píxeles. Ahorro apunta a 30 cuadros/s. No se midieron batería, temperatura, autonomía ni potencia de GPU.
- La primera iteración minificó la IIFE, conserva JS y CSS por SHA, la fuente local de 21.440 bytes, portada WebP de 131.640 y CSS de 60.844. Sin dependencias nuevas en el juego. Con caché desactivada el Worker pidió el mismo JS una segunda vez. En esas condiciones se contabilizan 1.174.970 bytes de recursos locales frente a 1.041.817, sin contar HTML, cabeceras ni compresión de transporte. No confundir tamaño de archivo con tráfico de red. La división posterior se describe en el apartado de distribución.

## Regresión deportiva

[Base de 100 partidos](docs/perf/xv-before.jsonl) y [segunda corrida optimizada](docs/perf/xv-final.jsonl). Cuatro procesos, modelo espacial V13, seis cruces, cuatro planes y 25 semillas. El campo log cubre todos los eventos, sus tiempos, posesión, pases, puntos, tackles, rucks, patadas, evasiones, offloads, formaciones, sanciones y cambios. El campo full incluye también entradas identificadas por inputHash, marcador, minutos, estadísticas y destacados. Los cuatro primeros partidos incluyen tape para toda la reproducción. La primera versión divergió en los casos 52, 63 y 91 al reutilizar una referencia móvil como destino. Se restauró la captura de ambas coordenadas antes del movimiento. La repetición completa igualó los 100 pares y los 371.953 eventos, incluidas las cuatro cintas. No se deduce cobertura de incidentes que no aparecieron.

| Partidos completos | Base | Candidato | Variación |
|---|---:|---:|---:|
| Media por partido, ms | 6.627 | 5.935 | −10,4 % |
| Mediana por partido, ms | 3.812,5 | 3.938 | +3,3 % |
| Mediana de CPU del proceso, ms | 5.090 | 4.674 | −8,2 % |
| Suma de CPU, s | 770,6 | 649,6 | −15,7 % |

La CPU se obtuvo con process.cpuUsage y puede superar el tiempo de pared. Las corridas se solaparon con otras pruebas. El tiempo de simulación aislada no mejoró en todas las métricas. La mayor ganancia de la interfaz proviene de evitar la resimulación inmediata al confirmar y apartar trabajo del hilo visual.

## Veinte temporadas consecutivas

[Antes](docs/perf/career-before.jsonl) y [después](docs/perf/career-after.jsonl). Una carrera continua por versión, 520 fechas, 3.640 resultados de Primera y 520 de M19 A. Se usó PLAY rápido existente, RIVALS, CLOSE_WEEK con finanzas y NEXT_SEASON. El banco usa el reductor de reproducción y sella el sobre en los cuatro cortes. No reproduce escrituras de IndexedDB en cada paso, entrenamientos opcionales ni 520 partidos espaciales. Hubo igualdad de los cuatro checksums, tamaños y recuentos de eventos.

| Año | Temporada antes, s | Después, s | Variación | Transición antes / después, ms | JSON, MB |
|---|---:|---:|---:|---:|---:|
| 1 | 27,33 | 43,13 | +57,8 % | 927 / 236 | 11,80 |
| 5 | 34,62 | 4,54 | −86,9 % | 371 / 163 | 57,49 |
| 10 | 12,82 | 4,57 | −64,4 % | 229 / 164 | 114,64 |
| 20 | 23,93 | 6,90 | −71,2 % | 258 / 148 | 228,70 |
| Mediana de 20 | 20,74 | 11,14 | −46,3 % | 302 / 285,5 | — |

La mediana de las 520 fechas pasó de 664 a 318 ms. El primer año fue más lento con fuerte contención de CPU. Solo hay una observación por año. El sellado final tardó 33,16 y 26,91 s, con 737,2 y 738,0 MB de heap tras GC y el sobre materializado. **El costo del guardado completo sigue creciendo.** No está demostrado que una carrera de 20 años se pueda guardar y reabrir en iOS. La siguiente mejora prioritaria es un archivo incremental por temporada con migración atómica, validación de cada bloque, prueba ante falta de cuota y lectura de v1. No se purgó historia ni se cambió el esquema para maquillar las cifras.

## Reinicio real del navegador

Prueba adicional `URBA_TOP14_LONG=1 node career/browser-check.mjs` con Node 22.16.0 y Chromium 143, once escenarios aprobados. La carrera de Top 14 con San Cirano acumuló 130 comandos y 16.855 eventos. Se construyó en 46.210 ms con dos decisiones de entrenamiento por fecha y se escribió el estado final de 12.939.579 bytes en IndexedDB. Luego se cerró el navegador por completo. La reapertura en frío tardó 4.656 ms y reconstruyó los 182 resultados, 26 con detalle completo y 26 partidos por equipo. [Salida del ensayo](docs/perf/reopen.json). Se usó el modo rápido y una sola escritura de temporada. La comparación de paquetes anterior sí utiliza el partido espacial y el guardado interactivo.

## Ajuste de la distribución

Se midió la descarga con un servidor local y max-age=600. Al iniciar el Worker desde la misma IIFE, Chromium recuperó la segunda solicitud desde caché y WebKit volvió a transferir los 480.621 bytes. Se separaron las entradas de interfaz y carrera en módulos ES con la misma revisión. Los módulos compartidos se identifican por hash de contenido. Se aislaron las constantes de versión para que el catálogo del menú no importe la simulación entera. El paquete de `4cbdff430e74` ocupaba 480.534 bytes JS en disco. El cierre ocupa 481.016 bytes, incluidos los módulos de respaldo. Se mantiene la carga local sin compilar. Como referencia histórica, los datos [antes](docs/perf/chromium-before.jsonl) y [después](docs/perf/chromium-after.jsonl) de la primera iteración corresponden a la comparación con `63aee6a`, anterior a separar el paquete y corregir el giro. No se mezclan con la tabla final.

## Reproducción

Desde prototypes/a1, usar Node 24.24 para los diagnósticos. Para medir la base, copiar los scripts perf-* al árbol de f23d54368665 sin cambiar sus fuentes de juego. Construir los sitios con los comandos de deploy-pages.yml de cada revisión. Mantener la semilla, el orden y el mismo navegador. El diagnóstico de Chromium requiere Playwright disponible en NODE_PATH y CHROME_BIN si el ejecutable no está en /usr/bin/chromium. Los bancos de prueba no agregan dependencias al juego.

```bash
node --cpu-prof diagnostics/season.mjs 13 2
for i in 0 1 2 3; do node diagnostics/perf-xv.mjs "$i" 4 >"/tmp/partidos-$i.jsonl" & done
wait
node --expose-gc diagnostics/perf-career.mjs 20
node diagnostics/perf-browser.cjs /tmp/sitio/playable
CREATE_ONLY=1 node diagnostics/perf-browser.cjs /tmp/sitio/playable
SAMPLE_FRAMES=1 node diagnostics/perf-migration.cjs chromium /tmp/base/playable /tmp/sitio/playable
SAMPLE_FRAMES=1 node diagnostics/perf-migration.cjs webkit /tmp/base/playable /tmp/sitio/playable
node diagnostics/perf-replays.cjs chromium
node diagnostics/perf-replays.cjs webkit
node diagnostics/perf-compare.mjs
```

`perf-compare.mjs` valida las muestras almacenadas y calcula las medianas. Para evaluar una repetición independiente, pasar el directorio de los nuevos JSONL como argumento. Concatenar las cuatro salidas de XV por versión. Conservar los nombres de archivo de `docs/perf`.

La suite de proyecto usa Node 22.16.0, npm 10.9.2, npm ci y npm run check. Ejecutar además los browser-check.mjs de playable, persistence, integration y career. La prueba de compatibilidad carga el primer guardado del sitio anterior con el mismo origen y motor de navegador, recorre los cuatro perfiles, los 299 jugadores rivales, el informe, el giro y los eventos pagehide/pageshow, vuelve a M19 y entrena. Los eventos de ciclo de vida inyectados no equivalen a que iOS elimine un proceso por presión de memoria.

## Edición de planteles y repetición de tries · PR #41

Los tiempos históricos de #40 siguen correspondiendo a su edición del catálogo. La nueva edición modifica los jugadores iniciales y su fuerza. Para comparar resultados deportivos de #40 conservar la misma edición, familia de motor, planteles, tácticas y semilla. Los tiempos del reloj virtual de las pruebas de repetición no sirven para comparar FPS.

Con Playwright disponible como en el diagnóstico del paquete, ejecutar `node diagnostics/live-broadcast.cjs` desde `prototypes/a1`. El caso de control de San Cirano comprueba que el partido dirigido transcurre sin retroceso libre, conserva el marcador y el reloj durante cada repetición, permite omitir una y retoma el vivo en las demás. Con Node 22.16.0 y Chromium 143 se observaron 10 repeticiones, una omitida, 9 regresos automáticos y el mismo 56–12 al abrir el archivo confirmado. El diagnóstico habitual de rendimiento termina su muestreo antes de cerrar una eventual repetición para saltar al final.
