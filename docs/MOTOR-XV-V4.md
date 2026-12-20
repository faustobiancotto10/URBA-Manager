# Primera · rugby-spatial-v4

Código 6b058a98813cd689d384ce85f1ce2bad218786d2 sobre 37c044fd7dcd79858404a99145700e4ffb7926c3. Se conserva la [base v3](CONTINUIDAD-MOTOR-V3.md) y la reconstrucción de partidos históricos. Dirigir un partido con selección manual activa v4. El resto de los encuentros sigue con simulación resumida.

## Diagnóstico y decisiones

- En la muestra v3 había 1.176 avances menores a un metro en 1.507 pares de rucks. Reorganizar la misma fila tras cada pase dejaba opciones nominales ocupadas en la limpieza. Ahora la fase recuerda su origen, ganancia, disponibilidad, corredores comprometidos y pases previos. El nueve puede salir del scrum por la base, el line admite descarga o maul y una recuperación aprovecha los apoyos ya presentes. Los planes 1-3-3-1 y 2-4-2 siguen siendo flexibles.
- Una primera variante conservaba tanta velocidad tras el tackle que un contacto dominante todavía regalaba metros. La versión actual busca el cruce de trayectorias entre muestras y comparte el impulso al sujetar. La defensa reserva un barrido del nueve y el fondo, distingue marca exterior y cobertura e intenta cortar la trayectoria. Tras una patada quedan jugadores detrás de la primera persecución.
- El contacto consume tiempo antes de la disputa. La llegada y eficacia de los limpiadores, la segunda disputa y el ritmo modifican la salida. La pérdida de terreno puede hacer preferible el pie. Un despeje directo sin derecho a ganar metros mueve la marca del line al punto de patada. El motor distingue apoyo inmediato, pelota arriba y tackle corto. En la semilla decimal 826, fixture 14, Territorio, la cadena máxima de rucks retenidos bajó de 55 a 24 al resolver el alcance del brazo en vez de exigir que los pies llegasen a la línea.
- El visor lee el registro y sus muestras, incluyendo contacto, maul, scrum y levantadores. Usa otra proporción hasta 560 px de ancho y ofrece vista cercana. El tiempo de colocación del tee se comprime en automática y destacados. La patada y el apoyo conservan su propia velocidad. No se anticipan los puntos. El modo completo conserva el reloj de reproducción.
- La referencia aportada de 16 s permitió observar separación de la sombra y el cuerpo, rodilla y zancada, liberación para el pie entre 6,85 y 7,35 s, vuelo y caída cerca de 14 s. Los modelos y las poses son procedurales. No se incorporó material del video.

## Comprobación reproducible

Desde prototypes/a1 con Node 22.16.0 y npm 10.9.2, ejecutar `npm ci --ignore-scripts --no-audit --no-fund`, `npm run check`, `node playable/browser-check.mjs` y `node playable/server.mjs`. Abrir http://127.0.0.1:4173. Para repetir la comparación ejecutar `node --experimental-strip-types --test collective.test.mjs unit.test.mjs`.

Se usan tactical-samples, fixtures 0, 2 y 4, semillas decimales 704 a 706. Cambia el flujo de azar con la versión. Cada fila suma tres partidos de ambos equipos. Pases locales incluye descargas. Patadas locales excluye las propias 22 y las salidas de centro.

| Plan local | Tackles | Tries / intentos de conversión | Mauls | Recepciones en carrera | Retrocesos >4 m / pares | Pases locales | Patadas locales |
|---|---:|---:|---:|---:|---:|---:|---:|
| Territorio | 972 | 23 / 23 | 8 | 886 / 916 | 2 / 624 | 329 | 50 |
| Abierto | 1034 | 15 / 15 | 10 | 1103 / 1156 | 3 / 727 | 716 | 13 |

La versión final da 334,3 tackles combinados por partido frente a 403,8 en v3. Hubo 472 avances menores a un metro en 1.351 pares. La ganancia media por par fue de 2,31 m. El reloj con posesión asignada promedió 47,6 minutos. Es una aproximación y difiere de la definición oficial de tiempo efectivo. Como control adicional se simularon los fixtures pares 0 a 14 con semillas 819 a 826, de a una por fixture, para los cuatro planes. Completaron 32 partidos, 249 tries e igual número de conversiones intentadas. El máximo observado fue de 33 rucks seguidos. El ensayo adicional se ejecutó localmente.

## Evidencia visual

Se recorrieron los dos tiempos por muestreo acelerado en Chromium y se revisaron fotogramas de acciones y transiciones. Se utilizó el Canvas del juego sin la etiqueta del nombre. No se observó cada segundo a velocidad normal. El costo p95 en 240 dibujos de cancha entera con 30 jugadores, interpolación y lectura de un píxel fue de 6,9 ms y 5,5 ms en la máquina de prueba. No equivale a medir FPS en un iPhone físico.

| Hindú 26–20 CUBA · pantalla emulada de 393 × 852 | La Plata 26–47 Atlético del Rosario · escritorio |
|---|---|
| ![Recepción en carrera](xv/1RECEPTION.webp) | ![Scrum](xv/0SCRUM.webp) |
| ![Apoyo frente a los postes](xv/1TRY.webp) | ![Maul tras el line](xv/0MAUL.webp) |

## Referencias y alcance

Los principios de estructura y evasión se detallan en [las fuentes de v3](SIMULACION-ESPACIAL.md#motor-colectivo-v3). Para esta iteración se consultaron los siguientes materiales.

- [World Rugby, análisis del Mundial 2019](https://resources.world.rugby/worldrugby/document/2022/01/26/9106cf21-9a5f-4b99-b386-3f13eaeb6183/RWC_Analysis_2019-1-.pdf) y [definiciones](https://www.world.rugby/the-game/game-analysis/definitions?lang=en). Variación de tiempos del scrum y alternativas del line según el equipo.
- [Ley 8](https://passport.world.rugby/laws-of-the-game/laws-by-number/8-scoring/), [12](https://passport.world.rugby/laws-of-the-game/laws-by-number/12-kick-off-and-restart-kicks/), [16](https://passport.world.rugby/laws-of-the-game/laws-by-number/16-maul/), [18](https://passport.world.rugby/es/leyes-del-juego/leyes-por-numero/18-touch-tiro-rapido-y-lineout/) y [21](https://passport.world.rugby/laws-of-the-game/laws-by-number/21-in-goal/). Apoyo inmediato, reinicio, maul y marca del touch.
- [Análisis de Argentina y Australia contra Sudáfrica](https://www.rugbypass.com/news/watch-springboks-get-hit-for-a-try-with-the-same-play-as-pumas-copy-wallabies/), [análisis de presión y deriva](https://ww.therugbysite.com/blog/defence/defence) y [defensa de Díaz en la final de URBA](https://www.tycsports.com/rugby/la-increible-salvada-en-el-rugby-argentino-de-la-que-habla-el-mundo-id615764.html). Se consultaron los relatos y análisis, sin extraer imágenes.
- [Cambio de paso](https://passport.world.rugby/coaching/key-factor-analysis/running/side-step/) y [curva](https://passport.world.rugby/coaching/key-factor-analysis/running/swerve/). El repertorio, las ventanas de decisión, la fuerza, el alcance y los tiempos concretos son modelos de diseño.

## Continuación

El contacto sigue alto, y hay secuencias largas y marcadores desparejos. Contrastar tiempos, juego en las 22 y distribución de fases con una muestra de Primera URBA antes de calibrar. Revisar la ubicación del fondo en defensa de ingoal y las superposiciones de forwards. Scrum y maul siguen agrupados y simplificados, sin todas las sanciones ni reinicios. La disputa del line se decide al lanzar. Quedan pendientes el control táctico durante el partido, formación institucional multitemporada y validación en un dispositivo real. Para retomar, revisar primero la rama y la compilación pública exactas. El código PLAY sigue confirmando los dos tiempos juntos.
