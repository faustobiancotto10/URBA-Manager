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

## Ventaja, intercepción y calibración

Se evalúan dos situaciones de ventaja. Una pelota que cae hacia adelante y queda en manos del rival da una oportunidad de contraataque. Una entrada tardía con las manos cuando el ataque ya tiene limpieza y distribuidor cerca permite continuar. La ganancia, el espacio, el control del pase y el siguiente contacto definen continuidad o vuelta a la marca. No es una implementación completa de la ley 7. Las intercepciones ahora distinguen control, contacto fallido, knock-on y manotazo deliberado. Se separaron hombros en el tackle y apoyos en el ruck. Las patadas abiertas y los piques usan arcos de gravedad ajustados a su tiempo de vuelo. En 12 partidos iniciales se acertaron 85 de 90 conversiones. El ruido triangular del rumbo tenía una desviación estándar de apenas la mitad del parámetro. Ahora se calcula el ángulo de salida y su intersección con el plano de los postes.

Referencias de diseño

- [World Rugby, ventaja](https://passport.world.rugby/es/leyes-del-juego/leyes-por-numero/7-ventaja/), [puntos y carga](https://passport.world.rugby/laws-of-the-game/laws-by-number/8-scoring/), [juego sucio](https://passport.world.rugby/laws-of-the-game/laws-by-number/9-foul-play/) y [señales](https://passport.world.rugby/laws-of-the-game/match-official-signals/secondary-referee-signals/).
- [Circulares URBA](https://urba.org.ar/urba/circulares). Volver a comprobar en la edición correspondiente.
- [Patadas del Mundial 2015](https://cronfa.swan.ac.uk/Record/cronfa40606/Download/0040606-05062018090140.pdf). Importancia de ángulo y distancia. Los parámetros de dispersión amateur son propios.
- [Adaptación de pose](https://dev.epicgames.com/documentation/unreal-engine/pose-warping-in-unreal-engine) y [biomecánica de patada](https://pubmed.ncbi.nlm.nih.gov/23715245/). La solución de dos segmentos está escrita para el Canvas del juego.

## Comparación deportiva

Ejecutar desde prototypes/a1 con Node 22.16.0 y --experimental-strip-types. Correr diagnostics/law-audit.mjs con los argumentos 5 3 y 6 3. Se comparan las mismas tres fechas de prueba bajo cuatro planes locales, con semillas 704, 705 y 706. Cada modelo deriva su propio flujo de aleatoriedad. Son 12 partidos por versión, no 12 parejas independientes de clubes. Resultados crudos en [V5](xv/v5-control.txt) y [V6](xv/v6-control.txt). Las cuatro últimas columnas de cada fila son patadas abiertas del local, penales, amarillas y rojas. Un contador ausente indica cero.

| Indicador acumulado | V5 | V6 |
|---|---:|---:|
| Puntos y tries | 650 / 99 | 707 / 101 |
| Conversiones acertadas | 61 de 99 | 71 de 101 |
| Tackles y evasiones tras intento fallido | 3645 / 383 | 3345 / 363 |
| Quiebres | 86 | 84 |
| Rucks formados y salidas retenidas | 2982 / 3141 | 2710 / 2868 |
| Pases y descargas | 4818 / 181 | 4341 / 145 |
| Patadas territoriales y cajones | 204 / 44 | 184 / 39 |
| 50:22 | 3 | 1 |
| Intercepciones y pescas | 29 / 137 | 13 / 132 |
| Knock-ons sancionados | 124 | 109 |
| Penales | 148 | 187 |
| Amarillas y rojas | sin sistema | 23 / 1 |
| Minutos medios con posesión asignada | 43,78 | 40,98 |
| Posesión media en segundos | 31,64 | 32,00 |
| Reciclaje medio en segundos | 4,55 | 4,61 |

El tiempo con posesión asignada aproxima la pelota viva, con el reloj limitado a 40 minutos por período. El reciclaje incluye salidas sin ruck formado. EVASION mide al defensor superado, no todo intento de tackle fallido. Los penales V6 se desglosan en 81 retenciones, 46 manos tardías, 33 pérdidas de pie y 27 tackles altos. Hubo 150 elecciones de touch, 22 de palos, 13 de juego rápido y 2 de scrum. El plan territorial local produjo 45 patadas abiertas en tres partidos frente a 8 con acarreos. Se registraron tres ventajas de penal cumplidas en 49 intentos y ninguna de scrum en diez. Revisar la presión inmediata al recoger un knock-on y el tiempo disponible para limpiar el siguiente ruck. No corregir por cuota.

Como contraste, [Argentina y Nueva Zelanda en Buenos Aires, 2025](https://super.rugby/therugbychampionship/match-centre/match-packs/round-2-post-match-argentina-v-new-zealand-buenos-aires/) registra 277 tackles y 23 penales. La media V6 es de 278,75 y 15,58. Un solo encuentro internacional no valida una simulación de clubes. Persisten goleadas, dispersión entre 2 y 33 penales por partido y un caso de seis amarillas que merece revisión.

## Evidencia del visor

Ventanas a 1× en Chromium sin interfaz de escritorio, muestreadas a 8 imágenes por segundo durante 4,5 segundos. Solo incluyen el Canvas del juego. Las capturas de tarjetas sí incluyen la interfaz. Ninguna usa el video aportado por el usuario. Las tarjetas pertenecen exclusivamente a la simulación.

| Patada desviada con cámara detrás del tee | Control del contacto |
|---|---|
| ![Palos](xv/v6-camPOSTS_KICK.webp) | ![Contacto](xv/v6-demoTACKLE.webp) |
| ![Goose step](xv/v6-demoGOOSE_STEP.webp) | ![Intercepción](xv/v6-demoINTERCEPTION.webp) |
| ![Amarilla](xv/v6-amarilla.jpg) | ![Roja](xv/v6-roja.jpg) |

Candidato deportivo 405413e6e175 y ajuste del visor 4cdd51ca3f29. Toma de palos y amarilla en el segundo, roja y jugadas de campo en el primero. Las ventanas de reproducción dieron 58–60 cuadros por segundo en este entorno. Una segunda prueba de 90 cuadros dio 48 con otra prueba en marcha. No extrapolar a dispositivos reales.

| Área | Estado | Límites |
|---|---|---|
| Visor nativo y alternativa CSS | Implementado y validado en Chromium | Rotaciones emuladas. Pendiente probar Safari en iPhone y Chrome en Android físicos |
| Gesto de carrera, apoyos e inercia | Parcial | Verificada la estabilidad del apoyo en recta, falta pulir frenado, contactos y giros rápidos |
| Balón y postes | Parcial | Cruce, vuelo y aproximación observados. Falta validar impactos en partido, carga efectiva y continuidad de penal fallado |
| Contactos y fijas | Parcial | Se observaron tackle, ruck, scrum y lineout. Persisten superposiciones. No se capturó maul en esta tanda |
| Arbitraje y disciplina | Parcial | Amarilla y roja observadas. Faltan jueces, gestión de capitanes, try penal, free kick y más causas reglamentarias |
| Ventaja e intercepción | Parcial | Reversión excesiva. Ampliar cobertura de segundas infracciones |
| Historial V5 y determinismo V6 | Implementado y validado en casos de prueba | Conservar el hash de referencia y versionar cualquier nuevo cambio deportivo después de publicar |
| Reglamentación URBA 2027 | Pendiente de verificación | No asumir que el régimen de élite aplica al torneo local |
