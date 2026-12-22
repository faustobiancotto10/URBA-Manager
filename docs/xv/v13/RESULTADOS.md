# Comparación de partidos de Primera

Motor espacial sin render, con verificación del tanteador y los dos fines de tiempo. Cada bloque de cuatro combina un cruce y semilla con cuatro instrucciones del local. Se repiten seis cruces. La versión también forma parte de la semilla interna. No se trata de una muestra representativa de la URBA.

## Totales comparables en los primeros 12 partidos

| Registro | V12 | V13 inicial | Sólo ajuste de separación | Antes de calibrar | Candidato |
|---|---:|---:|---:|---:|---:|
| points | 516 | 835 | 693 | 744 | 684 |
| TRY | 71 | 112 | 97 | 107 | 94 |
| CONVERSION | 46 | 94 | 68 | 76 | 68 |
| PASS | 6193 | 5402 | 5429 | 5495 | 5700 |
| OFFLOAD | 131 | 177 | 163 | 164 | 131 |
| LINE_BREAK | 122 | 194 | 185 | 184 | 141 |
| long | 2 | 6 | 7 | 6 | 10 |
| TACKLE | 4832 | 4876 | 4867 | 4942 | 5022 |
| BUMP | 49 | 64 | 59 | 65 | 50 |
| INFRINGEMENT | 232 | 237 | 256 | 267 | 257 |
| warning | 7 | 8 | 6 | 10 | 3 |
| YELLOW | 3 | 3 | 3 | 4 | 0 |
| RED | 0 | 0 | 0 | 0 | 0 |
| DROP_ATTEMPT | 0 | 4 | 1 | 1 | 9 |
| MARK | 0 | 3 | 3 | 3 | 3 |
| KICK_TOUCH | 301 | 301 | 342 | 328 | 321 |
| pen_TOUCH | 134 | 143 | 155 | 155 | 160 |

## Diferencias absolutas de marcador por partido

Se repiten exactamente las semillas, equipos, planes y el modelo V13. Las diferencias se miden sin distinguir local y visitante. En cero cuenta partidos en que al menos un equipo no marcó.

| Grupo | n | Media | Mediana | Desvío | Mín | Máx | En cero | Puntos de ambos por partido |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Previo · todos | 100 | 48.84 | 45.5 | 29.75 | 0 | 126 | 27 | 69.04 |
| Previo · fuera del piloto | 88 | 49.65 | 48 | 30.79 | 0 | 126 | 25 | 70.08 |
| Calibrado · todos | 100 | 23.60 | 19 | 19.03 | 0 | 77 | 8 | 55.92 |
| Calibrado · fuera del piloto | 88 | 24.28 | 20 | 19.34 | 0 | 77 | 8 | 55.38 |

## Promedios por cruce · local y visitante

| Local | Rival | n | Previo | Calibrado | Pases | Quiebres |
|---|---|---:|---|---|---|---|
| urba-casi-first | urba-alumni-first | 16 | 58.4 – 7.6 | 36.1 – 12.5 | 278.8 – 219.4 | 7.7 – 3.4 |
| urba-cuba-first | urba-belgrano-athletic-first | 16 | 14.9 – 42.2 | 27.8 – 25.9 | 228.4 – 216.9 | 6.2 – 5.1 |
| urba-hindu-club-first | urba-cuba-first | 16 | 72.6 – 13.6 | 42.2 – 19.3 | 287.0 – 164.4 | 9.3 – 4.3 |
| urba-la-plata-first | urba-atletico-del-rosario-first | 20 | 24.4 – 26.2 | 25.8 – 27.8 | 241.6 – 216.3 | 6.4 – 6.0 |
| urba-los-tilos-first | urba-sic-first | 16 | 4.8 – 57.9 | 15.4 – 34.3 | 250.6 – 280.5 | 5.9 – 6.7 |
| urba-sic-first | urba-regatas-bella-vista-first | 16 | 94.6 – 1.7 | 59.9 – 9.1 | 354.2 – 136.4 | 11.2 – 3.2 |

## Candidato · 100 partidos completos

Desvío poblacional por partido. Posesión y territorio expresan porcentajes del local ponderados por intervalos entre eventos con posesión conocida. El reloj nominal limita esas métricas. Los metros son una aproximación hasta el primer acarreo registrado tras un quiebre. long cuenta esos acarreos de 40 m o más. recycles cuenta retenciones, incluidos reciclajes sin ruck formal. Las infracciones cuentan penales incluida una eventual acción de try penal. Las zonas de infracción corresponden al infractor. Las métricas sin instrumentación se omiten.

| Registro | Total | Media | Mín | Máx | Desvío | Partidos con evento |
|---|---:|---:|---:|---:|---:|---:|
| points | 5592 | 55.92 | 20 | 95 | 15.75 | 100 |
| TRY | 776 | 7.76 | 2 | 14 | 2.43 | 100 |
| CONVERSION_ATTEMPT | 776 | 7.76 | 2 | 14 | 2.43 | 100 |
| CONVERSION | 556 | 5.56 | 1 | 11 | 2.24 | 100 |
| GOAL_ATTEMPT | 252 | 2.52 | 0 | 8 | 1.59 | 88 |
| PENALTY_GOAL | 179 | 1.79 | 0 | 6 | 1.31 | 83 |
| INFRINGEMENT | 2145 | 21.45 | 8 | 39 | 7.20 | 100 |
| warning | 37 | 0.37 | 0 | 3 | 0.67 | 28 |
| HIGH_TACKLE | 331 | 3.31 | 0 | 10 | 1.98 | 96 |
| YELLOW | 29 | 0.29 | 0 | 3 | 0.59 | 24 |
| RED | 0 | 0.00 | 0 | 0 | 0.00 | 0 |
| PENALTY_TRY | 0 | 0.00 | 0 | 0 | 0.00 | 0 |
| MARK | 32 | 0.32 | 0 | 3 | 0.63 | 24 |
| freeKick | 32 | 0.32 | 0 | 3 | 0.63 | 24 |
| DROP_ATTEMPT | 23 | 0.23 | 0 | 2 | 0.51 | 19 |
| DROP_GOAL | 21 | 0.21 | 0 | 2 | 0.50 | 17 |
| KNOCK_ON | 1335 | 13.35 | 4 | 25 | 3.71 | 100 |
| FORWARD_PASS | 75 | 0.75 | 0 | 3 | 0.83 | 53 |
| adv_PLAY | 803 | 8.03 | 1 | 18 | 3.69 | 100 |
| adv_OVER | 130 | 1.30 | 0 | 5 | 1.06 | 77 |
| adv_RETURN | 639 | 6.39 | 1 | 15 | 3.07 | 100 |
| PASS | 47826 | 478.26 | 317 | 672 | 77.88 | 100 |
| OFFLOAD | 1314 | 13.14 | 5 | 24 | 4.18 | 100 |
| kicks | 7162 | 71.62 | 39 | 101 | 13.51 | 100 |
| BOX_KICK | 989 | 9.89 | 3 | 27 | 3.97 | 100 |
| kick_EXIT | 2248 | 22.48 | 10 | 37 | 5.79 | 100 |
| KICK_TOUCH | 2641 | 26.41 | 15 | 39 | 5.34 | 100 |
| fifty | 32 | 0.32 | 0 | 3 | 0.63 | 24 |
| CHARGE_DOWN | 0 | 0.00 | 0 | 0 | 0.00 | 0 |
| impact_POST | 39 | 0.39 | 0 | 3 | 0.65 | 31 |
| impact_BAR | 16 | 0.16 | 0 | 2 | 0.39 | 15 |
| pen_TOUCH | 1264 | 12.64 | 3 | 32 | 5.54 | 100 |
| pen_GOAL | 252 | 2.52 | 0 | 8 | 1.59 | 88 |
| pen_TAP | 396 | 3.96 | 0 | 14 | 2.77 | 95 |
| pen_SCRUM | 33 | 0.33 | 0 | 3 | 0.74 | 20 |
| pen_LINEOUT | 3 | 0.03 | 0 | 1 | 0.17 | 3 |
| pen_FIELD | 197 | 1.97 | 0 | 10 | 1.94 | 73 |
| LINEOUT | 2781 | 27.81 | 14 | 41 | 5.99 | 100 |
| SCRUM | 1472 | 14.72 | 6 | 27 | 3.84 | 100 |
| recycles | 36776 | 367.76 | 260 | 503 | 43.16 | 100 |
| MAUL | 807 | 8.07 | 0 | 28 | 5.36 | 99 |
| LINE_BREAK | 1253 | 12.53 | 6 | 23 | 3.50 | 100 |
| metres | 13316 | 133.16 | 36 | 304 | 60.91 | 100 |
| long | 50 | 0.50 | 0 | 3 | 0.73 | 38 |
| TACKLE | 41508 | 415.08 | 306 | 560 | 43.49 | 100 |
| tackle_DOMINANT | 9504 | 95.04 | 56 | 135 | 15.19 | 100 |
| combined | 10132 | 101.32 | 60 | 167 | 17.98 | 100 |
| formed | 31305 | 313.05 | 228 | 449 | 38.64 | 100 |
| recovery_INTERCEPTION | 74 | 0.74 | 0 | 3 | 0.86 | 52 |
| recovery_JACKAL | 933 | 9.33 | 2 | 18 | 3.41 | 100 |
| recovery_COUNTER_RUCK | 289 | 2.89 | 0 | 7 | 1.72 | 95 |
| EVASION | 3458 | 34.58 | 18 | 51 | 6.53 | 100 |
| BUMP | 438 | 4.38 | 0 | 9 | 2.40 | 99 |
| HANDOFF | 470 | 4.70 | 0 | 11 | 2.30 | 98 |
| contested | 610 | 6.10 | 1 | 12 | 2.77 | 100 |
| JUMP | 1715 | 17.15 | 7 | 30 | 4.65 | 100 |
| TAP_BACK | 267 | 2.67 | 0 | 9 | 1.93 | 90 |
| SPILL | 275 | 2.75 | 0 | 10 | 2.09 | 88 |
| kick_RESTART | 1259 | 12.59 | 6 | 18 | 2.49 | 100 |
| RESTART_self | 0 | 0.00 | 0 | 0 | 0.00 | 0 |
| RESTART_mate | 267 | 2.67 | 0 | 8 | 1.46 | 97 |
| RESTART_rival | 992 | 9.92 | 3 | 16 | 2.39 | 100 |
| kick_CHIP | 166 | 1.66 | 0 | 5 | 1.37 | 77 |
| CHIP_self | 100 | 1.00 | 0 | 4 | 1.02 | 62 |
| CHIP_mate | 7 | 0.07 | 0 | 1 | 0.26 | 7 |
| CHIP_rival | 58 | 0.58 | 0 | 3 | 0.75 | 45 |
| possession | 5484 | 54.84 | 30 | 79 | 10.23 | 100 |
| territory | 5337 | 53.37 | 33 | 77 | 10.03 | 100 |
| SUBSTITUTION | 200 | 2.00 | 2 | 2 | 0.00 | 100 |
| extraSeconds | 16941.8 | 169.42 | 0 | 500.8 | 118.33 | 99 |
| finish_CONTACT | 144 | 1.44 | 0 | 5 | 1.35 | 71 |
| finish_POWER | 1 | 0.01 | 0 | 1 | 0.10 | 1 |
| finish_DIVE | 66 | 0.66 | 0 | 4 | 0.86 | 46 |
| finish_FALL | 54 | 0.54 | 0 | 3 | 0.65 | 46 |
| finish_CORNER | 14 | 0.14 | 0 | 2 | 0.40 | 12 |
| finish_REACH | 249 | 2.49 | 0 | 6 | 1.57 | 92 |
| finish_RUN_IN | 114 | 1.14 | 0 | 5 | 1.17 | 65 |
| finish_PLACE | 134 | 1.34 | 0 | 5 | 1.23 | 72 |

## Instrucciones del local y resultados de ambos equipos

No se atribuye causalidad a estos promedios. El rival también puede patear o marcar.

| Plan | Partidos | Pases | Patadas | Despejes | Tries | Posesión local |
|---|---:|---:|---:|---:|---:|---:|
| balanced | 25 | 460.96 | 72.44 | 22.52 | 7.96 | 56.36 |
| carries | 25 | 501.76 | 59.64 | 18.28 | 7.64 | 58.52 |
| territory | 25 | 393.68 | 88.36 | 28.80 | 7.76 | 51.40 |
| wide | 25 | 556.64 | 66.04 | 20.32 | 7.68 | 53.08 |

## Eventos por sector

| Registro | Total | Media | Mín | Máx | Desvío | Partidos con evento |
|---|---:|---:|---:|---:|---:|---:|
| PASS_exit | 466 | 4.66 | 0 | 12 | 2.50 | 94 |
| PASS_own | 12672 | 126.72 | 24 | 294 | 49.85 | 100 |
| PASS_opp | 26361 | 263.61 | 171 | 437 | 49.70 | 100 |
| PASS_finish | 8327 | 83.27 | 32 | 154 | 23.84 | 100 |
| KICK_exit | 2632 | 26.32 | 14 | 44 | 6.01 | 100 |
| KICK_own | 2745 | 27.45 | 11 | 44 | 6.29 | 100 |
| KICK_opp | 590 | 5.90 | 1 | 14 | 2.75 | 100 |
| KICK_finish | 206 | 2.06 | 0 | 11 | 1.86 | 80 |
| BOX_KICK_exit | 37 | 0.37 | 0 | 3 | 0.63 | 30 |
| BOX_KICK_own | 884 | 8.84 | 3 | 21 | 3.52 | 100 |
| BOX_KICK_opp | 68 | 0.68 | 0 | 4 | 0.92 | 46 |
| BOX_KICK_finish | 0 | 0.00 | 0 | 0 | 0.00 | 0 |
| INFRINGEMENT_exit | 289 | 2.89 | 0 | 13 | 2.33 | 86 |
| INFRINGEMENT_own | 711 | 7.11 | 0 | 16 | 3.09 | 99 |
| INFRINGEMENT_opp | 750 | 7.50 | 1 | 16 | 3.42 | 100 |
| INFRINGEMENT_finish | 395 | 3.95 | 0 | 11 | 2.54 | 96 |
