# Rendimiento móvil y estabilidad de URBA Manager

Base jugable y publicada al iniciar la auditoría `f23d54368665`, integración de [#39](https://github.com/faustobiancotto10/URBA-Manager/pull/39). Cambios en [#40](https://github.com/faustobiancotto10/URBA-Manager/pull/40). Las medidas se tomaron en Linux virtualizado, CPU compartida Intel Xeon Platinum 8573C. Los tiempos en esta máquina fluctúan. Los datos no representan un teléfono físico.

## Resultados de gestión y partido

Medianas de tres recorridos independientes por versión, en orden A B B A A B, Chromium 143.0.7499.0 sin pantalla, Playwright 1.62.1, 874 × 402 CSS, escala 2, entrada táctil. San Cirano, Top 14, semilla 00112233445566778899aabbccddeeff, mismo primer XV y táctica, servidor local, contexto nuevo y escudos externos bloqueados para aislar la red. Se midieron los paquetes de Pages construidos con esbuild 0.25.12, la base y el candidato 63aee6a anterior al ajuste de giro en pausa. El control de giro se prueba por separado. Datos [antes](docs/perf/chromium-before.jsonl) y [después](docs/perf/chromium-after.jsonl). [La exploración inicial](docs/perf/browser-before.json) queda fuera de las medianas.

| Indicador | Antes | Después | Variación |
|---|---:|---:|---:|
| Menú montado, ms | 264 | 146 | −44,7 % |
| Evento load, ms | 380 | 218 | −42,6 % |
| Crear carrera, ms | 404 | 236 | −41,6 % |
| Manejar clic de navegación, ms | 11,55 | 7,10 | −38,5 % |
| Navegar hasta dos callbacks de animación, ms | 35 | 33,5 | −4,3 % |
| Abrir Captación, ms | 156 | 33 | −78,8 % |
| Primer entrenamiento, ms | 408 | 204 | −50,0 % |
| Descanso, ms | 344 | 209 | −39,2 % |
| Selección, ms | 137 | 122 | −10,9 % |
| Jugar y abrir el visor, ms | 12.489 | 6.988 | −44,0 % |
| Seis rivales, ms | 2.511 | 437 | −82,6 % |
| Cerrar fecha, ms | 2.845 | 534 | −81,2 % |
| Fecha completa, ms | 19.684 | 8.485 | −56,9 % |
| Reabrir tras recarga, ms | 5.710 | 5.793 | +1,5 % |
| Tareas largas de la ventana | 34 | 10 | −70,6 % |
| Suma de duración de esas tareas, ms | 21.118 | 841 | −96,0 % |
| Tarea más larga, ms | 5.880 | 199 | −96,6 % |
| Cadencia de callbacks por segundo | 57,6 | 59,2 | +2,8 % |
| Intervalo p95, ms | 16,8 | 16,8 | 0 % |
| Heap JS principal durante partido, MB | 91,74 | 14,04 | −84,7 % |
| Heap JS principal al cerrar fecha, MB | 91,05 | 4,35 | −95,2 % |
| Guardado de una fecha en JSON, bytes | 3.449.104 | 3.449.104 | 0 % |
| JS sin compresión, bytes | 827.893 | 480.543 | −42,0 % |

El tiempo al menú usa la primera aparición de #universe. Es una aproximación a la interactividad. Cada visita mide el manejador síncrono y dos requestAnimationFrame tras liberarse aria-busy. Hay tres vueltas por doce secciones. La fecha suma las acciones de entrenamiento, descanso, selección, jugar, ir al final, rivales y cierre en cada recorrido, sin los cinco segundos de observación. Los seis recorridos acabaron 41 a 5 con una jornada en el guardado. Las tareas de PerformanceObserver son las de la ventana hasta cerrar la fecha. El heap se tomó por CDP después de solicitar GC. **Excluye el Worker, los buffers transferidos, la GPU e IndexedDB.** La caída del heap de la ventana no permite calcular el ahorro total de RAM.

El visor se observa durante cinco segundos tras arrancar. Los tres valores finales fueron 59,2, 59,4 y 50,4 callbacks/s. El último tuvo p95 de 33,4 ms. No se certifican 60 FPS estables, latencia táctil física ni tiempos de GPU. La apertura en frío sigue costando segundos, con un máximo de 12.210 ms en el candidato. La tarea más larga sigue por encima de 50 ms.

## Perfil y cambios

- En Node 24.24.0, `node --cpu-prof diagnostics/season.mjs 13 2` produjo 8.063 muestras, con 798 en el callback de spatial.mjs:2654, 558 en withSpacing, 550 en GC y 266 en nearest. El motor evalúa la pertenencia a los equipos después de las decisiones y antes de mover a nadie. Busca el mínimo en una pasada cuando solo hace falta un jugador. Conserva desempate por puesto, reloj, 30 jugadores, orden de acumulación, físicas, reglas, táctica y frecuencia de decisión. Los consumos de minutos y carga se comparten por identidad entre mitades y sustituciones. La cinta conserva los datos de cada tick sin arrays intermedios por atleta. No se justificó una grilla espacial para 30 jugadores.
- En el perfil de una temporada rápida hubo 10.750 muestras, 3.543 en visit, 1.665 en structuredClone y 1.207 en stringJSON. El calendario construido y congelado por el catálogo admite memoización. Los objetos externos siguen validándose. Los años cerrados se reincorporan tras cada comando y se consultan en el cambio de temporada. Las proyecciones clonan el plantel que modifican. Rivales agrupa una vez por equipo y usa el cálculo resumido existente. No se generan cámaras para esos encuentros.
- El controlador de carrera trabaja en un Worker de módulo. La entrada del Worker y la interfaz comparten el mismo sufijo de revisión en Pages. La alternativa local se activa si no arranca. Un error con una escritura en curso deja el comando pendiente para su reintento idempotente. La ventana recibe las vistas y la cinta mediante buffers Float64 transferibles con marcas de ausencia de ruck. Se conservan los valores numéricos y los dorsales, sin redondeos. El resultado se calcula antes de animar. El coste del transporte está incluido en Jugar.
- Se conserva el formato career-v1 y el almacenamiento nativo. El adaptador compara todo el registro leído con la base privada inmutable, incluidos recibos rechazados a igual revisión. Vuelve a verificar el checksum ante diferencias. Solo después de completar la transacción se reutiliza el resultado de la transición local. Se reconstruyen exposición y tabla a partir del log sellado. Una apertura en frío verifica el diario. La caché de verificación se limita a una carrera. Las cintas usan el límite de 12 existente, se consulta la cantidad antes de recorrerlas y se borran por clave al eliminar un slot.
- Se libera la referencia al canvas anterior, se desconectan observadores y se evita reconstruir la interfaz completa al entrar en espera. Captación crea grupos de 40 filas al desplazarse con botón alternativo, manteniendo filtros sobre la lista completa. Se conservan las vistas de gestión, formación, historial y M19 A. Se suspende la animación al ocultarse y se evita sumar ese intervalo al reloj.
- Configuración ofrece Automático, Ahorro de batería, Equilibrado y Alta calidad. Automático reduce la densidad en escalones de 0,5 tras dos ventanas consecutivas de 120 cuadros con más de 30 por encima de 24 ms. Evita oscilar dentro del partido. Los límites fijos son 1, 1,5 y 2 respectivamente y se mantiene el tope original de 2,35 millones de píxeles. Ahorro apunta a 30 cuadros/s. No se midieron batería, temperatura, autonomía ni potencia de GPU.
- La primera iteración minificó la IIFE, conserva JS y CSS por SHA, la fuente local de 21.440 bytes, portada WebP de 131.640 y CSS de 60.844. Sin dependencias nuevas en el juego. Con caché desactivada el Worker pidió el mismo JS una segunda vez. En esas condiciones se contabilizan 1.174.970 bytes de recursos locales frente a 1.041.817, sin contar HTML, cabeceras ni compresión de transporte. No confundir tamaño de archivo con tráfico de red. Evaluar caché real en cada navegador antes de dividir el paquete.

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

## Ajuste de la distribución

Se midió la descarga con un servidor local y max-age=600. Al iniciar el Worker desde la misma IIFE, Chromium recuperó la segunda solicitud desde caché y WebKit volvió a transferir los 480.621 bytes. Se separaron las entradas de interfaz y carrera en módulos ES con la misma revisión. Los módulos compartidos se identifican por hash de contenido. Se aislaron las constantes de versión para que el catálogo del menú no importe la simulación entera. El paquete final ocupa 480.534 bytes JS en disco, incluidos los módulos de respaldo. Se mantiene la carga local sin compilar. La tabla de la primera iteración describe los tiempos anteriores a esta separación.

## Reproducción

Desde prototypes/a1, usar Node 24.24 para los diagnósticos. Para medir la base, copiar los tres scripts perf-* al árbol de f23d54368665 sin cambiar sus fuentes de juego. Construir los sitios con los comandos de deploy-pages.yml de cada revisión. Mantener la semilla, el orden y el mismo navegador. El diagnóstico de Chromium requiere Playwright disponible en NODE_PATH y CHROME_BIN si el ejecutable no está en /usr/bin/chromium. Los bancos de prueba no agregan dependencias al juego.

```bash
node --cpu-prof diagnostics/season.mjs 13 2
for i in 0 1 2 3; do node diagnostics/perf-xv.mjs "$i" 4 >"/tmp/partidos-$i.jsonl" & done
wait
node --expose-gc diagnostics/perf-career.mjs 20
node diagnostics/perf-browser.cjs /tmp/sitio/playable
node diagnostics/perf-migration.cjs chromium /tmp/base/playable /tmp/sitio/playable
node diagnostics/perf-migration.cjs webkit /tmp/base/playable /tmp/sitio/playable
```

La suite de proyecto usa Node 22.16.0, npm 10.9.2, npm ci y npm run check. Ejecutar además los browser-check.mjs de playable, persistence, integration y career. La prueba de compatibilidad carga el primer guardado del sitio anterior con el mismo origen y motor de navegador, recorre los cuatro perfiles, los 299 jugadores rivales, el informe, el giro y los eventos pagehide/pageshow, vuelve a M19 y entrena. Los eventos de ciclo de vida inyectados no equivalen a que iOS elimine un proceso por presión de memoria.
