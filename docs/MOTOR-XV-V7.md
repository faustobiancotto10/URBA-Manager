# Evolución XV · rama corcho/xv-v7

Base publicada: `8873c5bb3a69` (PR #30 en `corcho/playable-consolidation`, deploy Pages run `50723191615`, modelo público `rugby-spatial-v6`). Se preservan los hashes históricos V3, V4, V5 y V6 (`571f39f9054122e6cb5936f30a745eda06262aeac07795fdfdbf7e2699647afe`).

## Cambios incorporados en `rugby-spatial-v7`

1. **Ventaja (Ley 7)**:
   - Al cometer un knock-on recogido por el rival, el infractor queda desequilibrado (`checked`) durante 6 ticks y ya no puede tacklear en el tick siguiente (0,2 s), causa raíz del 0/10 en ventajas de scrum de V6.
   - En ventaja de penal se permite continuidad tras el primer tackle y reciclaje de ruck (hasta 2–3 fases según avance neto), en vez de cortar la ventaja en el primer contacto.
   - Manejo de segunda infracción defensiva durante ventaja (no se descarta una segunda falta), resolución de ventaja tras patada táctica en touch o disputa aérea, y cierre limpio de ventaja activa al llegar al fin de período.
2. **Arbitraje y disciplina**:
   - Calibración de `tackleRisk` en V7: distingue penal simple (`danger = 0`), amarilla (`danger = 1`) y roja directa (`danger = 2`) según velocidad de cierre, cruce lateral, control y atenuante, corrigiendo la sobre-sanción de V6 (como el caso de 6 amarillas en `carries 1`).
   - Se incorporan `SIDE_ENTRY` (entrada lateral al ruck), `NOT_ROLLING` (tackleador que obstruye salida), `SCRUM_PENALTY` (penal por dominio de primera línea en scrum) y `FORWARD_PASS`, con validación independiente en `match/spatial-validation.mjs`.
   - Se mantiene roja permanente y amarilla de 10 minutos (sin reemplazo por roja al no existir confirmación oficial URBA 2027).
   - Se agregan dos jueces de touch (asistentes en bandas `y = -1.2` y `y = 71.2`) en `playable/match-motion.mjs` y `playable/pitch.mjs` con levantamiento de bandera ante touch, try y patadas acertadas.
3. **Contacto, fijas y rebotes vivos**:
   - Los jugadores ligados en ruck (`plan.bound`) quedan excluidos como opción de pase.
   - Separación física en `driveTackle` (asistente en hombro opuesto), salida lateral del tackleador (`roll away`) en `contact`, entrada por la puerta de limpiadores y separación cuerpo a cuerpo entre rivales en `withSpacing`.
   - Suplencia en inferioridad mejorada en `bySlot` (9, 4, 8, 2, 10).
   - En `resolvePosts` (V7), un penal o drop fallado que rebota en el campo (`SHORT`, `POST`, `BAR`) mantiene la pelota viva en `LOOSE` en vez de reiniciar automáticamente.
4. **Táctica de penales**:
   - Rebalanceo de `penaltyRead` en V7 para que los penales a tiro en partidos cerrados elijan palos de manera realista en lugar de volcar el 80 % al touch.
5. **Visor y locomoción**:
   - Cámara elevada en `playable/pitch.mjs` únicamente cuando al menos 6 forwards están ligados en `scrum`, `lineout` o `lift`, interpolando inclinación (`tilt`), centro y escala incluyendo lanzador, receptor y 9, sin alterar la vista de cancha completa.
   - Anillo sutil en la posición real de la pelota al pie del ruck sin desplazar sus coordenadas.
   - Brazos ligados por puesto en `playable/athlete.mjs` (`SCRUM` primera/segunda/tercera línea, `LIFT`, `MAUL`), mezcla progresiva de contacto ponderada por inercia, recepciones alta/baja/lateral, anticipación de descarga y mejoras en `plantFeet` y `solveLeg` para frenado, giros cerrados y retroceso diagonal.

## Comparación deportiva V6 vs V7 (12 partidos, `law-audit.mjs 6 3` vs `7 3`)

Resultados crudos en [V6](xv/v6-control.txt) y [V7](xv/v7-control.txt).

| Indicador acumulado | V6 | V7 |
|---|---:|---:|
| Puntos y tries | 707 / 101 | 650 / 88 |
| Conversiones acertadas | 71 de 101 | 63 de 88 |
| Tackles y evasiones | 3345 / 363 | 3324 / 326 |
| Quiebres | 84 | 69 |
| Rucks formados y salidas retenidas | 2710 / 2868 | 2632 / 2812 |
| Pases y descargas | 4341 / 145 | 4274 / 183 |
| Patadas territoriales y cajones | 184 / 39 | 254 / 60 |
| 50:22 | 1 | 2 |
| Intercepciones y pescas | 13 / 132 | 30 / 164 |
| Penales | 187 | 154 |
| Elecciones de penal (Touch / Palos / Tap / Scrum) | 150 / 22 / 13 / 2 | 106 / 43 / 5 / 0 |
| Amarillas y rojas | 23 / 1 | 5 / 0 |
| Ventaja de scrum (cumplidas / intentos) | 0 de 10 | 7 de 17 |
| Ventaja de penal (cumplidas / intentos) | 3 de 49 | 5 de 33 (+3 tries en ventaja) |
| Minutos medios con posesión asignada | 40,98 | 42,58 |
| Reciclaje medio en segundos | 4,61 | 5,06 |

## Límites abiertos

- Validación física pendiente en Safari iPhone y Chrome Android (gestos, rotación y áreas seguras reales).
- Pendientes reglamentarios: free kicks, try penal, tiempo cumplido con pelota viva (continuar fase hasta pelota muerta), obstrucción y permiso diferido de reingreso por amarilla al detenerse el juego.
- Patadas abiertas: separar grubber, sombrerito y patada cruzada en la simulación.
- Verificación oficial del reglamento URBA 2027 antes de habilitar reemplazo por roja.
