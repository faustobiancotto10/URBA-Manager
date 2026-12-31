# Vida del club · Carrera Top 14

En Inicio, Agenda abre el último artículo y muestra si hay decisiones pendientes. El indicador verde en el menú distingue Vestuario y Noticias. En Plantel se puede ordenar por motivación y abrir la pestaña Vestuario de cada ficha. Entrenamiento → Progreso y salud muestra prácticas, minutos y motivos. Staff → Juveniles permite revisar la dupla que quedó a cargo. Las decisiones no detienen el calendario.

## Reglas de la partida

- El primer comando aceptado fija `cycle.life.from`. Antes de eso la lectura calcula una vista inicial. La verificación reproduce las revisiones previas con el modelo anterior. No se reemplaza el guardado ni se recalculan noticias de encuentros anteriores a la migración. La primera racha comienza al activar el sistema.
- El cierre de cada fecha acerca la motivación un 15% al objetivo de unión (45%), liderazgo efectivo (35%) y forma colectiva suavizada (20%). Ajustes por arraigo, compromisos y charlas. Límite semanal de seis puntos. El modificador en competición se acota entre −0,28 y +0,16 sobre atributos de ejecución de escala 1–20. No cambia la media ni la energía del jugador.
- La cinta se puede asignar en la ficha o al confirmar el XV. El subcapitán cubre ausencias. Una intervención individual tiene tiempo de espera. Charla y adaptación duran dos fechas, el seguimiento tres. Descanso exime de las prácticas restantes de la fecha. Integrar refuerza el arraigo.
- Las divisiones formativas tienen unión e indicadores individuales. El staff queda registrado por fecha para conservar los marcadores aunque cambie la dupla. En juveniles se usa la dupla como referente colectivo, sin imponer una capitanía de Primera. La motivación acompaña a los ascendidos. Los clubes rivales usan una representación abreviada del staff y la gestión, con decisiones por recursos, estilo y necesidad.
- Se ofrece una división al inicio con cobertura disponible y otras al surgir vacantes. Mantener la cobertura deja a los responsables actuales o al entrenador como suplente. Quienes continúan ganan experiencia y arraigo. Cada integrante de las duplas se evalúa por separado. La renovación informada es una base que depende del vínculo, satisfacción, disponibilidad y acompañamiento.
- Los conflictos de horario fijos y restricciones explícitas ya existían. Adaptar permite salvar un choque habitual. Lesiones y restricciones explícitas siguen vigentes. Top 14 tiene riesgo voluntario cero. Primera A e inferiores solo tienen parámetros y pruebas. El cálculo de minutos alimenta las prácticas, el aprendizaje y las jugadas una sola vez.
- En las primeras seis fechas se admite como máximo una propuesta por club. El interés es privado. La propuesta se resuelve por semilla, vínculo y preferencias. Si se ofrece protagonismo y se queda, el compromiso se revisa a las tres fechas. Se publican continuidades confirmadas del club y salidas efectivas. No se inventan clubes, ligas, contratos ni pagos. Una salida efectiva en pretemporada conserva el perfil anterior y libera el lugar para una reserva ficticia del mismo puesto. Los partidos resumidos de rivales no atribuyen estadísticas individuales inexistentes.
- Noticias conserva lectura y procedencia por partida. El archivo muestra 24 artículos por página. La historia corresponde a la simulación. Las lesiones, empleos, preferencias, decisiones y ofertas son ficción del juego.

## Validación reproducible

Desde prototypes/a1 con Node 22.16 y Chromium, ejecutar `npm run check`, `node playable/browser-check.mjs` y `URBA_TOP14_LONG=1 node career/browser-check.mjs`. El ensayo largo reproduce 26 partidos del club y 156 rivales resumidos, cierra el navegador y verifica la temporada en IndexedDB. El ensayo de dos cambios de año en life.test.mjs aísla el calendario con encuentros no disputados y verifica 14 planteles válidos. Otros casos verifican marcadores, lectura, semanas, renovación, asistencia y decisiones repetidas.

En el ensayo de permanencia de life.test.mjs se sigue al entrenador principal original de 200 duplas por alternativa. No se cuentan los reemplazos. Se aísla la renovación y se omiten la mentoría y las prácticas semanales.

| Procedencia | T1 presentes / nivel | T3 | T5 |
| --- | --- | --- | --- |
| Padres externos | 200 / 16,03 | 39 / 16,05 | 13 / 15,85 |
| Club | 200 / 10,86 | 147 / 12,88 | 103 / 14,85 |

Valores del modelo de juego, sin calibración empírica. El ensayo no predice tasas reales de permanencia ni títulos. Los parámetros de asistencia y movilidad están en club/community.mjs. Cambiar reglas publicadas requiere conservar el algoritmo de las revisiones previas.
