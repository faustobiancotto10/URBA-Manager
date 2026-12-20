# Simulación espacial de Primera

El perfil `rugby-spatial-v1` se usa en los nuevos partidos dirigidos. Simula los dos tiempos con posiciones, velocidades y funciones para los dos XV. El motor avanza en intervalos de 200 ms. Evalúa apoyos, espacios, presión, habilidades y consignas antes de decidir. Los replays guardados con perfiles anteriores conservan su resultado y se presentan con las trayectorias aproximadas de aquel registro.

- El ataque usa dos tríos de forwards y dos forwards abiertos, apoyos interiores y exteriores, y un enlace en profundidad. El portador puede atacar el espacio, fijar y jugar corto, pasar por detrás del trío o descargar en contacto. Los backs se pueden sumar al ruck y los forwards pueden intervenir en fases abiertas. La defensa desplaza su línea y mantiene cobertura de fondo.
- La pelota tiene tiempo de viaje. En juego abierto, un pase va hacia atrás o lateral y su alcance está limitado por la habilidad del pasador. Posiciones, velocidad, disponibilidad y distancia definen la recepción, la intercepción y el error. La recuperación posterior al tackle distingue una pesca antes de formarse el ruck y el desplazamiento posterior de los apoyos.
- Una patada conserva la línea del pie al momento del impacto, la lista de jugadores inicialmente adelantados y el tiempo y las condiciones de su retiro o habilitación. El offside cerca de la caída impone el retiro de diez metros. El 50:22 exige patada desde campo propio, una procedencia habilitada, pique y salida en las 22 rivales. Se aplican geometría y trayectoria a conversiones, penales y drops. Las anotaciones se disparan al resolverse los intentos.
- El guardado conserva eventos del motor, con sus causas, actores, reloj, posesión y localización. El informe vuelve a generar los estados de la cancha a partir de los insumos confirmados y exige que coincidan los hashes del partido y del registro. El navegador interpola sólo entre muestras consecutivas. Un selector independiente analiza las posesiones y elige oportunidades de try, quiebres, recuperaciones decisivas, 50:22 y patadas a los palos. Cada try mantiene su intento de conversión dentro del mismo clip.
- Los clips se reproducen en orden con el tiempo del partido y marcador de ese instante. Los saltos del visor van al entretiempo y al final. Las estadísticas se publican al terminar la reproducción. Se puede cambiar la velocidad para toda la secuencia.

## Verificación y límites

Las pruebas de `spatial-match.test.mjs` cruzan partidos de la demo clásica y del Top 14, distintas tácticas, lados y consignas de penal. Comprueban distancias y dirección de los pases, habilitación en recepciones de patadas, continuidad y aceleración de los 30 jugadores, recorrido de la pelota dentro de los clips, conversiones unidas a los tries, alternancia de roles y oportunidades sin puntos. Incluyen corrupción deliberada de un pase, un intento a los palos y una recepción en offside. `playable/browser-check.mjs` prueba la repetición, los saltos, la pausa y la compatibilidad con el flujo de carrera.

La calibración deportiva sigue abierta. La muestra demostró variedad de desenlaces y registró una frecuencia alta de tackles. Los scrums y lineouts se resuelven de manera abreviada. El offside está modelado para la persecución de patadas y el retiro con un conjunto conservador de habilitaciones. El simulador tampoco modela tarjetas ni todos los casos de ventaja, rebotes en los postes y juego en el in-goal. Los rivales de la fecha se resuelven por el método resumido existente.

## Fuentes de rugby

- Estructura 1-3-3-1, pase interior, exterior y detrás del trío. [World Rugby, Attacking structure](https://www.world.rugby/news/483679/attacking-structure-how-pods-gain-the-hard-yards).
- Lecturas defensivas y desplazamiento de la línea. [World Rugby Passport, Running in defence](https://passport.world.rugby/coaching/key-factor-analysis/running/running-in-defence/).
- Posición de offside, retiro y habilitación. [World Rugby Passport, Ley 10](https://passport.world.rugby/laws-of-the-game/laws-by-number/10-offside-and-onside-in-open-play/).
- Touch, 50:22 y punto de impacto respecto de la mitad. [World Rugby Passport, Ley 18](https://passport.world.rugby/laws-of-the-game/laws-by-number/18-touch-quick-throw-and-lineout/) y [Aclaración 3-2026](https://passport.world.rugby/laws-of-the-game/law-clarifications/2026/clarification-3-2026/).
- Conversiones, drops y goles de penal. [World Rugby Passport, Ley 8](https://passport.world.rugby/es/leyes-del-juego/leyes-por-numero/8-puntos/).
