# Gritos y festejos de try

## Cómo probarlos

En Primera del Top 14 elegí Táctica → Dirigir en vivo → Gritos. Se puede dar una indicación durante el juego o en el entretiempo. En una repetición las órdenes quedan bloqueadas. Los planes A, B y C y los cambios de jugadores conservan sus controles.

Un grito modifica decisiones desde la próxima fase compatible y vence a los cinco minutos del reloj del motor o al terminar el tiempo. El que se da en el descanso rige desde la salida del segundo tiempo. Una nueva indicación sustituye a la anterior. Cancelar recupera el plan que estaba debajo. Cada envío usa una de las 24 órdenes de banco disponibles. La simulación valida el tramo ya visto antes de aceptar el cambio.

| Grito | Qué prioriza |
|---|---|
| ¡Al ciego! | Lado corto con apoyo cercano si hay espacio. El motor conserva la evaluación de metros disponibles y defensores. |
| ¡Abran la cancha! | Lado ancho, amplitud, backs y pases largos. |
| ¡Por el eje! | Forwards, juego cerrado y doble limpieza. |
| ¡Pelota rápida! | Ritmo alto, salida inmediata del ruck y menos patadas. |
| ¡Aseguren! | Ritmo bajo, limpieza y menos descargas. |
| ¡Al touch! | Más patadas para buscar territorio. |
| ¡Arriba al 10! | Subida rápida en punta y presión al apertura. |
| ¡Cubran atrás! | Contención y tres jugadores al fondo. |

El campo opcional sideline en PLAY permite dar órdenes sin haber guardado un libro de jugadas. En ese caso se arma una base temporal desde la salida con el estilo elegido. Las órdenes nuevas usan una sexta posición en changes, con período y tick de inicio. Se preservan los formatos anteriores y la práctica del plan.

## Tribunas

Se incorporaron pistas de los ocho videos aportados para el juego. Se retiró el cierre sonoro de la plataforma, se igualó el nivel y se aplicaron fundidos. El repositorio conserva solo el audio convertido. Una rotación aleatoria recorre las ocho pistas y las dos previas antes de repetir. En el móvil se prepara solo la siguiente pista mientras suena la actual. Son grabaciones compartidas, sin atribuirlas a un club particular.

La ovación complementaria de try es un efecto generado con Sound. Se ajusta por concurrencia, sector y volumen de reacciones. En igualdad de condiciones la ganancia de la ovación local es 16 % mayor, salvo en sede neutral. La cámara sigue al equipo que apoyó, incluso en un try penal y a velocidad acelerada. Se respetan cámara general, movimiento reducido y escenas desactivadas. El corte se hace antes de la repetición automática, separado de la ronda bajo los palos.

## Validación

Desde prototypes/a1 ejecutar npm run check y node playable/browser-check.mjs. Con Playwright y CHROME_BIN, ejecutar CHECK_MATCH=1 CHECK_STAND=1 node diagnostics/league.cjs. URBA_URL permite repetir el diagnóstico en Pages. La prueba móvil abre Gritos, aplica una orden, comprueba audio y cámara del try, cambia la orden al descanso y confirma el acta. Si el primer tiempo termina sin tries se puede omitir CHECK_STAND para verificar solo las órdenes.

## Reacciones de tribuna

Con **Sonido de tribunas** activo, **Voces** regula el murmullo y **Reacciones** regula los festejos. Se conservan el volumen general, el de cada sector y los de la banda. El ambiente sigue debajo de las canciones y durante la preparación de la patada. La banda baja unos instantes para que se entienda la reacción. Al pausar se apaga la mezcla. Durante la repetición instantánea sigue el ambiente del vivo.

| Jugada | Respuesta |
|---|---|
| Tackle dominante | Grito breve de la defensa, sin corte de cámara. |
| Quiebre de línea | Gritos de aliento y tensión. La cámara sigue la carrera. |
| 50:22 confirmado | Ovación intensa, aplausos y saltos por filas. |
| Try, conversión o penal que da vuelta el partido | El sector que pasa de perder a ganar salta en bloque. Suben la ovación y los papelitos. |
| Conversión o penal a los palos sin remontada | Aplausos con los brazos arriba. El intento fallido queda sin festejo. |
| Try o try penal | Hay cuatro ovaciones. Con diferencia amplia se alienta con los brazos y baja el volumen. En un partido parejo también hay saltos, palmas o festejos por filas. En el try con anotador hay nuevos gestos de brazos abiertos, escudo, manos al cielo y puños. |

El visor compara el margen del equipo que anota justo antes y después de sumar. Si el try deja el marcador 19–20 y la conversión lo cambia a 21–20, los saltos en bloque llegan con la patada. Un empate no cuenta como remontada. Para los festejos con brazos se toma como diferencia amplia más de 14 puntos después del try o más de 7 en los últimos diez minutos.

Los planos de tribuna requieren espectadores en el sector, escenas activas y cámara distinta de General. Movimiento reducido los deshabilita. Los hinchas sobre la valla aparecen en el plano cercano desde 28 asistentes del sector. El tirante usa los colores del club. Las grabaciones de referencia solo se usaron para estudiar los gestos.

Los seis primeros MP3 de ambiente y reacción se generaron con Sound, con ajuste de niveles, fundidos, cruce de extremos para el barullo y una capa de palmas en 50:22 y conversión. Son efectos compartidos y quedan fuera de la rotación de diez canciones. No se modifican el resultado deportivo, la IA ni el formato de guardado.

Desde `prototypes/a1` ejecutar `node --test crowd-reactions.test.mjs living.test.mjs cover-xv.test.mjs development.test.mjs server-host.test.mjs`. Probar además el diagnóstico móvil de la sección anterior. En un teléfono comparar el volumen de Voces y Reacciones con y sin la banda.

## Transmisión continua

El murmullo permanece debajo de los cantos. Durante siete segundos la grabación saliente pierde volumen y entra la siguiente. Ambas bajan en el centro del cruce para dar lugar al ambiente. Cada pista conserva su control de instrumentos. Una pausa guarda la posición de ambas.

Los diez efectos adicionales de tribuna se generaron con Sound y se nivelaron para el juego. Hay tres variantes por situación y cuatro para tries y remontadas. Se alternan entre los dos sectores. En un tackle alto, el reclamo sale del sector que sufrió la infracción. En un tackle dominante reacciona la defensa. En Partido completo se habilitan ambos. En Automática y Destacados solo se habilitan en tramos destacados. La velocidad elegida por el usuario es independiente de ese filtro.

Los planos del árbitro y la tribuna acompañan la acción hasta que se reanuda la jugada. Durante la repetición automática avanza el reloj en vivo y se vuelve a la cancha antes de la carrera del pateador. Volver a mostrar una jugada no repite el grito.

Desde `prototypes/a1` ejecutar `node --test broadcast.test.mjs crowd-reactions.test.mjs` y el diagnóstico móvil de la sección Validación. En el festejo verificar las dos capas y el intervalo de cruce en el registro. En el teléfono escuchar la transición con Voces y Reacciones al mismo nivel.
