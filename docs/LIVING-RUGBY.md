# Living Rugby · bitácora y guía de continuidad

31/12/2026. Base verificada en origin/corcho/playable-consolidation, b59f975 (PR 63). Rama de trabajo corcho/living-rugby. **No desplegar avances parciales.** Consultar primero el último bloque de este documento y STATE.md, comparar con git log y el estado real de Actions.

## Fase 0 · auditoría

- XV16b. match/spatial, contact y world controlan movimientos, impactos, posesión y límites. match-motion interpola las cintas y agrega oficiales. replay indexa muestras y tantos. pitch aplica encuadre, acciones y animación. Conservar esa frontera, sin consumir azar de partido.
- athlete ya resuelve pies, brazos, postura, grip, impacto y hombros de la ronda. DIRECT, HIPS, BOTH, RAISE, HEAD, SHIRT, LOOK y CALL existen. La arenga usa un seno de 4,3 rad/s y anula los gestos de escucha. Las vinchas son el cuarto peinado de cuatro y la barba está ligada al tercero. Hay cinco tonos elegidos por módulo. Conservar todos, independizar los rasgos y separar gesto de indumentaria.
- ground cachea césped, bancos y seis filas. Mezcla visitantes al azar. club/support calcula una única puerta previa que se congela en confirmed y alimenta gameCash. Conservar ese origen y las cintas antiguas. club/press ya clasifica clásicos. No hay una fase final jugable en este calendario.
- life contiene motivación, liderazgo, capitán y vice. staff contiene adultos simulados. La interfaz desk/camp/community se reconstruye con cada acción. Identidad por ID, miniaturas acotadas, editor antes de crear y en preferencias. Guardar por transición de career, conservar al renovar. Nunca deducir rostros por nombre.
- evolution y finances parten de 35 para todos. STARTER y COMMUNITY explican un salto de 11 para el usuario, mientras los rivales sólo varían cada cuatro partidos. nextMembership acelera sobre 45. No trasladar valores altos a esa curva sin recalibrar. Usar adopción por revisión como pressFrom con proyección, confirmación y verificación iguales.

## Referencia reproducible

Desde prototypes/a1 con Node 22.16, Playwright y CHROME_BIN, correr node --experimental-strip-types diagnostics/graphics.cjs /tmp/base pair-coached 16b. Para comparar, fijar clientWidth y clientHeight a 852 y 393 (el CSP del servidor rechaza estilo inline), DPR 2, tomar performance.now antes y después de dibujar cada secuencia, dividir por número de muestras. Base de 19 secuencias en Chromium headless, mediana 0,83 ms por llamada de dibujo, sin lectura PNG ni espera de GPU. Es una microprueba, no FPS de teléfono.

## Punto de reanudación A

Auditoría y referencia listas. Próximo paso: reputación y puerta versionadas, identidades, retratos y DT, gestos, público, sonido, pruebas, revisión visual y PR. Verificar primero si ya hay avances posteriores en la rama. Sin cambios productivos aún.

## Punto B · versión jugable sobre XV16b

Se mantiene el partido y su pista original. Se adelantó el cálculo de reputación y puerta para poder probar la economía y la migración antes de conectar los efectos. La cámara, los gestos y los sonidos son consumidores del partido. No escriben eventos ni alteran decisiones, tiempos, posiciones, agarres o resultados. Ver también [investigación de tribunas](TRIBUNAS.md).

### Reputación y asistencia

En club/evolution.mjs la base se calcula una vez. A 42 se suman 23 × log(1+títulos)/log(34), hasta 18 por raíz cuadrada de socios respecto de 13.000, cinco veces urbaRating con resultados de 2024 a 2026 ponderados por año y categoría, y 0,65 por punto de general respecto de 85. Redondeo entre 25 y 94. No son rankings oficiales. Ejemplos iniciales del modelo son CASI 94, SIC 90 y San Cirano 38. La ficha de socios del club muestra la base y los títulos. Los resultados siguen moviendo la reputación cada cuatro fechas frente a la expectativa de rendimiento. La reputación de gestión sigue en finances.reputation para el dueño.

La adopción finances.livingFrom transforma sólo el progreso respecto de 35 en una fracción del recorrido hacia 100 o 0. El valor 100 sigue en 100. Se conservan padrón y caja. El crecimiento parte de la nueva base propia en vez de acelerar en 45 para todos. Se conserva el mismo techo de 18.000 para todos. El cambio sólo se fija al guardar un comando. Usar el mismo modelo al leer, proyectar y jugar, y reproducir sin él los comandos históricos anteriores a la adopción.

club/support.mjs usa posiciones aproximadas de referencia, no rutas reales. A 85 km la demanda visitante se reduce a la mitad. Convocatoria por socios, permanencia del padrón, reputación, racha y clasificación aproximada por victorias y empates, sin bonus. Hora, lluvia simulada por fixture, clásico y demanda por sector se aplican antes del aforo. Capacidad y distancias son parámetros de diseño. Las finales y sedes neutrales son escenarios de prueba disponibles con stage FINAL y neutral, sin inventar instancias del torneo. No hay mayoría local obligatoria. Se guarda local + visitors + other en confirmed, usado por HUD, informe, sponsor y liquidación. La ocupación de la tribuna es una representación agrupada de ese total, no una persona por píxel.

### Identidad y presentación

club/identity.mjs separa los sorteos de color, rostro, corte, barba y equipo por ID y rasgo. Los retratos son ilustraciones ficticias, también junto a nombres del catálogo. La cara no usa puesto, nombre, club o conducta. El equipo sí puede variar según la función. El motor mantiene la complexión de buildTraits. Los retratos SVG se reutilizan en una caché de hasta 256 entradas. Plantel, ficha, club rival, juveniles, táctica, asistencia, Vestuario, prensa individual, comparación de cambios y staff usan el mismo generador.

Nueva partida → Personalizá tu DT. La vista previa usa los colores del club y permite indicar nombre, apellido, piel, ojos, pelo, corte, barba, cara, ropa y combinación de colores. Configuración → Guardar DT funciona también al cargar una carrera. El comando LIFE director valida campos y rangos antes de persistir en cycle.life. Se conserva al pasar de temporada. El DT se reconoce en Inicio, cortes de resultado y zona técnica. El staff usa el ID del asistente de forwards donde está asignado. Rival generado por club.

### Catálogo y prioridades

- Se mantienen carrera y apoyos de pies, pase, recepción, patada, contacto, apoyo de try, scrum, lineout, disputa aérea, arbitraje, sorteo, tarjetas y llamadas del punto A.
- body-language.mjs calcula carácter, mano preferida y tiempos. El liderazgo y el ánimo disponibles modulan el gesto. Cada familia tiene orden determinista sin repetir hasta agotar el grupo. Se reconstruye el momento por tiempo de juego y marcador acumulado, sin anticipar el resultado ni guardar un generador de animación.
- athlete.mjs resuelve NOD, CLAP, MOUTH, PUMP, COUNT, SETTLE, CROSS y REST. El capitán alterna consignas con un segundo orador y una salida común. Los demás asienten, responden, ajustan el bucal o escuchan. Se afloja sólo el brazo que gesticula. La ronda usa vecinos ya reunidos y mantiene a los dos tapadores en la línea. Hay señales por puesto, frustración, descanso y festejo condicionado al tanteador. El saludo de manos entre anotador y compañero sólo intenta contacto si la pista los acerca y ambos tienen las manos disponibles.
- touchline.mjs integra los bancos, el paseo de los técnicos, indicaciones, respuestas a cambios y gestos de aliento. El plano de banco ocurre durante una conversión antes de la ronda. Nunca se agrega tiempo al partido. Se puede elegir cancha completa, reducir movimiento o desactivar planos en Configuración. Las tribunas usan sectores, banderas, franjas, carteles y papelitos contextuales. La distancia y Ahorro de batería recortan los detalles.
- ambience.mjs sintetiza ruido de tribuna y golpes filtrados. El volumen responde por lado a la asistencia y los sucesos ya ocurridos. Sonido apagado de fábrica, con interruptor y dos controles independientes. No hay música ni muestras externas.

### Reproducción y evidencias

Desde prototypes/a1 con Node 22.16, dependencias del proyecto y Chromium 131 en CHROME_BIN. Ejecutar npm run check y los cuatro browser-check del workflow. Con Playwright, ejecutar node --experimental-strip-types diagnostics/living.cjs y node --experimental-strip-types diagnostics/graphics.cjs /tmp/frames pair-coached 16b. El primero admite URBA_URL para verificar Pages. El segundo fija 1.730 personas sólo para comparación gráfica.

[Antes](living/initial.jpg) · [Después](living/final.jpg) · [Editor y plantel](living/editor.jpg). Misma semilla de SIC contra Regatas. En orden, cancha entera, banco, dos tiempos de arenga, preparación y carga.

Microprueba nueva del punto B. Misma versión del diagnóstico en ambas ramas, omitiendo las aserciones de planos nuevos en la base. Ventana de 852 × 393 con DPR 2. Veinte secuencias, calentamiento, dos pasadas y lectura de un píxel antes de detener el reloj, sin exportar PNG dentro de la medición. Mediana de la media de cada secuencia, en ms por muestra.

| Revisión | Mediana | Cancha entera |
|---|---:|---:|
| b59f975 con cronómetro nuevo | 1,30 | 1,36 |
| Primer encuadre más abierto | 1,48 | 10,73 |
| Encuadre corregido y detalle por distancia | 1,47 | 1,68 |

La mediana final es 0,17 ms mayor. No comparar con el punto A, que no forzaba la lectura. El peor promedio final fue 4,65 ms. No equivale a FPS reales. Chromium sin interfaz, sin mediciones en un teléfono físico. 335 pruebas de Node, 11 recorridos de UI, 13 de persistencia, 5 de integración y 10 de carrera en la validación local. Se volvió a ejecutar la prueba de dos temporadas con DT y lectura fría. living.test.mjs cubre la separación de sectores, tarjetas, try ajustado, goleada, clásico, cercanía, clima, sede neutral, caja, reputación, apariencia y variedad. En 1.000 IDs sintéticos hubo 137 cascos como segunda línea y 21 como wing, y 623 combinaciones de tono, pelo, corte, barba y cara.

### Continuidad y límites · siguiente bloque

1. Confirmar SHA de Pages y resultado del workflow en el PR de corcho/living-rugby. Probar en iPhone físico, especialmente audio tras suspender, consumo a 8× y selector del editor. Antes de ampliar el motor, grabar segmentos completos de cambios y entretiempo y medir FPS y memoria de sesiones largas. Los montajes actuales son secuencias de fotogramas.
2. Ampliar interacciones a saludos entre técnicos, ingreso y recepción física de sustituidos, charla colectiva de entretiempo, abrazos de festejo y reconocimiento al asistidor. No trasladar personajes fuera de su pista. El saludo actual depende de proximidad, sin dirigir recorridos. Faltan escenas de debut y despedida y cambios faciales por edad. No hay editor corporal.
3. Contrastar nombres pendientes y banderas con material adicional antes de sumar tifos, instrumentos o llamados específicos por tribuna. Mejorar el ambiente sintetizado, aún sin vientos ni aplausos individuales. Validar en partido completo el efecto de la forma sobre socios tras varias temporadas, en especial si la reputación llega al máximo por decisiones de club.
4. Sólo si se agrega esa competición, conectar aforos de finales, reparto de entradas, motivación y escenas de título, ascenso y descenso a partidos reales del calendario. No tratar una fecha 26 como final. El test de final neutral comprueba el modelo de convocatoria, no un torneo de playoffs.
