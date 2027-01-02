# XV14 · El campo y el ingoal

Rama de partida `corcho/playable-consolidation` en `54dab77`. El cambio se limita al motor detallado, su selección, arbitraje, reproducción y pruebas. En Configuración se muestra XV14. La carrera y los controles de gestión siguen usando el formato anterior.

## Diagnóstico y alcance

La versión anterior recortaba los pasos del atleta al rectángulo 0–100 por 0–70. Cancelaba componentes de velocidad en las líneas. También recortaba la pelota suelta y detenía el integrador en la banda. El vuelo de una patada directa terminaba en la intersección calculada con el lateral. Llegar a la coordenada exacta de la línea de try activaba la definición anterior. El asistente de separación ajustaba principalmente la calle lateral. Un lance de lineout usaba la recepción como destino y una pose genérica sin fase de preparación compartida con el vuelo. Un maul se decidía principalmente por potencia y tiempo.

XV14 separa coordenadas físicas, posición legal y coordenadas de los registros históricos. El movimiento propone la trayectoria hacia la decisión del jugador. El paso de 200 ms usa posición previa, corrección local e interacciones con pelota. El siguiente paso resuelve los contactos anteriores a una liberación. El integrador de pelota subdivide su paso. El registro conserva decisiones, posición y tiempos para el visor, que interpola las muestras. La marca de campo histórica se proyecta sobre el rectángulo convencional. `payload.world` conserva la posición real cuando lo supera y el validador comprueba la concordancia. La cinta lleva poses adicionales en un objeto disperso por segmento para que los índices de camiseta sigan intactos.

| Bloques del pedido | Implementado y comprobación | Límites |
|---|---|---|
| I · 2 a 5 | Ambos ingoales de 10 m. Límites técnicos en −30/130 y −24/94. Movimiento residual de la pelota, portador y contactos. La persecución continúa al pasar los palos. | Algunos destinos de organización siguen dentro del campo a propósito. Los reinicios usan la transición de reposición existente. |
| II · 6 a 12 | Se registra quién introduce, origen, acción, último jugador, posesión y motivo de muerte. Recoger permite correr, despejar o anular según tiempo, espacio y riesgo. Se distinguen scrum a cinco, salida de ingoal, salida de 22 y opción de scrum en origen. Se reutiliza preparación, drop, control de distancia, disputa y faltas del reinicio. | La IA decide las opciones sin diálogo. La inmediatez y la duda son criterios del simulador. Casos raros, incluidas salidas directas y apoyos dudosos, se prueban también por reglas aisladas. |
| III · 13 a 17 | Se distingue vuelo sobre el plano, toque exterior y contacto del portador. Hay devolución al campo, cruce durante el tackle y determinación de equipo, ganancia, penal, 50:22 y saque rápido. | El pie es una aproximación a la base corporal. La devolución aérea tiene una ventana de alcance. No hay malla para cada extremidad ni detección general de objetos del público. |
| IV · 18 a 23 | Pases, patadas y lanzamientos mantienen su clasificación y trayectorias de origen. En la física libre se integran tres giros, velocidad, impacto excéntrico, fricción, rodadura y reposo. Los perseguidores anticipan la caída y proyectan el desplazamiento con lectura y fatiga. | Los vuelos dirigidos aún usan arcos analíticos. El modelo oval aproxima el impulso y limita la energía. No es un sólido rígido 6DOF. |
| V y VIII · 24 a 28 y 40 a 43 | Grilla reutilizada de 4 m, distancia barrida, impulsos limitados y radio reducido en agrupaciones y suelo. Arranque en función de perfil, inercia, conducción, carga y velocidad previa. La zancada usa desplazamiento y frenado. | El solucionador es planar, con excepciones para cuerpos vinculados y jugadores estacionados. Quedan coincidencias breves y oclusiones de sprites. |
| VI · 29 a 33 | El hooker va al exterior, toma la pelota, levanta los brazos, la libera y sigue el gesto. El arco, error lateral, altura, salto, levantadores y descenso usan el mismo reloj. Se conservan robo, pelota sucia, maul, salida por el 9 y pizarra. | La disputa conserva la selección probabilística de un receptor preferente antes del vuelo. La ejecución puede fallar. No se resuelve cada mano por colisión. |
| VII · 34 a 39 | El maul registra altas, bajas, disponibilidad, estabilidad, avance, detenciones y líneas de offside. La geometría de entrada o tracción puede producir infracción. Una ventaja muestra equipo y motivo y admite volver al origen o seguir al liberarse la pelota. | Los umbrales son de simulación. Falta calibrar con video de URBA y ampliar muestras de infracciones poco frecuentes. |
| IX y X · 44 a 52 | Hay diez selecciones contextuales entre 0,2 y 0,6 s. Se distinguen inicio, contacto válido y movimiento posterior. La presión, velocidad y equilibrio pueden impedir el apoyo. El jugador puede mejorar el ángulo antes de definir. | Las variantes comparten poses articuladas y curvas, con diferente extensión, trayectoria y tiempo. El catálogo tiene prueba de selección completa. La evidencia visual ilustra una muestra. |
| XI · 53 a 57 | XV13 queda reproducible bajo su identificador. XV14 usa los mismos servicios de táctica, cambios, salud y reglas de carrera. La cámara admite márgenes y el visor recibe los datos físicos también en los clips. | Hay interpolación en límites y subpasos de pelota. El resto de los duelos se resuelve a la frecuencia del motor, sin cronología continua de cada punto del cuerpo. |
| XII y XIII · 58 a 69 | Ver abajo y en los controles del PR. | Chromium de escritorio con dimensiones móviles. Sin evidencia de hardware iOS ni de cumplimiento exhaustivo de todas las combinaciones. |

## Referencias

Leyes de World Rugby consultadas el 24 de diciembre de 2026 para rugby XV superior. [Ventaja](https://passport.world.rugby/laws-of-the-game/laws-by-number/7-advantage/), [puntuación](https://passport.world.rugby/laws-of-the-game/laws-by-number/8-scoring/), [reinicios](https://passport.world.rugby/laws-of-the-game/laws-by-number/12-kick-off-and-restart-kicks/), [maul](https://passport.world.rugby/laws-of-the-game/laws-by-number/16-maul/), [touch y lineout](https://passport.world.rugby/laws-of-the-game/laws-by-number/18-touch-quick-throw-and-lineout/), [scrum](https://passport.world.rugby/laws-of-the-game/laws-by-number/19-scrum/) e [ingoal](https://passport.world.rugby/laws-of-the-game/laws-by-number/21-in-goal/). Se conserva la política de disciplina del proyecto. Revisar eventuales adaptaciones locales para el campeonato de 2027 cuando se confirmen.

## Pruebas reproducibles

Desde `prototypes/a1`, con Node 22.16.0. El diagnóstico de imagen necesita Chromium y Playwright disponibles en el entorno. Son herramientas de verificación, sin dependencia nueva para jugar.

```sh
npm run check
node playable/browser-check.mjs
node --experimental-strip-types diagnostics/live-space.mjs 13 16
node --experimental-strip-types diagnostics/live-space.mjs 14 24
node --experimental-strip-types diagnostics/space-film.cjs /tmp/xv14.html
```

`world.test.mjs` recorre arbitraje de ambos lados, anulación frente a despeje, cruce e impulso, pérdida de energía y dirección del pique, cruce de cuerpos y agrupaciones, maul legal y faltas, diez definiciones y una cinta de partido completa. `diagnostics/space-film.cjs` toma capturas del renderizador de juego, con árbitro y muestras reales del partido La Plata vs. Atlético del Rosario, semilla 704. Compara la elevación del hooker en el paso 2701 con el lanzamiento entre 2702 y 2706. En el primer tiempo el wing vuela en el paso 408, la pelota toca el suelo en el 409 y el cuerpo continúa. El muestreo cada quinto paso de pases y carreras, excluyendo cuerpos en suelo, ausentes, portadores y agrupaciones identificadas por flags, detectó 6 pares a menos de 30 cm entre 227.463 comparaciones. Es un indicador de proximidad en esa escena de partido y no una garantía de ausencia de cruces.

## Comparación de simulación completa

Mismo proceso de prueba por versión, una ejecución secuencial por lote, sin otra batería local al medir los primeros 16 de cada uno. Cuatro estilos y cuatro cruces, semillas 704 a 707, proyección idéntica del plantel, dos primeras simulaciones de cada lote con cinta. El modelo participa en el identificador de la secuencia aleatoria. La comparación es de cargas equivalentes, sin pretender igualdad de resultados deportivos. El código inicial de XV13 se midió antes de modificarlo y se repitió por la ruta conservada con Node 22.16 para comparar bajo la misma versión de Node.

| Métrica | XV13 | XV14 |
|---|---:|---:|
| Tiempo mediano por partido | 2053,5 ms | 2367 ms |
| CPU mediana de proceso | 2572,5 ms | 2888,5 ms |
| Puntos totales | 893 | 900 |
| Tries comunes | 121 | 117 |
| Pases | 7487 | 7420 |
| Tackles | 6470 | 6369 |
| Mauls | 129 | 140 |
| Lineouts | 421 | 452 |
| Patadas a touch cobradas | 427 | 411 |
| Portador en touch | 64 | 51 |
| Salidas de ingoal | 17 | 49 |

El tiempo mediano aumentó 15,3 % y la CPU 12,3 %. El coste neto incluye resolución de vecinos, estados físicos y los cambios de secuencias deportivas. No hay desglose causal ni medición de batería. El siguiente perfil debe separar física, generación de cinta y validación. No bajar la frecuencia de decisiones ni quitar jugadores para reducir estos valores.

En desarrollo se corrigieron una salida trabada por objetivos coincidentes del 10 y el 15, una pelota de conversión que excedía el margen al cambiar jugadores, el orden de lectura del pase profundo, la rotación residual aplicada al hooker y un módulo faltante en el servidor local de integración.

Los primeros 24 escenarios distintos de XV14 cerraron con MATCH_END, 193 tries, 43 anuladas, 26 sostenidas, 66 salidas por el fondo, 4 por touch en ingoal y 64 salidas de ingoal. Hubo 208 mauls, 188 ventajas de todas las causas, 42 aprovechadas y 146 vueltas al origen. Se observaron seis pases a un destino detrás de la línea. La corrida ampliada se reproduce con `diagnostics/live-space.mjs 14 100`. No contar repeticiones de la misma pareja y estilo como pruebas de semillas diferentes. El diagnóstico ahora pasa la semilla en el nivel superior, donde la recibe simulateMatch.

Compatibilidad comprobada con un archivo limpio de `54dab77`. En XV13, La Plata contra Atlético del Rosario, semilla 704 y juego abierto, las dos implementaciones dieron el mismo registro de eventos byte por byte sobre Node 22.16.0 (37–37). En Node 24.24.0 también coincidieron entre sí (27–37). La diferencia entre runtimes ya existe en la base. No migrar automáticamente resultados entre versiones ni confundir repetibilidad dentro del entorno con equivalencia entre entornos.
