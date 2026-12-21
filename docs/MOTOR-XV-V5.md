# Continuidad del motor de Primera

Se parte de la V4 publicada en 53f025cf2e2f. Los encuentros dirigidos nuevos guardan `rugby-spatial-v5`. Mantener el mismo modelo en el comando, los datos fijados y el informe. La simulación resumida sigue separada. La primera prueba de continuity.test.mjs reproduce el hash completo de una V4 anterior.

## Qué cambió

- El primer pase dejaba a varios jugadores con la misma orden de carrera. La nueva lectura combina el tiempo de vuelo, la velocidad relativa, la distancia al canal y la profundidad que necesita la próxima opción. Los dos hombros del pod acompañan al receptor. El organizador puede quedarse detrás o jugar directamente desde el nueve. El centro ofrece la línea interior y el pasador puede cruzar por detrás. Las etiquetas de conexión se graban al pasar. Para contar una conexión completada se exige recepción del destinatario en el evento siguiente.
- La primera línea reparte corredores por canales ordenados y ajusta el intervalo con los vecinos. La cobertura profunda interviene si la primera marca fue batida o ya no puede llegar. Se descarta iniciar una evasión contra alguien que ya quedó atrás. La respuesta en el contacto depende del cruce, el apoyo, el equilibrio y la velocidad relativa.
- La pesca tenía dos instantes fijos de resolución. Ahora se registran llegada, dirección de entrada, estabilidad y tiempo de levantamiento frente a la limpieza. Una pelota lenta retrasa la ola siguiente. Se sancionan retención, pérdida de pies y manos tardías en el ruck. Hay elección de forwards libres en los últimos metros. El capitán compara palos, touch, scrum y tap, incluyendo el resultado previo de lines y mauls. La orden explícita del entrenador se conserva.
- Antes se elegía el rincón con una tirada desde un tramo de campo. Se comprueban alcance diagonal, cobertura del pique, presión y precisión. La recepción antes del touch puede anular la oportunidad. Se conserva el cálculo reglamentario del lateral tras el pique.
- El perfil físico compartido modifica carrera y modelo corporal. La agilidad, el cansancio y la inercia intervienen en la frenada. Se reduce la oscilación junto al objetivo. El visor interpola el cambio de mano, el brazo libre, la preparación para pasar y el retorno a dos manos. Usa las reacciones del registro espacial. Ninguna decisión deportiva depende de Canvas.

## Repetición y medición

Desde prototypes/a1, Node 22.16.0 con las dependencias del proyecto.

```sh
node --experimental-strip-types diagnostics/phase-audit.mjs 4 5
node --experimental-strip-types diagnostics/phase-audit.mjs 5 5
node --experimental-strip-types diagnostics/depth.mjs
node --experimental-strip-types --test continuity.test.mjs
npm run check
node playable/browser-check.mjs
```

Veinte partidos por versión. Universo tactical-samples, fixtures 0, 2, 4, 6 y 8 con semillas decimales 704–708, cada combinación repetida con los cuatro planes locales. Al cambiar la versión cambia la secuencia aleatoria. Es una comparación de muestras emparejadas por entrada, sin ajustar marcadores.

| Total en 20 partidos | V4 | V5 |
|---|---:|---:|
| Tackles | 6421 | 6282 |
| Quiebres registrados | 174 | 142 |
| Intentos de habilidad / evasiones registradas | 2043 / 674 | 1809 / 642 |
| Pases entre forwards | 218 | 1337 |
| Descargas en contacto | 343 | 305 |
| Pescas ganadas / contrarrucks | 212 / 26 | 263 / 13 |
| Penales | 243 | 187 |
| Palos / touch / tap / scrum | 108 / 117 / 18 / 0 | 28 / 154 / 2 / 3 |
| Intentos deliberados de 50:22 / laterales ganados por 50:22 | 71 / 25 | 14 / 9 |
| Tries / conversiones intentadas | 158 / 158 | 171 / 171 |

En V5 se completaron 595 pases por detrás de una opción de forwards, 944 cortos exteriores, 108 interiores del pod, 186 entre grupos de forwards y 314 a un corredor en ángulo. Solo se completó un redoble. No usar la etiqueta histórica PULLBACK como equivalente de BEHIND. Hubo 111 retenciones, 32 infracciones por perder pie y 44 por manos tardías. El registro de evasión también incluye contactos superados sin skill. No dividir evasiones por habilidades para calcular una tasa de éxito.

El diagnóstico de profundidad compara cuatro partidos por versión, planes Territorio y Abierto. En cada recepción de un pase del 9 se cuentan compañeros habilitados más allá del receptor en el mismo sentido lateral, excluyendo los del ruck, caídos y a menos de dos metros laterales de la recepción. Los adelantados más de medio metro respecto de la pelota bajaron de 414/5747 (7,2 %) a 88/4923 (1,8 %). Los receptores que avanzaban más de 1,2 m/s al recibir fueron 906/916 y 765/772. Son observaciones repetidas de jugadores, no jugadores únicos. Ninguna versión hizo salir literalmente a todos los exteriores a más de 3,5 m/s en esa muestra.

## Comparación deportiva y fuentes

- [World Rugby, opciones del pod y análisis de Irlanda y Fiji](https://www.world.rugby/news/483679/attacking-structure-how-pods-gain-the-hard-yards). Se adoptan las opciones de los dos hombros, el organizador y la salida desde el 9 o el 10. Los umbrales de lectura e inercia son de diseño.
- [Tackle](https://passport.world.rugby/laws-of-the-game/laws-by-number/14-tackle/), [ruck](https://passport.world.rugby/laws-of-the-game/laws-by-number/15-ruck/), [touch](https://passport.world.rugby/laws-of-the-game/laws-by-number/18-touch-quick-throw-and-lineout/) y [penal](https://passport.world.rugby/laws-of-the-game/laws-by-number/20-penalty-and-free-kick/). La estabilidad del pescador se aproxima por trayectoria y atributos. La simulación no arbitra cada articulación ni contempla todas las infracciones.
- [Argentina 29–23 Nueva Zelanda, Buenos Aires, 23/8/2025](https://super.rugby/therugbychampionship/match-centre/match-packs/round-2-post-match-argentina-v-new-zealand-buenos-aires/) registró 277 tackles, siete quiebres, 13 descargas y 23 penales entre ambos. [Irlanda 27–42 Francia, 8/3/2025](https://www.sixnationsrugby.com/en/m6n/fixtures/202500/ireland-v-france-08032025-1415/report) registró 301 tackles. La muestra V5 promedió 314,1 tackles, 7,1 quiebres, 15,25 descargas y 9,35 penales. Dos partidos internacionales no son un patrón de URBA. Las definiciones de quiebre y contacto tampoco son idénticas.

## Revisión visual a velocidad normal

Se reprodujeron en Chromium seis ventanas de nueve segundos a 1× con el reloj real y el Canvas del juego. Se inspeccionaron muestras sucesivas de los recorridos, sin ver los 160 minutos completos en tiempo real. La Plata 8–38 Atlético del Rosario en escritorio, plan Territorio, y Hindú 8–26 CUBA en pantalla angosta emulada, plan Abierto. Se revisaron la opción por detrás, el corredor interior y dos evasiones. Los cuadros por segundo de estas ventanas rondaron 60 en esta máquina, sin medir Safari ni un teléfono físico.

| Hindú–CUBA, pase por detrás | Goose step y tackle |
|---|---|
| ![Circulación desde el pod](xv/v5-1BEHIND.webp) | ![Evasión detenida](xv/v5-1GOOSE_STEP.webp) |

Recortes de cuatro segundos a ocho imágenes por segundo, sin acelerar. Tomados de las muestras alrededor de los ticks 590 y 666 del primer tiempo. En el primero se aprecia la entrada del receptor profundo. En el segundo, la elevación de rodilla termina en contacto. La alineación de algunos forwards todavía se superpone después del tackle y el gesto puede quedar oculto.

## Para continuar

Revisar el escaso uso del redoble y los casos donde un centro cruza cuando ya está demasiado adelantado, la tasa alta de acierto de los pocos 50:22 elegidos, la preferencia por touch y los pocos penales fuera del ruck. En la muestra hay goleadas. Contrastar tiempos y amplitud con más rugby de clubes antes de inferir equilibrio. El pick asignado a un forward no garantiza que complete un acarreo. No confundir la medición del reloj de ataque con tiempo oficial de pelota viva. El scrum y el maul conservan simplificaciones de V4.
