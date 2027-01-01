# Trayectorias, Vestuario y tribunas

## Qué probar en una carrera del Top 14

- En **Plantel** ordená por **POT**. Hasta los 23 años la ficha muestra el margen entre el nivel actual y la proyección. En **Juveniles → Plantel** el potencial estima el nivel de Primera. Las edades son de la simulación.
- Al subir de M19 se conserva la estimación. El nivel de entrada se adapta al plantel superior. En Primera hay dos evaluaciones, al cerrar las fechas 13 y 26. Se ponderan minutos, prácticas, motivación, resultado colectivo y participación por minuto respecto a forwards o backs. Se actualizan los atributos deportivos. La proyección al cierre puede bajar por falta de continuidad, mantenerse o subir uno o dos puntos.
- A los 31–33 se puede perder un punto anual. Desde los 34 se puede perder otro a mitad de año. Los minutos con buena forma protegen el nivel y un cierre excepcional permite ganar un punto. Los resúmenes rápidos sin exposición individual usan una estimación basada en la campaña. Ninguna cifra representa una evaluación real del jugador.
- Como referencia de diseño se consultó la [explicación de potencial dinámico en FC 26](https://www.thickaccent.com/2025/10/21/fc-26-potential-explained-and-the-wonderkids-who-benefit-most/). Los coeficientes y cortes de edad son propios del juego.
- En **Vestuario** se muestran tendencia, unión, liderazgo y resultados con la influencia personal en la ficha. Se acumulan fracciones con un máximo de cuatro puntos por semana. Las decisiones de asistencia se agrupan y requieren dos semanas consecutivas sin asistir a ninguna práctica disponible. Lesiones, descansos y cupos no cuentan como faltas. Se conservan el trabajo y los registros históricos. Estudiar no es una prioridad ni bloquea la agenda del Top 14.
- En **Configuración** activá **Sonido de tribunas**. Se conservan las preferencias anteriores. Cada club tiene un balance simulado de voces, percusión y metales. La mezcla considera concurrencia y jugadas. El plano de tribuna alterna con el banco tras tries en cámara Jugada a 1× cuando hay tiempo de preparación y al menos 75 hinchas en el sector. Se omite en ahorro, movimiento reducido y repeticiones. Banderas, paraguas, redoblantes, bombos y llamadas se generan con Canvas y Web Audio. No se incluyen grabaciones de referencia.

## Verificación

Desde `prototypes/a1` con Node 22.16 y Chrome en `CHROME_BIN`. Ejecutar `npm run check` y `node playable/browser-check.mjs`. Con Playwright disponible, ejecutar `node --experimental-strip-types diagnostics/development.cjs` para probar un teléfono horizontal, y `node --experimental-strip-types diagnostics/graphics.cjs /tmp/tribunas pair-coached 16c` para ver los planos. El primer diagnóstico acepta `URBA_URL`.

Se vieron las pantallas a 852 × 393 y los planos de banco, tribuna y ronda. Se verificó la pausa y la reanudación en Web Audio de Chromium, sin medir altavoces físicos. La validación de compatibilidad usó una partida sintética anterior con un partido completo. Queda la prueba de Safari físico.
