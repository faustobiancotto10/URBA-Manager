# Jornada viva · Top 14

## Probar en una partida

1. Entrá a un partido de Primera. Al llegar a 40:00, el tablero **Parciales** muestra los partidos simultáneos y deja a la vista el botón de segundo tiempo. Se puede abrir Cambios sin perder los marcadores.
2. Confirmá el encuentro. Revisá los siete resultados en Calendario, las posiciones en Competencias y la cobertura en Noticias. Si queda otro horario, sigue pendiente.
3. En Plantel tocá el retrato con lápiz. Guardá, recargá y compará con otro jugador. El nombre sigue abriendo la ficha. En Configuración se puede cambiar o cancelar el DT, ajustar la cámara y mezclar los canales de tribuna.
4. Las solicitudes personales llegan a Vestuario. Las decisiones y el regreso quedan en el historial privado.

![Descanso y cambios](jornada/descanso.jpg)

![Edición por jugador](jornada/apariencia.jpg)

## Datos y compatibilidad

- `players/cycle.mjs` conserva la secuencia de sorteos del motor breve. Un flujo independiente por encuentro asigna cada penal o try con su conversión a una mitad. No se ejecutan seis motores de XV. `career/career.mjs` usa el estado previo al partido para previsualizar y confirmar la misma tanda. `PLAY` con `matchday:1` persiste los resúmenes en la misma revisión. Los comandos anteriores conservan su significado. Sin una mitad guardada se muestra un guion. No hay guardado intermedio del partido en vivo.
- `playable/app.mjs` y `desk.mjs` separan el tablero de entretiempo del cierre. `club/life.mjs` redacta una noticia por resultado nuevo. No se adjudican anotadores ficticios en los resúmenes.
- `club/identity.mjs` valida seis índices por ID. `playable/portraits.mjs`, `athlete.mjs` y `pitch.mjs` comparten la apariencia. Restablecer y guardar elimina la personalización. Se acotó el desplazamiento de controles y se fijó la fuente de los campos para evitar texto invisible en Chromium táctil.
- `body-language.mjs` selecciona planos según la duración disponible, la velocidad y el marcador. A 1× el banco dura unos 1,9 s y la ronda unos 3,2 s en modo director. A 2× se omite el banco, a 4× y 8× se omiten ambos primeros planos. La lógica de la conversión sigue en el motor.
- `playable/ambience.mjs` sustituye el bucle de ruido blanco de tres segundos por sílabas sintéticas y aplausos originales. Dos ambientes a velocidades distintas, efectos con espera de 3,4 s y compresor compartido. Fuentes detenidas tras la rampa de salida. Las muestras se preparan en lotes y se reutilizan.
- `life.journeyFrom` conserva la fecha de activación para verificar partidas antiguas. En `club/community.mjs` el sorteo por club y temporada tiene probabilidad 0,18 para un pedido personal y 0,42 para liderazgo. Solo adultos disponibles. Sin eventos nuevos de estudio o trabajo en Top 14. Se conservan propuestas del interior/exterior, decisiones de permanencia y vacantes juveniles.

## Comprobaciones

Node 22.16.0, TypeScript, suite del prototipo, `life.test.mjs`, `playable/browser-check.mjs` y diagnósticos `fixture-live.cjs`, `living.cjs` y `graphics.cjs` (pair-coached 16b). Se observaron 80 solicitudes personales en 400 sorteos de temporada para San Cirano. No son 400 temporadas completas de partidos.

Pruebas en Chromium de escritorio con emulación táctil. Quedan pendientes la escucha en dispositivos físicos, la medición comparativa de consumo y la prueba con el teclado nativo de iOS. Las versiones anteriores de las partidas no reconstruyen parciales que nunca se guardaron.
