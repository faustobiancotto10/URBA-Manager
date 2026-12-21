# Evolución XV · rama corcho/xv-v6

Base publicada 2c1c28e7bfd1, PR 29. Primer avance en playable/app.mjs, desk.mjs, pitch.mjs y style.css. Pantalla completa sobre el documento con alternativa CSS, reloj y reproducción conservados, resolución dinámica limitada a 2,35 millones de píxeles. Prueba en Chromium con 1280×800, 390×844 y 844×390. Validar también Safari y Chrome en dispositivos físicos.

Continuar desde esta rama. Mantener V5 intacta para los partidos confirmados. Los módulos del motor se habilitan en playable/server.mjs y en los dos servidores de pruebas de career e integration. Probar primero desde prototypes/a1 con Node y Chromium. Para publicar usar corcho/playable-consolidation, nunca main directo.

## Segundo avance

Partidos nuevos con rugby-spatial-v6. En match/place-kick.mjs se elige el golpe a partir del ángulo, la precisión, la potencia y el cansancio. Se calcula el cruce del plano y el vuelo posterior. Los rebotes son aproximados. Vista desde atrás del pateador, tee y aproximación. Dos defensores pueden salir desde la línea en la conversión cuando comienza la carrera. En penal no hay carga. El bloqueo depende de llegar físicamente y falta calibrarlo. Los fallos de penal o drop todavía utilizan el reinicio simplificado de V5. Ejecutar node --test laws.test.mjs para comparar el hash V5, el vuelo y la reproducción. Seguir con locomoción, disciplina, indicadores y validación conjunta. El primer control de pantalla completa en Chromium con gesto de usuario confirmó fullscreenElement en 1280, 390 y 844 píxeles y la alternativa CSS con la API deshabilitada.

## Tercer avance

playable/athlete.mjs calcula el apoyo en metros y resuelve rodilla y tobillo con dos segmentos. El trote y sprint varían en duración de apoyo y vuelo, los pies tienen memoria entre cuadros. Validar las transiciones a baja velocidad y en acelerado. Se corrigió el orden de profundidad en la toma de palos, la separación de compañeros y el encuadre del tee. El visor sigue siendo una proyección estilizada.
