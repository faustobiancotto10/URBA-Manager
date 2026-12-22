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

## Cuerpo y contacto
c48f5f5 incorpora lanzadores y cobertura. Las muestras V12 guardan aceleración, velocidad, agilidad, fatiga y reacción en bits altos de la fila de cada jugador. No crece la cantidad de columnas. En V11 la cadencia quedaba anulada al usar pies plantados, la fatiga se estimaba por reloj y puesto y la reacción de un defensor en caída se frenaba inmediatamente. Se modifica el apoyo, el contragiro de cadera y hombros, el recorrido de brazos y la altura del pie según perfil. En un topetazo ya ganado se evita descontar dos veces el impulso del atacante. Se conserva el impulso del defensor durante cuatro ticks. Tee independiente de la pelota, sin giro residual. Pendiente de validación visual.

## Aire y territorio
f72bb2f añade el perfil y la animación. Para V12 se comparten condiciones sintéticas deterministas, viento en ejes de cancha, rotación, pique y recepción. En la primera tanda hubo 9 saltos en 12 partidos porque la decisión miraba el punto final en el césped y un tick podía abarcar más de tres metros verticales. Se incorpora la ventana descendente y el objetivo de las manos a la carrera. Los perseguidores toman la carga de las salidas, el 10 organiza por detrás. El chip requiere apoyar después de patear. Una pelota sin dueño puede continuar y picar. El receptor y los defensores usan la misma función de alcance.

El viento en un pase largo provocó SPATIAL_RECEPTION. Se conserva por separado la salida de manos y el punto de recepción, recalculado por el validador. Pendientes los bordes de pelota suelta, salidas fallidas y sanciones aéreas. No usar estos coeficientes como datos de URBA. Referencias World Rugby Passport, leyes [7](https://passport.world.rugby/laws-of-the-game/laws-by-number/7-advantage/), [9](https://passport.world.rugby/laws-of-the-game/laws-by-number/9-foul-play/), [12](https://passport.world.rugby/laws-of-the-game/laws-by-number/12-kick-off-and-restart-kicks/), [18](https://passport.world.rugby/laws-of-the-game/laws-by-number/18-touch-quick-throw-and-lineout/), [21](https://passport.world.rugby/laws-of-the-game/laws-by-number/21-in-goal/). No se verificó una reglamentación particular de URBA 2027.

## Continuidad y apoyo
8c56b2a incorpora aire y clima. Se separan destino previsto, liberación con error, deriva por impulso y viento, llegada y fallo de recepción. El árbitro interpreta dirección de manos y admite ventaja tras una intercepción. Al primer contacto con el piso se juzga el derrame de una recepción en juego abierto. La disputa por una pelota hacia atrás sigue viva. Persisten ramas antiguas en lineout e intercepción fallida. En el ingoal se usa el plano de goal como límite longitudinal y se busca mejorar el ángulo lateral según tiempos de llegada. Falta profundidad longitudinal real. El desvío de manos guarda jugador, altura y tick de contacto.

La recarga de una temporada falló al mutar el código del motor en caliente entre la creación y la reapertura. Se debe probar en un árbol inmutable. Nunca exponer a Pages distintos algoritmos bajo el mismo phaseModel. El CI del corte f72bb2f sí pasó, verificar el candidato final de nuevo.
