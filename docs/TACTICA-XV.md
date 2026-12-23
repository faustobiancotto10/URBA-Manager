# Sistema táctico XV · continuidad

Rama corcho/sistema-tactico-xv sobre 79e6ac1a8c38, jugable del PR 41. Ver TACTICA-PROYECTO.txt para la extracción del PDF del usuario. Usar el último HEAD remoto de esta rama y git log, consultar este archivo antes de editar. No reiniciar sobre main.

## Auditoría de la base

En prototypes/a1, career/career.mjs valida PLAY y TRAIN, reconstruye el diario y vuelve a simular al faltar cinta. players/cycle.mjs prepara el XV. match/engine.mjs firma cinco valores de táctica. match/spatial.mjs usa decisiones contextuales V13. El visor en playable/app.mjs anticipa el partido, vuelve a calcular al cambiar jugadores y al confirmar. El panel Plan en playable/desk.mjs solo describe una plantilla. Mantener exactamente las entradas antiguas cuando falte la nueva táctica.

## Alcance pendiente al iniciar

1. Motor y versión de tres planes, zonas, roles, estructuras, defensa, pie y formaciones. Probar causalidad con iguales semillas.
2. Diario, familiaridad por sesiones, IA y reanudación en vivo sin cambiar el pasado.
3. Pantalla horizontal, pizarra con variantes y abortos, informes y métricas.
4. Regresión, CI y publicación comprobada. xP queda como investigación según el PDF.

Referencia de control en Chromium con la semilla de diagnostics/live-broadcast.cjs sin táctica avanzada, Belgrano 56–12 San Cirano. En prototypes/a1 usar Node 22.16, npm run check y los cuatro browser-check.mjs de playable, persistence, integration y career. No inferir éxito de CI por la presencia del commit.

## Avance 1 · Contrato

match/strategy.mjs y strategy.test.mjs definen tres planes, selección situacional, prácticas, roles y órdenes de banco por período y tick. Aún falta conectarlos al motor, diario e interfaz. La ruta sin libro debe seguir siendo idéntica. La referencia de 100 partidos se obtiene con diagnostics/perf-xv.mjs en la base 79e6ac1.

## Avance 2 · Simulación

Se conectaron las órdenes al XV consolidado, incluidas las formas de ataque, persecución, lecturas por fase, alternativas de pizarra y registro de entregas. Ejecutar node diagnostics/strategy.mjs 0 1 100 desde prototypes/a1. Primer par completado antes del ajuste de persecución. Falta comprobar la serie completa e integrar la carrera y la pantalla.

## Avance 3 · Diario y reproducción

COACH guarda tres planes o los desactiva. TRAIN admite un foco táctico por sesión y calcula los minutos efectivos. PLAY conserva las órdenes por período y tick, el plan rival y las decisiones. El test de carrera con San Cirano verificó el diario al borrar el libro después del partido. En la primera comparación sin libro coincidieron los 100 registros y las cuatro cintas de perf-xv. La serie avanzada detectó dos fallos. Se restringió el box kick al 9 y se consume el derecho de lanzamiento al validar el envío de lineout, incluso si el saltador pierde la recepción (caso 14). Corregido el origen del tap. Repetir las dos series en el cierre. Siguiente paso, interfaz y prueba del banco en navegador.

## Avance 4 · Interfaz y banco

Táctica → Sistema → Activar planes. Cada plan tiene una jugada editable. El plan base recibe el módulo elegido en Entrenamiento. El panel Plan del vivo permite pedir A/B/C. El panel Rival separa observaciones, lectura y consejo. En Chromium 852×393, diagnostics/live-broadcast.cjs --coach activó una ruta de ruck, entrenó, cambió a B al descanso y guardó 64–14 con 12 repeticiones, sin rebobinado. La serie avanzada ya completó 50 pares, 14.421 pases y 1.710 patadas del local expansivo frente a 8.054 y 2.471 del territorial. Quedan analítica, ajustes individuales en vivo, validación final y CI.

## Avance 5 · Ajustes en juego

Las órdenes admiten un cuarto valor opcional, el plan ajustado solo para el partido. El banco revisa que coincidan los eventos vistos. Se agregaron levantadores, salida de maul, patada a disputar de backs y distinción pase enviado / recibido. Seis pruebas de estrategia pasaron. El diagnóstico ampliado cambió amplitud en juego y plan en el entretiempo, confirmó 53–32 en el archivo y 13 repeticiones. Las series del avance 4 son intermedias. Recalcular con la versión final.

## Avance 6 · Análisis y evidencia reproducible

Al finalizar, Datos muestra mapas de acarreos, zonas de lineout, pérdidas, infracciones, velocidades de ruck por período, quiebres a favor y en contra, recepciones y abortos de jugadas y posición media de cada puesto. Desde el archivo se abre el clip de cada try disponible. Comprobados dos mapas, orden de banco y salto al clip con retorno al marcador en Chromium. El cuerpo técnico prioriza un área en Familiaridad. La continuidad se calcula por repetición de titulares en dos fechas con asistencia. El rival selecciona roles según sus jugadores. Revalidar en el candidato final.

### Referencia de motor

En prototypes/a1 con Node 22.16.0 y NODE_OPTIONS=--experimental-strip-types, ejecutar node diagnostics/perf-xv.mjs 0 1 100 sobre 79e6ac1 y sobre la rama de trabajo. Para los planes usar node diagnostics/strategy.mjs 0 1 100. Los tres argumentos son inicio, paso y límite. Se ejecutaron cuatro procesos con inicios 0 a 3 y paso 4. Ordenar por i. Guardados los resultados en docs/validacion/xv-{control,sin-planes,planes}.jsonl. Las duraciones se solaparon con otras tareas y no sirven para comparar rendimiento. Node 24.24 y 22.16 dieron resultados distintos incluso en el control. Mantener el mismo runtime.

100/100 iguales sin activar planes en marcador, eventos, resumen, minutos y destacados (hash full) y 4/4 cintas. Planes, 50 pares con 6 cruces, misma semilla, mismo visitante, local expansivo o territorial. El visitante recibe B al descanso. El local usa cuatro estructuras y nueve preferencias de pie según el par. Resultado del motor de d09b936, sin depender del staff ni del selector de IA de carrera.

| Local | Pases | KICK + BOX_KICK | Llamadas | Enviadas | Recibidas |
|---|---:|---:|---:|---:|---:|
| Expansivo | 13903 | 1809 | 9536 | 3520 | 3361 |
| Territorial | 8795 | 2427 | 8614 | 2473 | 2380 |

Más pases expansivos en 46/50 pares y más patadas territoriales en 49/50. Incluye reinicios registrados como KICK. Una llamada indica la intención al organizarse, antes de evaluar la presión. La muestra mide causalidad conjunta, sin validar frecuencia real de URBA ni cada control por separado.
