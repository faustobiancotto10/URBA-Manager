# XV15 · Balance de Primera y entrada móvil

Base jugable `28e31ee`. Se conserva la versión de cada partido anterior. Los partidos detallados nuevos y los ensayos usan `rugby-spatial-v15`. La simulación rápida de otros encuentros sigue su propio modelo.

## Qué se comparó

[Resultados de RugbyOrbit](https://www.rugbyorbit.com/es/competiciones/argentina/urba-top-14/), fase regular de 2026, 26 fechas sin las tres eliminatorias. Las simulaciones usan los clubes del catálogo 2027. La composición de la liga cambia entre años. El calendario se recorre en dos condiciones. En la primera se aísla el efecto del plantel y la táctica de catálogo. En la segunda ambos equipos usan planes de entrenador generados por la IA. Cada partido parte de los mismos planteles frescos, sin arrastrar bajas, entrenamiento ni resultados. Se conserva el efecto de la formación elegida por fecha. No es una carrera completa.

| Muestra | Partidos | Total medio | Diferencia absoluta media | Diferencia ≥ 35 |
|---|---:|---:|---:|---:|
| Top 14 2026 | 182 | 59,92 | 15,45 | 16 (8,79 %) |
| XV13 histórico, seis cruces | 100 | 58,34 | 23,72 | 25 (25 %) |
| XV14, catálogo | 182 | 60,10 | 31,27 | 78 (42,86 %) |
| XV15, catálogo | 182 | 56,21 | 17,42 | 15 (8,24 %) |
| XV14, planes IA | 182 | 73,78 | 35,90 | 90 (49,45 %) |
| XV15, planes IA | 182 | 62,65 | 19,59 | 30 (16,48 %) |

Con [planes de entrenador](xv/v15/planes.csv) se redujo la frecuencia de goleadas en dos tercios. Aun así hubo 14 más que en la liga de referencia. Los planes cambian el perfil de los equipos. También cambia la serie de semillas entre las dos condiciones de liga, así que la diferencia entre catálogo y planes no mide por sí sola el efecto táctico. Con planes hubo 1410 palomitas en 1944 tries en XV14 (72,5 %) y 516 en 1637 en XV15 (31,5 %). Los apoyos en carrera pasaron de 59 a 812.

[Registros por partido](xv/v15/liga.csv) y [prueba de SIC y Regatas](xv/v15/sic-regatas.csv). Los 32 ensayos del cruce usan 16 semillas en ambas localías. La diferencia absoluta media pasó de 60,81 a 13,28 puntos. El saldo medio a favor del SIC pasó de +60,81 a −3,91. Con SIC de local el saldo de XV15 fue −8,81 y con Regatas de local fue +1,00. Queda por estudiar la dirección de esa ventaja. Dos victorias reales del SIC por 18 y 8 puntos no permiten fijar la probabilidad de victoria. No se condiciona el resultado por nombre, diferencia deseada ni tope de tantos.

El generador de cada versión incorpora el identificador del modelo, por lo que repetir una semilla entre versiones no implica repetir cada sorteo. Se probaron distintas calibraciones sobre el mismo fixture. La mejora de las goleadas todavía necesita validación con otros planes, semillas y carreras avanzadas. El total medio del catálogo quedó 3,71 puntos por debajo de la referencia.

## Causas y decisiones

- Los IDs consecutivos del mismo club compartían parte de los bits usados para generar decisiones, equilibrio y zancada. Se separaron los rasgos físicos y de habilidad y se acotó la variación sintética. Motor, validador y visor usan la misma versión.
- La estimación común de club se copiaba en seis atributos y volvía a intervenir en habilidades y duelos. En la proyección de adultos sintéticos, su peso residual pasa de 0,28 a 0,085. Se mantienen las notas originales, los incrementos individuales, figuras, juveniles y evolución. Es una calibración del juego.
- La defensa en deriva abría un hueco al desplazar en direcciones opuestas a los hombres a cada lado del portador. En XV15 se desplazan según el movimiento de la amenaza, manteniendo al primer defensor y a la cobertura. Un portador con inercia ante un tackle aislado puede prolongar el avance. Un segundo defensor puede detenerlo.
- Antes bastaba estar a velocidad y todavía delante de la línea de try para elegir una palomita. Ahora se proyecta la separación con el defensor a 350 ms. Se mantienen el apoyo en la esquina, la disputa, la extensión, la pelota suelta y el intento de centrar. En el catálogo XV14 hubo 1110 palomitas sobre 1543 tries y 63 apoyos en carrera. En XV15 hubo 490 sobre 1452 y 666 apoyos en carrera. Se cuentan DIVE y PRESSURE_DIVE. No hay una frecuencia objetivo oficial.
- Scrum y lineout contemplan traslado y preparación, con llamados más cortos al ir perdiendo en el cierre. Una pelota limpia puede salir 200 ms antes. Se mantienen los requisitos de llegada del 9, limpieza y contraruck. El tiempo medio entre suelo y pase bajó de 3,41 a 3,37 s en el catálogo. El reloj vivo observado pasó de 45,79 a 44,40 minutos.
- En Atlético del Rosario contra San Luis, índice 144 de XV14, el validador descartaba un cambio programado antes del retorno de una cobertura temporal de primera línea. Se corrigió la validación de ese orden sin modificar la cinta histórica. La comparación incluye ese encuentro, que antes se interrumpía.
- Con planes en CASI contra Regatas (índice 126 de XV14), un pique a 4,5 mm del touch se redondeaba fuera de la cancha. En XV14 y XV15 se conserva al menos un centímetro interior para el pique indirecto. Se mantiene el punto de salida sobre la línea. El ajuste permite validar el partido sin excluirlo de la comparación.

## Criterio de conteo

El diagnóstico controla el cierre de cada partido. Los promedios son la suma de ambos equipos por encuentro. En la serie de catálogo, los 453,1 pases de XV14 pasaron a 444,0 en XV15, los 391,1 tackles a 378,7 y los 30,9 lineouts a 29,4. Con planes, el número de pases pasó de 439,7 a 447,9 por partido, los tackles de 355,0 a 351,5 y los lineouts de 31,5 a 31,8. El reloj vivo pasó de 42,63 a 42,23 minutos y la media desde el suelo hasta el pase subió de 3,33 a 3,44 s. La salida más rápida en limpio no garantiza que baje la media general. No hay equivalencia verificada con un proveedor de estadísticas de liga. El [consenso de análisis de video de rugby](https://bjsm.bmj.com/content/54/10/566) distingue acciones de participación individual.

| Dato | Definición en el diagnóstico |
|---|---|
| PASS y caught | Lanzamiento de pase abierto y recepción inmediatamente posterior a un pase. Se separan OFFLOAD y SET_PIECE_FEED. |
| TACKLE, tacklers y grounded | Evento de contacto, cantidad de participantes defensivos, y contactos con resultado distinto de HELD. Un doble tackle produce un evento y dos participaciones. Una evasión se registra aparte. |
| LINEOUT y throws | Formación adjudicada y alimentación inmediatamente posterior al lineout. No se suma la recepción como otro lineout. |
| msVivos | Intervalos del mismo período con estado anterior LIVE, limitados al reloj reglamentario. |
| msSueloPase y reciclajesConPase | Suma y cantidad de intervalos desde el inicio del ruck retenido hasta el pase del mismo distribuidor. Se permiten PICKUP y CARRY intermedios. No representa todos los rucks. |

## Móvil

La respuesta inicial de guardados actualiza el menú sin reemplazar el botón bajo el dedo ni cerrar el selector de club. Si el worker queda sin respuesta al entrar, se libera el menú y se informa el problema sin repetir la escritura. El marco sigue los desplazamientos y cambios de tamaño del área visible con zoom normal. La barra de estado usa el fondo del juego en modo instalado. El reloj, el indicador de batería y el área de la cámara siguen bajo control de iOS.

Staff conserva el desplazamiento de cada lista por pestaña, área y filtro. Para localizar la fila activa se usan coordenadas internas de la columna antes de la rotación. Se conserva el encabezado fijo. La reproducción en Chromium a 393 × 852 pasó de 190 a 4 px al seleccionar Búsqueda antes del cambio y de 190 a 190 px después. Se repitió en WebKit. En los dos navegadores se probaron también 852 × 393 y 320 × 667, cambio de pestaña y reapertura. Falta verificar Safari y la app instalada en iPhone físico.

## Reproducir desde prototypes/a1

Node 22.16.0 y npm 10.9.2. El diagnóstico de móvil requiere Playwright con Chromium y WebKit. La salida del diagnóstico de balance es JSON por línea. Los argumentos después de la versión son índice inicial, salto y muestra. La muestra legacy mantiene las entradas originales de la prueba de XV14.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
node playable/browser-check.mjs
node --experimental-strip-types diagnostics/mobile-entry.cjs
URBA_WEBKIT=1 node --experimental-strip-types diagnostics/mobile-entry.cjs
node --experimental-strip-types diagnostics/staff-week.cjs
for version in 14 15; do
  for sample in league pair coached pair-coached; do
    node --experimental-strip-types diagnostics/balance.mjs "$version" 0 1 "$sample" > "/tmp/xv-$version-$sample.jsonl"
  done
done
```
