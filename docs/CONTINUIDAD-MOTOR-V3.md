# Motor de partido v3 · 20 de diciembre de 2026

Respaldo inicial 681eef3ae982 sobre 19cf6e646a77. Rama de trabajo corcho/motor-xv-v3. Para publicar usar corcho/playable-consolidation con el flujo de Pages vigente. Mantener main sin cambios.

En prototypes/a1, match/collective.mjs asigna roles por fase, salidas de los pods, apoyos, fondo y primer defensor. match/spatial.mjs integra el plan con pases anticipados, disputa, salida territorial y muestras cada 200 ms. Mantener las ramas v1 y v2 para reconstruir las partidas anteriores. playable/athlete.mjs y pitch.mjs articulan cuerpo, manos, pelota y cámara a partir del registro. El apoyo de try sigue en movimiento durante el festejo.

## Comparación reproducible

Desde prototypes/a1 correr `node --test collective.test.mjs`. Tres cruces por táctica y versión, universo tactical-samples, fixtures 0, 2 y 4, semillas decimales 704 a 706. Las semillas de entrada son iguales entre versiones y se deriva un flujo de azar por versión. Esto compara tendencias, sin emparejar cada tirada aleatoria. Las dos últimas columnas corresponden al local. El resto suma ambos equipos en tres partidos.

| Motor | Plan local | Puntos | Tackles | Tries | Recepciones con avance / total | Retrocesos mayores a 4 m / fases enlazadas | Pases local | Patadas de juego fuera de las 22 local |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| v2 | Territorio | 222 | 1152 | 36 | 3 / 578 | 285 / 550 | 397 | 20 |
| v2 | Abierto | 268 | 1103 | 41 | 11 / 748 | 357 / 552 | 485 | 0 |
| v3 | Territorio | 118 | 1144 | 13 | 1162 / 1296 | 8 / 655 | 638 | 85 |
| v3 | Abierto | 91 | 1279 | 10 | 1624 / 1802 | 27 / 852 | 1188 | 12 |

Recepción en avance significa superar 1,2 m/s hacia el ingoal rival durante los últimos 200 ms antes de recibir un pase. El avance medio entre rucks retenidos consecutivos sin patada ni cambio de posesión pasó de −4,51 a +0,91 m. Se verificaron límites de desplazamiento, pases legales, intentos de conversión y reproducción con y sin captura. Muestra de regresión, pendiente de calibración con encuentros de URBA.

## Punto de continuación

1. La media de 403,8 tackles combinados exige revisar duración efectiva, ritmo de reciclaje, presión sobre la primera cortina y distribución de fases por posesión. Separar salida de scrum, lineout, recepción de patada y recuperación. Analizar por qué se multiplican los pases con Juego abierto antes de tocar las probabilidades.
2. Revisar entradas al contacto y pendientes de touch. La estructura es flexible durante la fase, pero la distribución se elige por amplitud y espacio. Scrum y lineout son simplificados y falta maul. No hay decisiones del entrenador en vivo. PLAY confirma los dos tiempos juntos.
3. Para reproducir el control completo usar `npm run check` y `CHROME_BIN=/ruta/a/chromium node playable/browser-check.mjs`. Verificar guardado, ambas mitades, cámara, destacados y marcador. Confirmar el identificador urba-build de Pages frente al SHA de Actions.
