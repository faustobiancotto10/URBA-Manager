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
