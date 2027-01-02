# Primera V9 · ritmo de juego y contacto

[PR 33](https://github.com/faustobiancotto10/URBA-Manager/pull/33) desde `corcho/xv-v9` a `corcho/playable-consolidation`. Base V8 publicada `25b3cd1`. Respaldo de locomoción `73d7018`, contacto y tiempo `96fce91`, juego colectivo `4b3faa0`. Mantener main sin cambios. En Pages comprobar urba-build contra el SHA del merge y data-model del canvas en partido nuevo. Un informe previo conserva el modelo original.

## Evidencia de juego

Grabaciones del propio motor en Chromium 143 con cámara cercana a 16 fotogramas por segundo, candidato `4b3faa0`. Velocidad normal. El último ajuste posterior recupera la velocidad local del jugador al saltar fotogramas y unifica el redondeo del plan manual de palos. Todos los tiempos se cuentan desde el inicio del período.

| Secuencia | Período y segundo del evento | Escenario |
|---|---|---|
| [Salida desde la base del scrum](xv/v9-BASE.webp) | 1 · 214,4 | 1 wide |
| [Recogida y distribución](xv/v9-RETAINED.webp) | 1 · 11,6 | 1 wide |
| [Recuperación por contraruck](xv/v9-COUNTER_RUCK.webp) | 1 · 458,6 | 1 wide |
| [Amague de pase](xv/v9-DUMMY_PASS.webp) | 2 · 269 | 1 wide |
| [Cambio de paso](xv/v9-SIDE_STEP.webp) | 1 · 343 | 1 wide |
| [Goose step](xv/v9-GOOSE_STEP.webp) | 1 · 423,2 | 1 wide |
| [Sombrerito y persecución](xv/v9-CHIP.webp) | 1 · 243,8 | 1 balanced |

## Comparación reproducible

En prototypes/a1, Node 22.16 con `node --experimental-strip-types diagnostics/tempo.mjs 8 2` y repetir con `9 2`. Mismas dos semillas, cuatro tácticas del local y AUTO para ambos equipos. Resultados de simulación de la muestra, sin pretensión de ser estadísticas oficiales ni metas de calibración.

| Medida | V8 | V9 |
|---|---:|---:|
| Mediana desde piso hasta pase del distribuidor | 6 s | 2,6 s |
| Percentil 90 | 9 s | 3,6 s |
| Distribuciones en 3 s o menos | 1/1508 | 1025/1300 |
| Tackles etiquetados dominantes con retroceso medible de al menos 1 m | 49/901 | 416/539 |
| Scrums con pase hacia un dorsal 10–15 antes del contacto | 26/62 | 67/71 |
| Decisiones de palos / total | 37/148 | 30/136 |
| Tries / quiebres | 48 / 46 | 42 / 40 |
| Amagues de pase / cambios de paso simples | 47 / 221 | 19 / 155 |

En V9 hubo 187 de 193 salidas limpias dentro de 3 s. La mediana fue 2 s en limpias, 2,6 s en disputas simples y 3,6 s en contrarucks resistidos que terminaron en pase. Hubo 22 recuperaciones colectivas y 272 resistencias. La medición excluye picks, patadas directas y cambios de posesión antes del pase. En los penales con más de 24 m de desplazamiento lateral, AUTO ya evitaba los palos en esta muestra de V8. La opción explícita de patear si está a tiro solo miraba la distancia longitudinal.

## Cobertura de la lista y pendientes

- **1, 2, 21–23 · implementados y comprobados en muestras.** El 9 acompaña la introducción hasta atrás del 8. Hubo 61 levantadas del medio y 10 salidas del octavo. La pelota se presenta al último pie. Separamos pesca de empuje colectivo y el gesto de recogida se aplica a quien llegue. Se frena al llegar a una marca fija. Revisar en más partidos la frecuencia de salida a backs, todavía alta, y los cuerpos que se tapan en el contacto.
- **3, 5, 6, 18 · implementados con calibración parcial.** Ángulo y distancia, carga al hombro con apoyo, retroceso por impulso compartido y 15 sombreritos en ocho partidos. Verificar diferencias entre decisiones de los capitanes y el preset de palos en más equipos. Revisar el exceso de retenciones y la escasez de scrum elegido ante penal.
- **4, 9, 14, 19, 20 · probados por geometría y fotogramas.** El amague requiere una opción de pase, orienta hombros y pelota y puede atraer al defensor. La carrera busca el hombro desprotegido. Repetir a velocidad real en dispositivo móvil. Un corte rápido en tráfico sigue siendo difícil de distinguir. En una repetición local concurrente Chromium agotó los 90 s del comando que reproduce todo el segundo tiempo. El chequeo de interfaz en CI del mismo candidato pasó. Verificar el último SHA.
- **7, 8, 15–17 · parciales.** Repliegue por superioridad, cupo del ciego, entrada de wing o fullback, señuelo y segundo plano. Hubo 218 entregas al corredor interior, 78 al corte y 11 por detrás de un señuelo de backs. Falta comparar el espacio antes y después de cada cruce y mejorar la continuidad del redoble, solo una devolución registrada.
- **10–13 · parciales.** Carga persistente entre tiempos, fatiga por sprint, penalización de portación, reaceleración al superar un defensor y topes individuales. Pendiente contrastar distancia y velocidad por puesto y minuto con una muestra mayor. No asumir que cada posición define el talento.

## Continuidad

Ejecutar `npm run check`, `node playable/browser-check.mjs` y pruebas de navegador de persistence, integration y career. Consultar CI y deploy correspondientes a la última revisión en GitHub. No regenerar partidos históricos con V9. No se verificaron Safari en iPhone ni Chrome en Android físicos.
