# Primera XV · V11

Rama corcho/xv-v11 sobre 1323c0b, destino corcho/playable-consolidation. V10 sigue vigente hasta validar V11. Trabajar desde prototypes/a1. No cambiar el catálogo histórico de movimientos ni los partidos confirmados.

## Primer corte

- match/duels, stride y spatial separan lectura de coberturas, selección y esfuerzo. Posición frontal y centro bajo durante el apoyo en playable/athlete y pitch. Se revisaron la foto y tres grabaciones privadas. No subir referencias.
- match/continuity reserva anchura y escalona la segunda línea. La carrera libre anula la combinación. Scrum y lineout esperan llegada al puesto y orden en lugar de sumar 42 o 18 segundos.
- node --test duels.test.mjs pasó 3 casos, incluido el hash archivado V10. node diagnostics/xv10.mjs 11 1 completó cuatro partidos con 23 tries y 23 conversiones intentadas, 566 de 781 pases a forwards con ambos apoyos, 24 aislados. Problemas del primer corte — 1608 tackles, 96 retenciones, sin goose en esta muestra. Revisar ventana de cierre y espacio real de escape antes de activar.

## Continuar

1. Corregir selección de recursos en velocidad. Resolver contacto orientado, segundo defensor, handoff, topete y descarga dentro del empuje. Conservar validación independiente de eventos y capturas.
2. Oclusión por profundidad, gesto y giro del pase, colisiones, pie de pateo, opciones de lineout y timings. Revisar offside y forward por dirección de brazos.
3. Repeticiones sobre muestras sin volver a decidir. Sustituciones en interrupciones. No activar roja de 20 sin fuente específica de competición.
4. Revisar persistencia local IndexedDB, selector de partidas sin ID, protección de revisiones, carga y preparación.
5. Probar cámara normal y acelerada en Chromium, comparar semillas, correr npm run check y controles de navegador. Activar V11 en playable/app y browser-check solo después de las pruebas de motor. Verificar CI del SHA exacto, PR a publicación y etiqueta urba-build de Pages.

## Segundo corte

- match/spatial conserva el vector relativo de entrada, empuje y asistencia con segundo tackleador. Se reevalúa el apoyo para soltar en el contacto. Handoff con brazo opuesto a la pelota y cuatro desenlaces en duels. El registro de carrera lleva los datos al visor. Altura según tiempo de vuelo para pases, costura giratoria y orden de dibujo por profundidad.
- Ejecutar node diagnostics/duels.mjs 2 /tmp/clips11.json. Muestra intermedia de ocho partidos con 113 descargas, 56 handoffs limpios, 68 parciales, 45 demoras y 69 fallos. Hubo seis goose y ningún doble. Demasiada participación de segundos tackleadores y demasiado juego efectivo. Chromium a 960 × 540 mostró la flexión, salto y pelota tapada en scrum, también aglomeraciones y poca lectura de algunas ayudas.
- Corrección posterior para recibir kicks por carriles estables y atribuir dominio por desplazamiento real. Repetir métricas en el candidato. No se ha activado V11 en la interfaz.

## Guardados y previa

- Selector local de carreras existentes sin migración destructiva. El identificador no era una llave remota. Los datos viven en IndexedDB del perfil y origen. No hay sincronización entre equipos. La fecha de último guardado es auxiliar en localStorage, sin fecha inventada para carreras antiguas.
- Chromium 143 · dos altas sin ID (San Cirano e Hindú), guardado manual, entrenamiento desde otra pestaña, eliminación obsoleta rechazada, eliminación actual confirmada, recarga y apertura de la otra carrera. Cero excepciones. Se ocultó la recuperación durante escrituras en curso.
- IMPORTANTE usar Node 22.16.0 como Actions. Se reprodujo la diferencia previa de hashes en la propia base 1323c0b con Node 24.24.0 y el fallo de su ensayo de doble cambio. El hash fijado en duels.test proviene de la base intacta con Node 22.16.0. Verificar portabilidad numérica entre versiones de V8 aparte.

## Repeticiones y activación en la rama

Nuevos partidos de Primera con DUELS. La selección de jugadas recorre los mismos segmentos capturados al confirmar el partido. Se indexa por tick de cada período incluso con el reloj detenido. Ventana de hasta 18 segundos de construcción, botón de 10 s atrás, pausa, ritmo y retorno al punto anterior. La sesión conserva la última cinta en memoria. Al recargar o abrir otra fecha se reconstruye una vez con el método histórico y se cotejan los hashes. No hay archivo persistente de los fotogramas todavía.

Ocho partidos en Node 22.16.0 con diagnostics/duels.mjs 2 dieron 49 tries, 87 descargas, 45 handoffs limpios y 64 fallidos, 122 sidesteps, 4 goose, 7 entradas y salidas en cada sentido, 13 frenadas. El doble cambio está disponible en caso controlado de cinco estrellas pero ausente en esa muestra. Los 1717 segundos defensores sobre 3063 contactos indican que hay que revisar la frecuencia y el espacio para sumarse. La cámara habitual aún superpone cuerpos en la segunda ayuda.

### Evidencia del candidato 9c98754

Secuencias de simulación capturadas en Chromium 143 a cámara automática. Tres segundos a 12 cuadros por segundo, reducidos de 960 × 540 a 640 × 360. El muestreo de la grabación limita la fluidez. El contacto con dos defensores puede ocultar la descarga. Revisar separación y perfil de la cámara.

[Sidestep](xv/v11-SIDE_STEP.webp) · [Goose step](xv/v11-GOOSE_STEP.webp) · [Tackle con retroceso](xv/v11-DRIVEN_BACK.webp) · [Handoff](xv/v11-CLEAR.webp) · [Descarga en caída](xv/v11-FALL.webp)

## Formación y banco

- match/set-play propone 5 o 7 participantes con plantel completo, salto adelante, centro o fondo y defensa de salto o maul. Los levantadores dependen de la elección. La respuesta a la amenaza de maul cambia la resistencia inicial. La calidad usa altura, equilibrio, pase, coordinación y potencia estimados. Faltan lanzamientos torcidos y variantes de recepción imperfecta. Corregido un rechazo SPATIAL_EVENT_SCOPE al poder haber seis actores de maul. El límite de cinco sigue vigente para los demás eventos.
- Trayectoria de carrera y golpeo según el eje del objetivo y pie dominante. Si no hay dato se estima por identidad, sin atribuir un pie verificado a jugadores reales. Revisar vista lateral y oclusión de postes. Se condicionó la ayuda en contacto a la disponibilidad del hombro y la cobertura exterior.
- En Táctica se programan ingresos a partir del entretiempo por suplente habilitado. Si hay una elección manual los demás quedan en reserva, salvo restricciones de carga. Volver a automático restaura la decisión de plantilla por puesto, carga y rendimiento estimado. Los cambios se aplican en interrupciones y aparecen en el informe. Falta decisión en vivo, protocolo temporal e ingreso caminando. La carrera confirma el resultado antes de reproducir. No editar resultados confirmados.
- [Ley 3](https://passport.world.rugby/es/leyes-del-juego/leyes-por-numero/3-el-equipo/) y [Ley 18](https://passport.world.rugby/es/leyes-del-juego/leyes-por-numero/18-touch-tiro-rapido-y-lineout/). Faltan disposiciones de Primera URBA 2027 verificadas sobre reemplazos y la modalidad de roja. No inferir la regla de élite.
- Si se agrega un módulo a la UI, incluirlo también en playable/server.mjs. Se aisló y repitió en Chromium el escenario de respuesta perdida con dos pestañas tras esa corrección. Los tests que leen archivos de un directorio en edición no sustituyen a Actions sobre el SHA final.
