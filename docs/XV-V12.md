# Primera XV · V12

Base comprobada en Pages 5bba18e04ef0, PR 35. Rama corcho/xv-v12. V11 conserva su identificador de repetición. No mezclar los borradores anteriores a la integración del PR 35.

## Punto de partida
Desde prototypes/a1 usar Node 22.16 y node --experimental-strip-types diagnostics/identity.mjs 3 11. Tres cruces (La Plata–Atlético, Hindú–CUBA, Los Tilos–SIC), cuatro tácticas locales, semillas 704–706. La medida de ruptura formal termina en el siguiente acarreo. No equivale a todas las carreras largas. En 12 partidos V11 hubo 86 rupturas registradas, 923 m posteriores, 2 de 40+ m, 47 topetazos con ruptura, 168 descargas, 79 inicios de ventaja y 185 detenciones por knock-on. El propio pateador recuperó 13 de 19 chips y 7 de 139 reinicios. No se confirma que siempre recupere la salida. Tampoco faltan todos los topetazos ni todas las ventajas. Revisar causas visuales y de decisión.

## Primer corte
Mayor intervalo sin eventos de una mitad, 1.390 s. Con la semilla 704 y territorio, tras penal fallado en 12:06 del primer tiempo se esperaba más de lo permitido por el estacionamiento. V12 ajusta la precisión de llegada de los drops de 22 e ingoal y persigue la ubicación real de la pelota suelta. Prueba identity.test.mjs y comparador anterior con último argumento 12.

## Orden de continuidad
1. Lanzadores configurables, profundidad, persecución, evitar regalar rupturas y medir destinos de pases del 9.
2. Posturas individuales, fatiga, impulso compartido y reacción al topetazo. Revisar evidencia de cámara, sin perder steps.
3. Tee y giro, ambiente, rebote, salidas, disputa, chip. Controlar 22, 50:22 y penales.
4. Pérdidas físicas, forward por gesto, ventaja, apoyos y defensa en ingoal.
5. Repetir muestra, Chromium, suite, PR a corcho/playable-consolidation, verificar CI, despliegue y modelo de partido nuevo.

## Juego lanzado
Primer corte remoto 7b49018. Hash de V11 y escenario sin bloqueo pasan en Node 22.16. Para V12 se agrega la elección de dorsal de lanzador al borrador y al comando de partido. El coste incluye tiempo de llegada, lectura y técnica. Si organiza el 15, el 10 puede barrer por detrás. La defensa cierra por tiempos de encuentro y conserva reemplazo del último hombre. Un pase en carrera tras quiebre requiere salida más limpia y trayectoria despejada. Primera tanda de cuatro partidos V12 sin intervalo mayor a 41,8 s. Repetir tras integrar las físicas.
