# Primera · continuidad de V9

Rama de trabajo `corcho/xv-v9`, basada en `25b3cd1` (V8, PR #32). Destino `corcho/playable-consolidation`, mantener main intacta. Desde prototypes/a1 usar Node 24.

- #9. Corregida la retención de apoyos de una zancada remota cuando el director salta la fase de contacto. Se limita el alcance de la pierna y se invalida el historial en cortes y ausencias. Pasaron tres pruebas específicas de laws.test.mjs, incluida la historia de V8. Falta inspección visual en navegador a ×8.
- Siguiente bloque #21–23 y #2–3. Medir del suelo hasta el pase, separar salida limpia y contraruck, añadir recogida al distribuidor real, estabilizar paradas y revisar elección automática de penales. En cuatro partidos V8 de phase-audit 8 1 hubo 615 reciclajes de más de 4 s sobre 820, 23 decisiones de palos, 83 al touch y una rápida.
- #1, #7–8, #15–18. Revisar salida física del scrum, opciones de backs, distribución del ciego, compensación defensiva y patada corta contextual.
- #4–6, #10–14, #19–20. Medir metros de contacto, intención de potencia, fatiga, sprint, evasión, engaño y reacción. V8 registra 21 amagues de pase en la muestra, falta hacerlos legibles.
- Antes de integrar, probar reproducción, regresión y navegador, guardar resultados y comprobar el SHA de Pages y el modelo en una partida nueva. Conservar versiones previas por phaseModel.

## Segundo respaldo

Activado TEMPO_MODEL en nuevos partidos. Se ajustan frenado en marcas fijas, presión por el hombro, impulso compartido en el contacto, fatiga por esfuerzos y sprint, penal AUTO, arribo y competencia de apoyos, contraruck y gesto de levantar la pelota. Ejecutar `node diagnostics/tempo.mjs 9 2` y comparar con 8. La mediana de piso a pase en V8 fue 6 s (1508 entregas) y en el primer ensayo con contacto revisado 2,6 s (676 entregas en 4 partidos). Revisar exceso de contrarucks ganados, estabilidad y orientación de la recogida. Pendientes principales de la lista anterior siguen siendo scrum, backs, coberturas, engaño y patada corta.

## Tercer respaldo

Se implementaron opciones de base y salida del 8, alineación del 10, lectura de superioridad para plegar la defensa, límite de efectivos en el ciego, receptor en ángulo y segunda cortina, sombrerito ante falta de cobertura, reacción al amague con señuelo legal, lectura de hombro y carga de apoyo previa al cambio de paso. El 9 recoge en el último pie. La opción manual de palos si está a tiro ahora considera ángulo y distancia. Se conservan AUTO y los planes de touch o juego rápido. Pasaron las cuatro pruebas nuevas de tempo.test.mjs. Pendiente revisar resultados de la muestra ampliada, capturas, CI y despliegue. Para medir usar Node 22 con --experimental-strip-types o Node 24.
