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
