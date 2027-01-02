# Punto de reanudación: demo Top 14

Rama `corcho/playable-consolidation`, [PR #24](https://github.com/faustobiancotto10/URBA-Manager/pull/24). [Jugar en Pages](https://faustobiancotto10.github.io/URBA-Manager/playable/). Para identificar la versión servida, cotejar el meta `urba-build` con el último despliegue exitoso.

## Implementado

- Las nuevas partidas usan el Top 14 URBA 2027. Los 14 clubes y las 26 fechas regulares provienen del fixture oficial. Los guardados clásicos se pueden abrir por nombre.
- Partido del club gestionado con eventos y XV editable. Los otros seis encuentros de cada fecha usan simulación resumida reproducible, sin inventar actas de partido.
- Para la tabla de la demo, bonos de la referencia URBA 2026 y desempate simplificado. No presentar estos criterios como reglamento 2027 verificado.
- Repetición táctica con los dos XV numerados, suplencias, pelota, pases al trío o hacia la punta, evasión, tackle, pérdida de posesión, tries y patadas a los palos. X proviene del motor; ancho y apoyo son una reconstrucción visual.
- Escudos enlazados a las fichas públicas de URBA. Las 14 URLs respondieron con una imagen en la comprobación. Las camisetas son esquemáticas. La alternativa de Biei usa la foto aportada al proyecto como referencia de los colores, el cuello y la trama. La alternativa blanca con V de CUBA está identificada como histórica y enlaza a [la ficha publicada por Delta](https://www.deltarugbyclub.com/team/c-u-b-a-b/).
- Planteles de 23 por club. Hay 34 identidades adultas documentadas, con al menos una en cada uno de los 14 clubes. Cada ficha guarda la formación de 2026 y una fuente independiente que acredita adultez o trayectoria. Los nombres restantes y todos los atributos deportivos se simulan. La selección y los atributos del guardado siguen usando los mismos IDs.
- El servidor de pruebas nativas incluye las dependencias del catálogo y los bonos. La reapertura evita serializar el historial entero por cada comando que reproduce. Verifica el guardado y reconstruye todo el historial desde el comienzo cuando no hay una copia ya verificada en memoria.

## Valoraciones y gestión formativa

- Se consultaron 150 tablas públicas del archivo URBA. La muestra incluida en `prototypes/a1/competition/urba-results-2024-26.mjs` contiene 560 filas agregadas de equipos en 101 tablas, sin plantillas ni nombres de menores. Las fuentes se pueden abrir desde Club y Juveniles. Ejemplos: [Top 12 2024](https://urba.org.ar/fixture?id=202401&year=2024&view=positions), [Top 12 2025](https://urba.org.ar/fixture?id=2025001&year=2025&view=positions), [Top 14 2026](https://urba.org.ar/fixture?id=2025176&year=2026&view=positions), [Primera A 2026](https://urba.org.ar/fixture?id=2025177&year=2026&view=positions) y [segunda rueda juvenil 2026](https://urba.org.ar/noticias/fixtures-de-los-torneos-de-divisiones-juveniles-temporada-2026).
- Cada fila conserva temporada, ID de campeonato, ajuste del nivel, puesto, PJ, PG, PE, PF y PC. En juveniles también lleva letra. `urba-ratings.mjs` combina proporción de triunfos y empates, diferencia media de tantos acotada y ajuste por competencia, con pesos recientes 1:2:3. Las diferencias de nivel son supuestos de diseño. Las tablas juveniles se toman de la segunda rueda. Primera cubre a los 14 clubes. La muestra juvenil de URBA cubre a 13. La [Copa UCEL de URR](https://urr.org.ar/resultados-juveniles-copa-ucel/) confirma la competencia de Atlético del Rosario fuera de la URBA. Falta una serie de tablas 2024–2026 comparable y por eso se usa un índice provisional neutro.
- En M15–M17, la profundidad se basa en el máximo de equipos encontrados por categoría en las tres temporadas, acotado a dos a cuatro en esta demo. M19 simula A, B y C en los 14 clubes. La política de capacidad fuera de Top 14 contempla dos equipos en divisiones inferiores y uno en Desarrollo, sin incorporar esas ligas a la carrera. Los juveniles del universo tienen nombres ficticios y sus tablas se simulan. Resultados se aplica a la preparación competitiva; Desarrollo da más crecimiento técnico.
- La economía simula un presupuesto del área de rugby amateur en ARS con una escala fija de 100.000 por unidad del registro de la partida. La [referencia de aranceles del CASI](https://www.casi.org.ar/tarifas/) informa la magnitud aproximada de los aportes por jugador. La caja, el patrocinio y los gastos son supuestos del juego. Las cifras son nominales. Las nóminas y el inventario reales de Staff e Instalaciones siguen pendientes.
- `urba-top14-2027-rated-v1` incorpora las valoraciones de Primera a nuevas partidas. El catálogo anterior sigue disponible para reconstruir guardados. `rugby-phases-v3` se registra por partido y agrega escapadas. Los destacados conservan los tries y penales a los palos, y seleccionan los quiebres más largos y recuperaciones cerca del ingoal a partir del registro confirmado. El apoyo lateral y la animación siguen siendo aproximaciones visuales.

## Centro de partido

Los clips se eligen de los eventos confirmados. Tienen un reloj propio y muestran el tiempo del partido como referencia. Entre los destacados están los tries, penales, quiebres, tríos, ataques de backs, descargas, tackles positivos y recuperaciones. La pantalla usa muestreo a 30 Hz y anima con el reloj del navegador. La posición y la velocidad de cada jugador persisten entre acciones del mismo clip. Fuera de él, las estadísticas y el resultado se consultan directamente.

Las trayectorias se reconstruyen en `prototypes/a1/playable/match-motion.mjs`. El juego toma del motor el orden, el equipo, los actores, la posesión, el avance y el resultado. El movimiento lateral, los apoyos y la duración de cada acción se representan en la interfaz. Una pérdida en el ruck puede mostrarse como pesca ilustrada. El registro actual identifica la recuperación en el contacto y aún no detalla la técnica. Las referencias de diseño son [los tríos de forwards de World Rugby](https://www.world.rugby/news/483679/attacking-structure-how-pods-gain-the-hard-yards), [la entrada al breakdown](https://passport.world.rugby/injury-prevention-and-risk-management/breakdown-ready/breakdown-laws-dos-and-donts/) y [el pase por detrás en el 1-3-3-1](https://www.rugbycoachweekly.net/tactics/attack-tactics/the-1-3-3-1-attacking-framework).

## Próximos pasos

1. Seguir completando planteles cuando existan formaciones recientes y evidencia de adultez. Guardar solo nombre, club, puesto y fuentes.
2. Incorporar semifinales y final cuando se pueda verificar el reglamento y el desempate de 2027. [URBA publicó el fixture de División Superior](https://urba.org.ar/noticias/fechas-de-inicio-de-los-torneos-2027-de-division-superior-y-divisiones-juveniles). Hasta contar con el reglamento, la carrera termina con la tabla regular.
3. Incorporar tablas oficiales de URR para Atlético del Rosario y medir equilibrio de los nuevos resultados juveniles y de Primera durante 26 fechas.
4. Confirmar la vigencia en el torneo 2027 de las alternativas de Buenos Aires CRC y CUBA. Para distribuir archivos oficiales de imágenes, primero hace falta autorización de sus titulares.

## Verificación

Desde `prototypes/a1`, ejecutar `npm run check` y `CHROME_BIN=/ruta/a/chromium node playable/browser-check.mjs`. La suite de interfaz cubre la carrera clásica entera y la primera fecha del Top 14, con sus siete resultados, la repetición y la reapertura en la fecha 2.

Para reproducir la reapertura tras las 26 fechas, ejecutar `URBA_TOP14_LONG=1 CHROME_BIN=/ruta/a/chromium node career/browser-check.mjs`. El caso genera 130 comandos aceptados, guarda la partida final en IndexedDB, reinicia Chromium y comprueba los 182 resultados, 26 con acta completa y 156 resumidos. La repetición completa de clics se prueba en la primera fecha.

En el entorno de desarrollo, Node 22.16.0 reconstruyó el mismo guardado de 12,8 MB en 30,4 s antes del cambio y en 10,2 s después. La reapertura con Chromium 159 en un perfil reiniciado tardó entre 6,0 y 7,7 s para su partida de 12,9 MB. Son mediciones puntuales y el costo en Safari/iPhone sigue pendiente.
