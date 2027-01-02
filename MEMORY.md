# Memoria continua de Corcho

02/01/2027 · En el visor, dos tramos consecutivos comparten una muestra y el último evento persiste en varios cuadros. Para evitar gritos atrasados, registrar hasta qué evento se escuchó aun al omitir un tackle. El audio se mezcla antes de elegir el plano.

02/01/2027 · En el visor, el equipo del tackle es el de `events[0].teamId`. La posesión puede seguir en el rival. Para festejar usar el resultado confirmado de `KICK_TOUCH.fifty` y `SCORE` de conversión. Anclar el sonido y el movimiento al índice del evento durante el cambio de plano evita duplicar el grito o tomar un marcador posterior al acelerar.

01/01/2027 · corcho/gritos-tribunas sobre 7da08d9. [Gritos y festejos](docs/GRITOS.md). El motor usa 200 ms por tick. Una ventana de 1500 ticks dura cinco minutos. Mantener las órdenes previas al aplicar cambios de banco y validar el prefijo visto.

## Continuidad del Top 14

31/12/2026 · corcho/formato-top14 sobre c7c1b0dc. [Tabla, eliminatorias y grabaciones de cancha](docs/TOP14-FORMATO.md). life.formatFrom marca el inicio del nuevo cálculo. Conservar los prefijos anteriores de la partida y sus noticias. El orden de la fase regular y el ranking de cierre son distintos.

Tribunas · Registrar los módulos de carrera tanto en playable/server.mjs como en career/browser-check.mjs. El segundo servidor rechazaba players/development.mjs en fb9da68. Se reprodujo localmente y pasaron los diez escenarios después de habilitarlo.

Tribunas · `life.growthFrom` fija la primera operación con evolución. No modificar la génesis ni las fechas bloqueadas en recibos previos. Una partida de prueba del 63c33a7 con 11 operaciones y un partido se verificó antes y después de pasar a la revisión 12, con idéntico log. No usar datos finales para decidir planos de público. El tiempo de audio manda en vivo y el reloj del partido en modo silencioso.

XV16c · Mantener los modelos históricos y el orden de las extracciones de azar. Revisar el cierre de cobertura junto con la separación entre compañeros. La prueba de repetición usa elementFromPoint además de click. Las referencias de entrenadores son fechadas y el DT del usuario conserva su identidad.

Jornada · `PLAY.matchday` identifica los comandos nuevos. Separar el RNG del tanteador y de las mitades. Preservar `life.journeyFrom` al reconstruir y excluir las decisiones privadas del diario deportivo. El tablero se prueba con el banco abierto a los 40 y después de recargar el cierre.

Living Rugby · Respetar finances.livingFrom al reconstruir comandos anteriores. Usar el fixture completo para la puerta y confirmed para liquidar. El DT se conserva con LIFE director. La proyección H/69 penalizó el dibujo de cancha completa en Chromium. Medir con diagnostics/graphics.cjs y consultar docs/LIVING-RUGBY.md antes de cambiar el zoom.

Noticias · `life.pressFrom` fija la revisión que activa la redacción de toda la fecha. Respetar esa marca al verificar carreras anteriores. Registrar el contexto antes de actualizar la racha. La nota conserva la tabla previa al partido aunque se cierre la semana.

Conversiones · Para XV16b el motor decide quién espera en la línea y el orden de los brazos en la ronda. El render toma `motion.huddle` de las muestras y anima los hombros de vecinos ya detenidos. Mantener XV16 disponible para reproducir informes anteriores.

Vida del club · Respetar `cycle.life.from` al reproducir guardados. En divisiones con tabla calculada al leer, fijar calidad de la dupla en `academyWeeks` al llegar al día de partido. Aplicar la dupla actual a encuentros anteriores altera resultados y contradice el archivo. El caso de M15 en life.test.mjs cambia de staff después de la primera fecha y comprueba la invariancia.

XV16 · Distinguir puesto natural (primer valor de eligiblePositions en la instantánea), puesto en cancha y autorización para primera línea. El dorsal nuevo no habilita a disputar el scrum. Los XP se acumulan al confirmar el partido y en sesiones posteriores, nunca en la vista previa. El catálogo histórico mantiene su identidad. Ver players/positions.mjs y match/contact.mjs.

Fichas del Top 14 · Mantener separado el equipo consultado del dirigido. Al reconstruir la interfaz hay que restaurar la posición de la tabla y del plantel por separado. En los informes, `canBrowse` habilita la salida una vez confirmado el resultado. El minuto 80 por sí solo no garantiza que se haya guardado un encuentro en vivo. La calibración de Primera opera sobre la vista pública y conserva el estado original del motor.

Gráficos XV15 · El fondo está en metros y se proyecta con la misma transformación afín de los jugadores. Mantener líneas, postes y pelota dinámicos. El público usa el informe guardado, sin sortear asistencia ni consumir el generador de la simulación. En `prototypes/a1`, con Playwright y Chromium, ejecutar `CHROME_BIN=... node --experimental-strip-types diagnostics/graphics.cjs /tmp/sic pair-coached` o cambiar a `/tmp/lp coached`. El diagnóstico fija 1.730 espectadores para aislar el render y guarda ocho vistas por cruce. El reloj virtual de `live-broadcast.cjs` no mide FPS.

Finanzas · La revisión `businessFrom` conserva las reglas de las partidas previas con socios y localía. Contabilizar en PLAY confirmado por fixtureId con el público guardado y el marcador validado. No sumar ingresos en la vista previa, el informe o al reconstruir rivales. El presupuesto reserva solo la parte a cargo del club. Proyectar la escala 1–99 una vez al exponer jugadores y juveniles. El motor y el historial conservan su precisión. Ver `business.test.mjs` y `diagnostics/business.cjs`.

Localía y padrón · `finances.supportFrom` es independiente de `clubsFrom`. Respetar ambas revisiones al reconstruir partidas. El público se calcula antes del encuentro, se guarda en el resultado y no se reconstruye a partir del padrón actual. Los partidos resumidos ya tenían un plus para el local. Reemplazarlo evita duplicar la ventaja. `support.test.mjs` comprueba la probabilidad exacta para dos equipos de referencia y `diagnostics/home.mjs` compara los dos calendarios XV15. Al sumar dependencias del cliente, incluirlas en los servidores locales de playable y career.

XV15 · En una superficie girada, getBoundingClientRect mide los ejes físicos de pantalla. Para conservar el desplazamiento de Staff se necesita la coordenada propia de la columna y su scrollTop previo. La respuesta inicial de IndexedDB no debe desmontar el botón en uso. Reproducir con diagnostics/mobile-entry.cjs. Al medir el motor, separar el catálogo de los planes de entrenador, comparar ambas localías y distinguir diferencia absoluta de saldo firmado. El caso 144 de diagnostics/balance.mjs en XV14 requiere validar el retorno temporal de primera línea antes de descartar el cambio debido en esa misma detención. El caso 126 con planes requiere conservar el pique indirecto dentro de la cancha al redondear a centímetros.

Padrón y valoración · La primera orden nueva de una carrera Top 14 fija `finances.clubsFrom`. Al reproducir comandos anteriores, mantener el cálculo de cuotas y las valoraciones históricas. La vista previa de Socios no debe modificar la partida. Los cierres se deduplican con `finances.month`, incluso entre temporadas. Ver `evolution.test.mjs` y `diagnostics/staff-week.cjs`. Para probar la migración, generar la muestra sintética con la versión previa y abrirla con la nueva.

Continuidad de carrera · `bfe25f8`. El mismo XV13 divergía entre runtimes al recalcular PLAY. Volver a preparar la plantilla y validar el flujo de eventos original permite reproducir fatiga, estadísticas, actas y recibos. Si la cinta fue desalojada y la nueva simulación difiere, mostrar el resumen del acta. Nunca sobrescribir el resultado con la nueva simulación. La comparación íntegra de estado y log sigue siendo obligatoria.

Para reproducir desde `prototypes/a1` usar Node 24.24 con `URBA_SYNTHETIC_SAVE=/tmp/urba-sample.json node --experimental-strip-types --test --test-name-pattern="Saved move" staff.test.mjs` en una ruta nueva. Luego usar Node 22.16 con Playwright y CHROME_BIN, `node diagnostics/resume-staff.cjs /tmp/urba-sample.json`. URBA_URL opcional para Pages. La prueba abre un perfil descartable y carga solo el escenario staff-test.

Personal · `5fe48ba` conserva el catálogo v1 para comandos antiguos. Las nuevas órdenes STAFF envían `roster:2`. No reordenar identificadores ni volver a cubrir bajas al leer una v2. Al cambiar de profesional se conservan las demás responsabilidades y el pago ya realizado en el mes.

XV14 · No recortar movimiento a la marca arbitral. La posición física se valida aparte con `payload.world`. La pose de lanzamiento, la elevación, el giro y el apoyo viajan en `motion` por segmento. Para probar distintas semillas usar `m.seed` de simulateMatch. Comparar dentro de la misma versión exacta de Node. Se confirmó que el escenario XV13 de apertura 704 ya difiere entre Node 24.24 y 22.16 en la base anterior. Ver [XV14](docs/XV-V14.md) para reproducir y para el procedimiento de captura.

Staff · La vista Top 14 proyecta personal inicial sin mutar el ciclo anterior. Se materializa al primer comando STAFF. No añadir defaults al reproducir comandos históricos. SESSION_DAY exige inicio y día siguiente, mantiene las ventanas de entrenamiento de los rivales y bloquea PLAY/TRAIN/CLOSE_WEEK mientras faltan prácticas. Los turnos transcurridos se conservan al reprogramar. Los acuerdos mensuales se liquidan por persona, aun con cargos múltiples. Las jugadas se vinculan por ID del plan activo. Si se archivan se repasan roles sin alterar la biblioteca. Para repetir pruebas de interfaz, los dos servidores locales deben admitir los mismos módulos que el bundle de Pages.

Calendario · Guardar scrollTop de #sidebar nav antes de sustituir la estructura de pantalla. El nav es el contenedor de referencia del botón. Evitar scrollIntoView en todo el documento, en especial con el marco girado.

Partido · medical:1 en PLAY activa la nueva selección médica de Primera. No inferirla al reconstruir órdenes anteriores. Cada lado tiene un sorteo independiente de la secuencia deportiva, con base 8,5 % y ajuste por fatiga. Solo una sustitución efectiva registra lesión. La previa devuelve las instrucciones originales para evitar adelantar una baja. Mantener los 46 registros de jugadores con minutos cero y motivo INJURY para los ausentes, separados de los convocados. medical.test.mjs cubre cuatro plazos, guardado, fecha siguiente y día de alta. Para el portador y la energía usar el dorsal actualizado de la muestra física, que puede cambiar al entrar un suplente. El indicador de energía es una estimación desde la carga del motor o la fatiga del banco.

Menú en iPhone · El alto de `#app` sigue al marco. No reintroducir `100dvmin` en ese hijo. `playable/browser-check.mjs` simula una reducción tardía de `visualViewport.height` después de `pageshow` con cuatro opciones de inicio y área segura inferior. En un acceso de inicio real conviene abrir en horizontal y volver desde segundo plano, en ambos sentidos. Si iOS deja una banda exterior, probar pasar a vertical y volver a horizontal con el juego abierto. No restar una altura fija ni eliminar la partida.

Pizarra · execution 5 selecciona una vez en beginSetup y comparte la proyección con directMove. El reloj de la jugada espera al 9. Si hay robo no se arma una jugada retroactiva. Conservar execution 4 para reproducir carreras. Desde prototypes/a1 correr node --experimental-strip-types diagnostics/fixed-start.mjs 5 2 y repetir con 5 3, 5 2 11 18, 5 3 11 18 y 5 2 14 15 -1. En escenario 3 se iniciaron 6, 15, 4, 13 y 8 llamadas respectivamente, con error máximo de posición menor a 0,12 m. Inicio no implica finalización. Con 4 1 y 5 1 comparar logHash de ruck (idéntico en esta prueba). Chromium táctil local, 852 × 393, ensayo desde Plan con scrum y lineout produjo 11 y 7 clips.

Táctica · `inspectSlot` es el índice del jugador mostrado en XV. `job` es la camiseta en el editor de roles, también desde cero. No mezclar referencia entre fechas con la convocatoria de `game.selection`. Los roles se guardan para cada camiseta en cada plan. El reemplazo hereda el rol. Ver `playable/browser-check.mjs` y `diagnostics/mobile-choices.cjs` para el flujo táctil de San Cirano, los dos giros, el guardado del 10 y la pizarra. La preferencia local `urba-reverse-landscape` solo afecta al marco CSS cuando el sistema mantiene vertical la pantalla.

En móviles la lista de un select del sistema queda fuera de la rotación CSS. Llamar prepareChoices después de dibujar secciones con selectores. Probar CHROME_BIN=/ruta/al/navegador node diagnostics/mobile-choices.cjs desde prototypes/a1 con Playwright disponible. San Cirano, dorsal 3, Aznar por Paz, verificado en Chromium 143 y WebKitGTK 2.54.3. Los gestos del sistema solo siguen la orientación nativa. No confundir el acceso web de inicio con la app en ios/.

2026-12-23 · PLAY fija ejecución 4 en partidos dirigidos con jugadas v2. Mantener ejecución 3 y ausencia de campo para carreras previas. La pinza usa la matriz inicial, el zoom del navegador se comprueba por separado. El evento fullscreenchange puede llegar tarde tras cerrar la cancha. Ver docs/CIERRE-TACTICA.md.

Para la pizarra, mantener el campo execution en PLAY, preview y los datos fijados del encuentro. Su ausencia reproduce partidos anteriores. Ver docs/CIERRE-TACTICA.md y diagnostics/execution.mjs.

2026-12-23 · El libro v2 se crea en una carrera nueva al guardar el sistema o al confirmar la pizarra en una anterior. No actualizar comandos ya registrados. Validar las dos generaciones con COMPILER=1 y COMPILER=2 en diagnostics/moves.mjs. El ensayo usa familiaridad individual y del pack sin escribir en el diario. Informes y validaciones en [cierre de táctica](docs/CIERRE-TACTICA.md).

2026-12-23 · El diario reconstruye el sorteo anterior hasta la revisión sellada por `cycle.alignedAt`. La A determina rival, sede y día de cada edad. Una letra sin rival descansa. `diagnostics/upgrade.mjs` acepta la ruta al directorio prototypes/a1 extraído de 90cd73e40a48. Probado con dos fechas de SIC, San Cirano y Newman, con 468 cruces previos idénticos.

2026-12-23 · En la pizarra usar metros y décimas enteras. La animación de ensayo usa una cinta local o los fotogramas del XV. Mantener el filtrado de recepciones por actor y la confirmación del prefijo ya visto. El registro de tiempo vivo usa tick de 200 ms por período. La profundidad predeterminada debe seguir en índice 1 aunque aumenten las opciones. Repetir `diagnostics/board.cjs` y `ALL_TAPES=1 node diagnostics/perf-xv.mjs 0 1 100` al tocar el motor.

2026-12-23 · Sistema táctico XV. Comparar determinismo dentro del mismo runtime (Node 22.16), con las mismas semillas. Los envíos al saltador consumen la introducción incluso si se le cae. Conservar la rama sin libro para los diarios anteriores y fijar las órdenes usadas en cada encuentro.

2026-12-23 · El selector de Primera admite un suplente por puesto. Comprobar ocho coberturas distintas y primera línea 2/1/3 con squads.test.mjs. El dorsal del banco por sí solo no acredita un puesto. Consultar F19 a F26 en docs/TOP14-PLANTELES.md para los agregados del PR #41.

2026-12-22 · Mantener `TOP14` y `TOP14_RATED` al reconstruir carreras viejas. `TOP14_SQUADS` usa el sufijo `-xNN` para separar el orden de la convocatoria del puesto, el ID viejo y el número que recibe quien entra desde el banco. La primera línea de reserva cubre 2, 1 y 3. La figura pertenece al jugador. No trasladarla a quien ocupa su lugar al promover juveniles. Para auditar la procedencia y los campos de cada plaza consultar [TOP14-PLANTELES](docs/TOP14-PLANTELES.md).

Para repetir una jugada se usa el tiempo de simulación de cada período y se preservan el índice, el tiempo fraccional y los eventos vistos. El reloj deportivo puede estar detenido. Mantener bloqueados cambios, confirmación y navegación libre durante el clip, y reiniciar `done` al volver a reproducirlo. La edición inicial de una partida guardada determina la convocatoria. No sobrescribirla al cargar.

2026-12-22 · En Ahorro conservar el vencimiento de cada dibujo a 30 Hz y descartar atrasos grandes. Esperar 33 ms desde el último dibujo degradó WebKit a 22,6 dibujos/s. El partido no usa ese reloj para simular. Ejecutar `SAMPLE_FRAMES=1` en los dos navegadores y `node diagnostics/perf-compare.mjs` al cambiar el visor.

2026-12-22 · En las pruebas con CDP esperar que la ventana vuelva a horizontal y el juego deje de estar inerte antes de iniciar el segundo tiempo. Un clic sintético puede entrar antes que el evento de orientación. Contar dibujos con `data-action` de la cancha. `data-ball` no cambia durante el sorteo y las reuniones. Usar Locator.waitFor para que el diagnóstico no retenga nodos ocultos. Para comparar el motor, fijar la versión de JavaScript además de semilla y entradas. Ya en #39 se observó una diferencia de punto flotante entre Chromium y WebKit.

2026-12-22 · Repeticiones. La versión 2 de `:replays` agrega `replayTimes` con el índice de fecha. La actualización recorre solo las cintas previas, una vez. Escribir o borrar el par en la misma transacción. Poner el índice directamente sobre segmentos hizo más lentas las primeras doce inserciones en Chromium. Probar siempre el desborde con `node diagnostics/perf-replays.cjs chromium`. La base de carreras sigue en v1.

2026-12-22 · Al probar el giro con CDP después de abrir otras pestañas, ejecutar Page.bringToFront y esperar visibilidad antes de cambiar las dimensiones. Las consultas de orientación de la pestaña de fondo pueden actualizarse más tarde. El repaso de M19 solo lee actions y lineup, nunca emite ACADEMY_PLAY. Las actas antiguas sin esos campos conservan el marcador.

2026-12-22 · El estado guarda academyFrom para que el verificador reproduzca el prefijo antiguo sin alterar las actas. La lectura recupera faltantes y el siguiente comando aceptado los persiste. La transición NEXT_SEASON conserva el historial en la misma partida y cambia el identificador del fixture. Las temporadas posteriores a la de referencia son generadas. Ver diagnostics/academy-season.mjs y docs/HORIZONTAL-M19.md.
- M19 A · Probar PLAY → RIVALS → CLOSE_WEEK sin ACADEMY_PLAY. La prueba manual existente ocultó un faltante del club propio durante el cierre de Primera. Los comandos viejos se reproducen desde el origen para verificar cada partida.

- V13 · Al retroceder o repetir, conservar la posición alcanzada en la línea de tiempo independientemente del reloj y del marcador que se muestran. El reloj se detiene al cumplirse cada tiempo. Para medir la velocidad del ruck hasta el pase, sumar a recycleMs el tiempo posterior a RETAINED hasta la salida de las manos.
- V13 · Contar los inicios de tiempo por evento RESTART y clase KICKOFF. RESTART_FAULT conserva la clase de la patada original. La semilla 707 balanced produjo un segundo penal durante ventaja en Node 24 y ninguno en Node 22. Probar esa decisión con ambos sentidos de ataque y marcas fijas. FRONT_COVER y FRONT_RETURN son movimientos temporales y no deben descontar dos suplentes.
- V13 · Seguir cada ventaja hasta perder posesión. Contar los eventos por partido no detecta cierres cruzados. En 704 balanced, evento 713, una segunda infracción borraba la primera. El visor debe recorrer los eventos entre muestras, porque la decisión del penal puede ocupar el mismo tick que la tarjeta.
- V12 · Comparar siempre con Node 22.16, misma edición, semilla y táctica. El estado de un contraruck que todavía no empezó está ausente. No convertirlo directamente a número. Validar que el progreso de limpieza sea finito. Ver docs/XV-V12.md.
- V11 · Que un movimiento se pueda seleccionar en laboratorio no prueba que aparezca a velocidad real. Medir la ventana de cierre y la cobertura antes del contacto.

- Medir velocidad longitudinal en recepción. La profundidad desde la marca no se vuelve a restar desde la posición retrasada del 9. Sincronizar el primer impulso con el tick de lanzamiento.
## Motor XV · V10

Partir de a8bb4a9. Comparar las mismas ocho combinaciones de táctica y semilla, conservar el modelo de los partidos históricos. Ver docs/XV-V10.md.

## Visor y motor V9 · 2026-12-21

- Medir desde la caída hasta el primer pase del distribuidor. recycleMs por sí solo excluye la recogida y el armado. Desactivar la separación genérica entre jugadores ligados o que levantan en la base. Su geometría específica ya separa los cuerpos.
- En cámara rápida, reconstruir el último apoyo y la velocidad local de las muestras vecinas. El ancla de una zancada anterior no es válida si faltó el contacto entre dos renders.
- Comparar el punto del tackle con el fin del empuje. En V8 se registraban dominantes con avance del portador. En V9 la velocidad compartida inicial ya tiene el signo del resultado. Ver evidencias y límites en docs/XV-V9.md.

## Pantalla completa en Chromium headless y ventaja/disciplina V7 — 2026-12-21

- En Chromium `--headless=new` con múltiples pestañas abiertas vía CDP `/json/new`, una pestaña nueva arranca sin foco (`document.hasFocus() === false`) y `requestFullscreen()` rechaza con `TypeError: not granted` aunque `document.fullscreenEnabled === true` y se envíe `userGesture: true`. Llamar a `Page.bringToFront` en la pestaña activa antes del clic de cine y probar explícitamente los tres casos (nativo aceptado, nativo rechazado con `fullscreenEnabled: true` y `fullscreenEnabled: false`).
- En V6 las ventajas de scrum fallaban 10/10 porque el infractor que perdía la pelota (`knockOn`) quedaba habilitado a <1,5 m y tackleaba al receptor rival en el tick siguiente (200 ms). Marcar `checked` y reacción al infractor que pierde la pelota y permitir continuidad tras el primer contacto en ventaja de penal elevó las ventajas cumplidas en la misma muestra de 12 partidos sin forzar frecuencias (scrum: 0/10 → 7/17; penal: 3/49 → 5/33 + 3 tries).
- Dos corredores de frente suman 8–10 m/s de velocidad de cierre (`closing`); usar `closing > 7,7` como umbral de amarilla en `tackleRisk` disparaba tarjeta en casi todos los tackles altos (23 amarillas en 12 partidos, 6 en un solo partido). Separar penal simple, amarilla y roja con umbrales calibrados de cierre + cruce + falta de control redujo el exceso a 5 amarillas en 12 partidos.

## Sanciones y reproducción V6

El índice de cada dorsal en el seguimiento se mantiene incluso durante una exclusión. Usar el bit de ausencia al interpolar y descontar el intervalo de exclusión de la exposición en la validación. La señal puede coexistir con PENALTY_DECISION en el mismo tick. Leer INFRINGEMENT en el evento previo. En cámara de conversión comprobar que el tee no caiga bajo los controles en horizontal.

## Medir el receptor y la línea exterior por separado

En una recepción del 9 no basta con medir la velocidad del destinatario. Leer también la posición de cada exterior en el mismo tick. En V4 casi todos los destinatarios avanzaban aunque el 7,2 % de los exteriores habilitados de la muestra ya estaban adelantados. Distinguir el patrón nominal de una conexión recibida. Conservar la prueba de hash de la versión previa y servir las dependencias del motor en los tres servidores de navegador. Ver [V5](docs/MOTOR-XV-V5.md).

## Separar el impulso de contacto del desplazamiento libre

La velocidad libre después de sujetar permitía ganar varios metros incluso al perder el contacto. Verificar la trayectoria relativa entre muestras y medir la fase completa, incluida la salida y los apoyos. Para la congestión frente al ingoal reproducir fixture 14, semilla decimal 826, tactical-samples, Territorio. Comprobar alcance inmediato y pelota arriba además de la posición del portador. Ver [v4](docs/MOTOR-XV-V4.md).

## Medir el avance de la fase completa

El acarreo empieza después del pase. Medir solo los metros del portador ocultaba retrocesos acumulados al distribuir. Comparar rucks retenidos del mismo equipo hasta la próxima patada, cambio de posesión o interrupción, invirtiendo el eje al cambiar de lado. Evaluar el receptor por el puesto que ocupa en el tick de recepción, incluidos los cambios. El primer puesto habilitado del plantel puede ser otro. Correr `node --test collective.test.mjs` desde prototypes/a1.

## Comparar tácticas requiere condicionar por zona

Se probaron Territorio y Juego abierto con ocho pares de fixture y semilla. El equipo con Territorio pateó más fuera de sus 22. Juego abierto terminó exponiéndose a más patadas de salida. La cifra total de patadas invierte la comparación y oculta esa diferencia. Medir decisiones por zona, y separar exposición al riesgo de la preferencia con pelota. [Prueba y resultados](docs/SIMULACION-ESPACIAL.md#motor-contextual-y-visor-2d).

## El final se deriva del reloj del partido

El último destacado puede ocurrir varios minutos antes del cierre. La reproducción usa los cierres grabados de ambos tiempos, con tramos rápidos que completan los huecos y comparten una muestra de cancha con el tramo siguiente. El marcador sólo avanza con los eventos que ya se alcanzaron.

## Repetición a partir de posiciones del motor — 2026-12-20

La interpolación de eventos antiguos suaviza la imagen pero no puede validar espacios entre jugadores, trayectoria de pases y habilitaciones. El perfil espacial guarda los hitos deportivos y recupera las posiciones a partir del mismo partido determinista, con verificación del hash. El selector de secuencias consume hitos y no genera acciones. Una prueba de continuidad por intervalos detectó una colocación instantánea tras un penal desviado, incluso con las trayectorias de los jugadores correctas. Se añadió movimiento de la pelota muerta antes del reinicio. [Método](docs/SIMULACION-ESPACIAL.md).

## Resultados históricos y guardados — 2026-12-19

El archivo público que usa el selector de URBA expone temporadas, campeonatos y posiciones. El juego guarda únicamente agregados por equipo con el año y el ID de su tabla. El ID del campeonato puede empezar con el año anterior al de la temporada, por lo que el año se toma del selector. Las notas técnicas y el faltante de Rosario están en [TOP14-CONTINUITY.md](docs/TOP14-CONTINUITY.md). Las valoraciones de Primera cambian el catálogo de las partidas nuevas; conservar el catálogo anterior y los perfiles deportivos previos para validar las partidas empezadas.

## Perfiles de partido en carreras existentes — 2026-12-19

Guardar el perfil deportivo en el comando de cada partido permite agregar jugadas a una carrera empezada. La reapertura mantiene las transiciones anteriores y valida las nuevas con sus propias reglas de causa, posesión y actores. El flujo de promoción usa IDs distintos para los juveniles y conserva las convocatorias históricas del plantel superior. Las pruebas de referencia están en `prototypes/a1/rugby-academy.test.mjs`.

## Reapertura de una temporada Top 14 — 2026-12-19

La reproducción completa ya trabaja sobre un guardado copiado y verificado. Dentro de ese recorrido se pueden aplicar los comandos sin volver a serializar el historial completo para cada revisión. La entrada pública conserva la copia de sus argumentos antes de esperar. El mismo guardado de 26 fechas pasó de 30,4 s a 10,2 s de reconstrucción en Node. Conservar las pruebas de comparación completa y corrupción, y medir en navegador antes de extrapolar a otros dispositivos. [Método y límites](docs/TOP14-CONTINUITY.md).

Las 15 lecciones originales se conservan íntegramente como evidencia histórica, no como instrucciones de coordinación. Los nombres e IDs son procedencia, no agentes activos. Aplicar los criterios técnicos; quedan sustituidos los mandatos, roles, handoffs, claims y QA por otro agente. Añadir lecciones solo cuando sean útiles, con fecha, evidencia, límite y corrección si corresponde. No inventar resultados.

# Durable role learnings — Corcho

## DL-COR-001 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO (guía de trabajo del piloto, no QA ni arquitectura aprobada).
- Aplicación: Publicar los mandatos y el índice de memoria en la rama de entrada; no bloquear investigación independiente por auditorías de infraestructura. Consolidar interfaces antes de implementar.
- Evidencia: [handoff o mandato](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798168768)
- Límite: Observación operativa: los ocho handoffs posteriores al mandato; no demuestra rendimiento relativo.
- Revisión: Corcho, consolidación inicial R000. Si nueva evidencia contradice la lección, proponer revisión en issue #2; conservar historial Git.

## DL-COR-002 — 2026-12-17
- Estado: propuesta consolidada por Corcho en candidato de portabilidad; no UPDATED en main hasta integración autorizada.
- Aplicación: Nunca fijar una persona/login a un rol. Separar portabilidad, ocupación, permisos, revisión técnica y aprobación autenticada; bloquear solo el gate realmente dependiente. Publicar checkpoint y estado de continuación en el repositorio.
- Evidencia: [Lipo entrega desde Franco](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7817934888), [bloqueo Andy](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7817995784), [corrección](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7818151223).
- Límite: se constató la entrega y el bloqueo; arranque frío de tercero y transferencia de escritor no probados. No modifica permisos, gates o claims.
- Revisión: Corcho, portabilidad R000.

## DL-COR-003 — 2026-12-17
- Estado: consolidación propuesta en candidato; no UPDATED en main hasta integración.
- Aplicación: Asignar entregables amplios, usar Chat por defecto y escalar por capacidad demostrada. No dejar un encargo READY detenido por PILOT_DRAFT ni un PR terminado en Draft; separar revisión, merge y adopción.
- Evidencia: [orden operativa](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7828100103), [preflight con cadena de borradores](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7827978686).
- Límite: política solicitada por responsables; productividad comparada no medida. No modifica claims ni autorizaciones.
- Revisión: Corcho.


---

# Durable role learnings — Rosendo

## DL-ROS-001 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO (guía de trabajo del piloto, no QA ni arquitectura aprobada).
- Aplicación: Distinguir ausencia de evidencia de valor cero. Usar fixture nominal para composición de edición y directorio para identidad; conservar alias y procedencia; Bye no es club.
- Evidencia: [handoff o mandato](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798384696)
- Límite: Revisión documental reportada; padrón no certificado de forma independiente.
- Revisión: Corcho, consolidación inicial R000. Si nueva evidencia contradice la lección, proponer revisión en issue #2; conservar historial Git.


---

# Durable role learnings — Chispa

## DL-CHI-001 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO (guía de trabajo del piloto, no QA ni arquitectura aprobada).
- Aplicación: Antes de implementar, proponer eventos causales versionados como base de marcador, estadísticas y narración; comprobar invariantes antes de calibrar. No certificar realismo sin datos.
- Evidencia: [handoff o mandato](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798282618)
- Límite: Heurística de diseño, pendiente de pruebas y aprobación de arquitectura.
- Revisión: Corcho, consolidación inicial R000. Si nueva evidencia contradice la lección, proponer revisión en issue #2; conservar historial Git.


---

# Durable role learnings — Juan Cruz

## DL-JC-001 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO (guía de trabajo del piloto, no QA ni arquitectura aprobada).
- Aplicación: Distinguir atributos persistentes, estados temporales y observaciones. Registrar exposición realizada y acordar propietario único de cada estado para evitar doble fatiga o crecimiento.
- Evidencia: [handoff o mandato](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798316286)
- Límite: Heurística de diseño, no contrato aprobado.
- Revisión: Corcho, consolidación inicial R000. Si nueva evidencia contradice la lección, proponer revisión en issue #2; conservar historial Git.


---

# Durable role learnings — El Melli

## DL-MEL-001 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO (guía de trabajo del piloto, no QA ni arquitectura aprobada).
- Aplicación: Separar disponibilidad vital de elegibilidad deportiva y reputación histórica de rendimiento. Revisar bucles acumulativos con pruebas longitudinales antes de fijar parámetros.
- Evidencia: [handoff o mandato](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798279914)
- Límite: Heurística de diseño, economía y calibración pendientes.
- Revisión: Corcho, consolidación inicial R000. Si nueva evidencia contradice la lección, proponer revisión en issue #2; conservar historial Git.


---

# Durable role learnings — Juane

## DL-JUA-001 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO (guía de trabajo del piloto, no QA ni arquitectura aprobada).
- Aplicación: Distinguir estado real del motor, conocimiento del usuario y presentación. Evaluar flujos por decisiones completas, no por cantidad de pantallas.
- Evidencia: [handoff o mandato](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798273149)
- Límite: Heurística de diseño, sin playtest.
- Revisión: Corcho, consolidación inicial R000. Si nueva evidencia contradice la lección, proponer revisión en issue #2; conservar historial Git.


---

# Durable role learnings — El Andy

## DL-AND-001 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO (guía de trabajo del piloto, no QA ni arquitectura aprobada).
- Aplicación: No equiparar login declarado con identidad autenticada, linaje con pertenencia a rama, ni control cooperativo con protección del servidor. Verificar QA exacta y evidencia independiente.
- Evidencia: [handoff o mandato](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798064639)
- Límite: Hallazgos de auditoría; no implica aprobación del candidato nuevo.
- Revisión: Corcho, consolidación inicial R000. Si nueva evidencia contradice la lección, proponer revisión en issue #2; conservar historial Git.

## DL-AND-002 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO; criterio de auditoría, no nuevo permiso ni QA.
- Aplicación: Toda aprobación queda limitada a alcance, candidato exacto y condiciones. Una aprobación de piloto o diseño no habilita código, producto, concurrencia ni merge por sí sola. Comprobar gates separados.
- Evidencia: [PR #3](https://github.com/faustobiancotto10/URBA-Manager/pull/3#pullrequestreview-6386846824), [PR #5](https://github.com/faustobiancotto10/URBA-Manager/pull/5#pullrequestreview-6387354908).
- Límite: revisiones documentales/manuales, no prueba de producción.
- Revisión: Corcho, lote R000-2.

## DL-AND-003 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO; criterio de auditoría, no QA.
- Aplicación: En integración, comparar blobs contra ambos padres y cambios semánticos, más CI exacto. En contratos, cotejar arquitectura con versiones, eventos, errores, idempotencia y reglas no soportadas antes de habilitar consumidores.
- Evidencia: [PR #4](https://github.com/faustobiancotto10/URBA-Manager/pull/4#pullrequestreview-6387024456), [PR #5 v0.1](https://github.com/faustobiancotto10/URBA-Manager/pull/5#pullrequestreview-6387219040).
- Límite: comparación estática y revisión; no certifica ejecución ni fuentes externas.
- Revisión: Corcho, lote R000-2.

## DL-AND-004 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO; criterio de pruebas pendiente de validación del adaptador real.
- Aplicación: Además de reintentos y fallos, probar dos comandos distintos que compiten por la misma revisión: exactamente uno confirma, el otro rechaza sin efectos; ensayo de dos pestañas cuando exista almacenamiento real. No confundir CAS síncrono en memoria con aislamiento y durabilidad reales.
- Evidencia: [PR #5 v0.2](https://github.com/faustobiancotto10/URBA-Manager/pull/5#pullrequestreview-6387354908), [prototipo PR #6](https://github.com/faustobiancotto10/URBA-Manager/blob/b9bf0ec726480edfba21ad44745e1c1fdf98c0a3/prototypes/a1/runtime.test.mjs).
- Límite: el prototipo ejecuta una carrera de lecturas obsoletas en memoria, no dos procesos, ni fallo de disco, ni persistencia del navegador. No se certifica atomicidad real.
- Revisión: Corcho, lote R000-2.


---

# Durable role learnings — Javi

## DL-JAV-001 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO (guía de trabajo del piloto, no QA ni arquitectura aprobada).
- Aplicación: Comprobar por separado compatibilidad de combinación exacta, CI, revisión autenticada, autorización y aptitud productiva. No integrar únicamente por CI verde.
- Evidencia: [handoff o mandato](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798281318)
- Límite: Checklist documental; integración no ejecutada.
- Revisión: Corcho, consolidación inicial R000. Si nueva evidencia contradice la lección, proponer revisión en issue #2; conservar historial Git.


---

# Durable role learnings — Bottino

## DL-BOT-001 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO (guía de trabajo del piloto, no QA ni arquitectura aprobada).
- Aplicación: Fixture publicado no equivale a reglamento ni resultado. Versionar reglas por edición, distinguir origen del calendario del universo, y representar Bye sin partido ni puntos.
- Evidencia: [handoff o mandato](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798381354)
- Límite: Investigación documental; reglas 2027 pendientes.
- Revisión: Corcho, consolidación inicial R000. Si nueva evidencia contradice la lección, proponer revisión en issue #2; conservar historial Git.


---

# Durable role learnings — Lipo

## DL-LIP-001 — 2026-12-17
- Estado: CONSOLIDATED_BY_CORCHO (guía de trabajo del piloto, no QA ni arquitectura aprobada).
- Aplicación: Separar prueba de pertenencia a rama, identidad autenticada y protección servidor. Si rulesets no son comprobables, informar bloqueo y mantener revisión manual sin prometer exclusividad.
- Evidencia: [handoff o mandato](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798410536)
- Límite: 28 pruebas reportadas y CI verificada; fencing y segunda cuenta pendientes.
- Revisión: Corcho, consolidación inicial R000. Si nueva evidencia contradice la lección, proponer revisión en issue #2; conservar historial Git.


## COR-016 — 2026-12-19
Una identidad portable y un único escritor activo; persistir contexto y estado en Git, no depender de memoria de chat ni de un modelo. Decisión solicitada por operador; portabilidad entre proveedores aún no probada.


## Corcho — continuidad de carrera y publicación web

- El club gestionado nace en la partida nueva. En partidas anteriores queda fijado mediante una operación reproducible que conserva los resultados y el historial.
- La interfaz consume proyecciones verificadas. La repetición utiliza posición longitudinal y eventos del motor; las estadísticas no se derivan de animaciones.
- El artefacto de Pages se sirve como JavaScript empaquetado. Comprobar el artefacto en Chromium y el sitio público: un despliegue verde por sí solo no detecta una pantalla en blanco.

- La primera proyección de disponibilidad muestra límites de práctica por estudio o trabajo desde las reglas del ciclo de jugadores. F01 distingue esta disponibilidad de salarios y pases profesionales.
- Los nombres del JavaScript y CSS publicados incluyen la revisión. Esto evita reutilizar código o estilos de una versión anterior después de cargar el HTML nuevo en Pages.

- En Top 14, la fecha lógica deriva del día real del fixture. No se debe forzar una progresión semanal continua: el fixture publicado incluye recesos. La repetición táctica reconstruye apoyo y dibujo desde eventos confirmados, sin atribuir el movimiento ilustrativo a datos reales.

V11 · Para navegar por grabaciones usar el tick local de cada mitad. El reloj de juego se puede detener y dos segmentos comparten una muestra. Mantener la cinta fuera del estado canónico y contrastar las huellas de entrada y log antes de reutilizarla.

2026-12-22 · Perfil de carrera en Node 24.24. La serialización canónica y structuredClone dominan el ciclo rápido. El historial de años ya cerrados solo se consulta en NEXT_SEASON y en la proyección. La identidad en caché de un calendario solo es válida para las ediciones inmutables construidas por el catálogo. Volver a validar todo objeto deserializado. Comparar con diagnostics/perf-career.mjs, separado del coste de IndexedDB.

2026-12-22 · Rendimiento móvil. Conservar las coordenadas del destino antes de mover a cualquiera. Reutilizar la referencia si no cambia Y alteró los partidos 52, 63 y 91 del lote perf-xv. El caso 52 divergió en el pase 2781. En WebKit el viewport puede terminar de cambiar después de resize. Actualizar el canvas también al observar el tamaño final con el partido pausado. El Worker usa una entrada versionada separada porque WebKit descargaba dos veces la IIFE aun con max-age=600. No inferir la RAM total del heap de la ventana.
