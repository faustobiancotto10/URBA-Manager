# Evolución XV · V10

Base a8bb4a9. Desde prototypes/a1, Node 22.16, ejecutar `node --experimental-strip-types diagnostics/phase-audit.mjs 9 2` y repetir con 10. Clubes del Top 14, cuatro planes y dos semillas. No sumar patrones y enlaces como si fueran jugadas distintas.

## Diagnóstico inicial

En ocho partidos V9 se terminaron 38 tries con 38 conversiones intentadas. 591 pases POD y 189 recepciones BEHIND no demuestran por sí solos que los apoyos lleguen juntos. Ningún doble step registrado, 131 sidesteps, 24 goose steps, 54 quiebres y cuatro 50/22. De 154 penales hubo 117 al touch, 33 a los palos, tres jugados y un scrum. Falta separar las decisiones dentro de alcance de las salidas desde campo propio.

- spatial.mjs usa el destino en el tee con frenada automática, coloca el balón de un fallo muerto en 22 y habilita juego de manos. El rebote corto empieza en los postes incluso si el vuelo ya terminó antes.
- match-motion.mjs recalcula el signo en cada evento. pitch.mjs orienta al árbitro mirando la pelota.
- Revisar plan de fase, carriles de pods, salida y trayectorias de evasión, señalización y verificación de eventos. Conservar los hashes de versiones anteriores.
- Las tres referencias disponibles muestran rugby real. En la segunda se distingue el paso suspendido con rodilla alta, pierna adelantada, balón al costado y apoyo previo al arranque. En la tercera se ve el descenso del torso y el brazo libre. No están las dos grabaciones de defectos del simulador. No subir videos privados.

## Penal y reanudación

V10 separa la lectura del capitán (match/penalty.mjs) de la resolución física (place-kick). Plan manual de scrum, patada al campo y repetir lineout si la falta es del lineout, con touch como alternativa. La estimación de puntos, la ventana de persecución y el riesgo de interferencia son decisiones de diseño. Una primera tanda produjo 63 patadas al campo en ocho partidos. Se exigió un perseguidor habilitado con velocidad y margen de llegada. Ver diagnostics/penalty-check.mjs para verificar las elecciones manuales.

Fuentes [ley 20](https://passport.world.rugby/es/leyes-del-juego/leyes-por-numero/20-penales-y-free-kicks/), [ley 18](https://passport.world.rugby/laws-of-the-game/laws-by-number/18-touch-quick-throw-and-lineout/), [ley 12](https://passport.world.rugby/laws-of-the-game/laws-by-number/12-kick-off-and-restart-kicks/) y [seña de penal](https://passport.world.rugby/laws-of-the-game/match-official-signals/primary-referee-signals/penalty/). Se aplica XV general. No se confirmó una circular específica de URBA que cambie estas opciones. Los tiros cortos y los rebotes continúan en juego. Se modela que el defensor anula el fallo que pasa al ingoal o la pelota sale muerta, sin decisión explícita de contraatacar desde el ingoal.

## Continuidad ofensiva

En V9 se asignaban canales antes de saber quién limpiaba y se reemplazaba la punta pero no los dos apoyos. Ahora se reconstruye el primer trío una sola vez al identificar los limpiadores. Se conserva orden lateral, el segundo plano mantiene reserva y la dirección anterior pesa mientras haya anchura. Los cambios de tarea entre espera y lanzamiento conservan el objetivo durante tres ticks si queda profundidad.

Ejecutar `node --experimental-strip-types diagnostics/xv10.mjs 9 2` y repetir con 10. Entre las recepciones de forwards desde el 9, medir otros forwards disponibles a menos de 5,5 m, hasta 1,5 m por delante y con separación lateral de al menos 70 cm. En V9 hubo 134 con ambos hombros de 744, y 225 aisladas. En una primera iteración hubo 1190 de 1380 y 20 aisladas, pero creció mucho el volumen de juego corto. Se agregó lectura de la concentración de defensores sobre la punta para abrir la segunda línea. Repetir en el candidato final.
