# Evolución XV · rama corcho/xv-v6

Base publicada 2c1c28e7bfd1, PR 29. Primer avance en playable/app.mjs, desk.mjs, pitch.mjs y style.css. Pantalla completa sobre el documento con alternativa CSS, reloj y reproducción conservados, resolución dinámica limitada a 2,35 millones de píxeles. Prueba en Chromium con 1280×800, 390×844 y 844×390. Validar también Safari y Chrome en dispositivos físicos.

Continuar desde esta rama. Mantener V5 intacta para los partidos confirmados. Los módulos del motor se habilitan en playable/server.mjs y en los dos servidores de pruebas de career e integration. Probar primero desde prototypes/a1 con Node y Chromium. Para publicar usar corcho/playable-consolidation, nunca main directo.

## Segundo avance

Partidos nuevos con rugby-spatial-v6. En match/place-kick.mjs se elige el golpe a partir del ángulo, la precisión, la potencia y el cansancio. Se calcula el cruce del plano y el vuelo posterior. Los rebotes son aproximados. Vista desde atrás del pateador, tee y aproximación. Dos defensores pueden salir desde la línea en la conversión cuando comienza la carrera. En penal no hay carga. El bloqueo depende de llegar físicamente y falta calibrarlo. Los fallos de penal o drop todavía utilizan el reinicio simplificado de V5. Ejecutar node --test laws.test.mjs para comparar el hash V5, el vuelo y la reproducción. Seguir con locomoción, disciplina, indicadores y validación conjunta. El primer control de pantalla completa en Chromium con gesto de usuario confirmó fullscreenElement en 1280, 390 y 844 píxeles y la alternativa CSS con la API deshabilitada.

## Tercer avance

playable/athlete.mjs calcula el apoyo en metros y resuelve rodilla y tobillo con dos segmentos. El trote y sprint varían en duración de apoyo y vuelo, los pies tienen memoria entre cuadros. Validar las transiciones a baja velocidad y en acelerado. Se corrigió el orden de profundidad en la toma de palos, la separación de compañeros y el encuadre del tee. El visor sigue siendo una proyección estilizada.

## Arbitraje inicial

match/discipline.mjs distingue riesgo de tackle alto, interpretación por peligrosidad, atenuante y reiteración. Umbrales y ventana de advertencia son hipótesis del simulador. No hay atribución de conducta real. Una amarilla quita diez minutos de reloj de partido, la segunda y la roja directa dejan al equipo con uno menos hasta el final. El validador reconstruye la sanción y el tiempo participado. La plaza queda inhabilitada incluso si el plan tenía un cambio programado. La vuelta por mitad de cancha es automática, falta esperar el permiso del árbitro y revisar primeras líneas especializadas. El bit 8192 marca ausencias sin cambiar el índice de los demás corredores. El recorrido del árbitro se calcula en el visor sobre las posiciones de cada medio tiempo. Sus señas leen el acta, nunca eligen una sanción.

Chromium local, Los Tilos–SIC, amarilla visitante al 13 en 11:58, camiseta y señal de árbitro, contador de 10:00 a 9:59. Las pruebas de minutos y de repetición se corren con node --test laws.test.mjs. Calibración reproducible con node diagnostics/law-audit.mjs 6 2. Falta contrastar el reglamento URBA específico de 2027. No activar la roja reemplazable sin confirmación de su aplicación local.
