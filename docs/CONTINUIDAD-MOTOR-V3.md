# Motor de partido v3 · 20 de diciembre de 2026

Primer respaldo sobre 19cf6e646a77. La rama de trabajo es corcho/motor-xv-v3. Para publicar usar corcho/playable-consolidation con el flujo de Pages vigente. Mantener main sin cambios.

En prototypes/a1, match/collective.mjs asigna roles por fase, salidas de los pods, apoyos, fondo y primer defensor. match/spatial.mjs integra el plan con pases anticipados, disputa, salida territorial y muestras cada 200 ms. Los partidos nuevos de la interfaz usan rugby-spatial-v3. Mantener las ramas v1 y v2 para reconstruir las partidas anteriores. playable/athlete.mjs y pitch.mjs articulan cuerpo, manos, pelota y cámara a partir del registro.

## Para retomar desde este respaldo

1. Verificar el apoyo de try durante la celebración de playable/app.mjs y espaciar la preparación de la conversión en posts(). Evitar que la pelota abandone las manos antes del apoyo.
2. Evaluar contacto y presión. La muestra preliminar mejora la recepción en carrera y el avance entre rucks, pero hay demasiados contactos por encuentro. Revisar la reacción de la defensa durante el vuelo, el 9 y la disponibilidad de apoyos. Medir usando la posición efectiva en cancha y el tick de recepción.
3. Añadir pruebas pareadas con semillas fijas, correr npm run check y CHROME_BIN=/ruta/a/chromium node playable/browser-check.mjs desde prototypes/a1. Confirmar el paquete, las capturas y el identificador urba-build en Pages antes de dar por publicada una versión.
4. Se recorrieron ambos tiempos de Belgrano Athletic contra San Cirano y Los Tilos contra SIC en Chromium local, sin errores de ejecución. Se inspeccionaron cuadros de pase, quiebre y anotación. Quedan pendientes la corrida completa de regresión y la calibración. El video privado solo se usó como referencia de movimiento y cámara.
