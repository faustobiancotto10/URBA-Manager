# Transmisión continua · 02/01/2027

Rama `corcho/transmision-continua` sobre `fdd9276`. [Sonido y cámaras](docs/GRITOS.md#transmisión-continua). El murmullo acompaña la rotación de cantos. Hay diez efectos nuevos y filtro de tackles según el tramo. Los planos y la repetición automática ceden ante la siguiente jugada. Verificado en Chromium móvil simulado. Falta escuchar en un teléfono físico.

# Reacciones de tribuna · 02/01/2027

Rama `corcho/tribuna-reacciones` sobre `a2f7ec0`. [Prueba de audio y planos](docs/GRITOS.md#reacciones-de-tribuna). Se agregaron seis efectos, festejos del anotador y planos de 50:22, conversión y penal convertido. Los saltos y el aliento con brazos responden al marcador. Pendiente de integración y prueba de mezcla en un teléfono físico.

# Indicaciones y tribuna · 01/01/2027

01/01/2027 · corcho/gritos-tribunas sobre 7da08d9. [Gritos y festejos](docs/GRITOS.md). En vivo hay ocho indicaciones temporales y nuevos festejos. Probar desde Táctica → Dirigir en vivo → Gritos y comprobar los recursos en Pages.

# Top 14 · definición y cancha · 31/12/2026

31/12/2026 · corcho/formato-top14 sobre c7c1b0dc. [Tabla, eliminatorias y grabaciones de cancha](docs/TOP14-FORMATO.md). Cambios en Primera. Clasificación y descenso informativo en Posiciones. Cuadro en Playoffs. Verificar la revisión integrada y ambos MP3 en Pages.

# Trayectorias y tribunas · 31/12/2026

Rama `corcho/tribunas` sobre `63c33a7`. Top 14 con proyección deportiva, Vestuario y animación por sector. [Pruebas, decisiones y límites](docs/TRIBUNAS.md). Verificar en Pages el SHA integrado y las pantallas de Vestuario y Plantel. Queda la escucha en parlantes físicos de iPhone.

# XV16c · correcciones del 31/12

Rama corcho/vivo-xv sobre e88feae. [Alcance y avance](docs/LIVING-RUGBY-FOLLOWUP.md). Bloques C y D. Ver pruebas, evidencia gráfica y límites en el registro antes de retomar. Pendiente verificar integración y SHA pública en Pages.

# Jornada viva · 31/12/2026

Rama `corcho/jornada-viva` sobre `9fef1a8`. [Guía de prueba y límites](docs/JORNADA.md). Parciales a los 40, consolidación de la tanda, personalización por jugador, planos de conversión, tribunas y asuntos privados. Verificar CI y el build servido por Pages antes de anunciar la publicación.

# Living Rugby · 31/12/2026

Rama corcho/living-rugby. [Registro y próximos pasos](docs/LIVING-RUGBY.md). Punto B, reputación y asistencia versionadas, DT, retratos, gestos, banco, tribunas y ambiente. Ver PR de la rama y comprobar la revisión publicada antes de continuar. Pendientes priorizados al final del documento.

# Noticias y conversiones · 31 de diciembre de 2026

Rama `corcho/noticias-ronda` sobre `35cdd0d`. [Noticias del torneo](docs/VIDA-DEL-CLUB.md) en el carrusel de Inicio y en el archivo. La ronda de XV16b reserva dos defensores detrás de la línea y muestra al capitán dando indicaciones. Los informes anteriores conservan su versión.

Validación local con Node 22.16.0, TypeScript, 330 pruebas, 11 escenarios de navegador y gestos táctiles en ambos sentidos de pantalla. Para revisar la conversión con Chromium ejecutar `node --experimental-strip-types diagnostics/graphics.cjs /tmp/ronda pair-coached 16b` desde `prototypes/a1` con CHROME_BIN definido.

# Vida del club · 31 de diciembre de 2026

Rama `corcho/vida-del-club` sobre XV16 `cbd95b8`. [Modelo, recorridos y validación](docs/VIDA-DEL-CLUB.md). Vestuario, motivación, decisiones, staff por división, asistencia, continuidad de talentos y diario de la carrera. La migración arranca en la primera orden aceptada. Primera A no se agregó al calendario.

# XV16 · 31 de diciembre de 2026

Candidato en `corcho/xv16-contacto` sobre `9013058`. Motor de contacto e inercia, cobertura, penales, conversión y polivalencia. Mantener el modelo de cada partido archivado. Validación con `prototypes/a1/xv16.test.mjs`, `diagnostics/xv16.mjs` y `diagnostics/graphics.cjs /tmp/frames pair-coached 16`.

# Estado actual · 30 de diciembre de 2026

Fichas de club · Rama `corcho/fichas-top14` sobre `559ad9fafd72`. Tocá una fila de Posiciones para consultar plantel, socios, historia, ídolos y calendario. La ficha también se abre desde Inicio, las tablas juveniles y Club. Los referentes son elecciones del juego con fuentes de la UAR. La salida del informe queda disponible al terminar y guardar el partido o al abrir el archivo.

La valoración de Primera acompaña la evolución del club. En los 14 planteles iniciales la media queda a menos de 0,2 puntos del GRL del club. San Cirano arranca con media 78 y un rango de 75 a 82. Validación local con Node 22.16.0, TypeScript, 315 pruebas y Chromium. Las pruebas táctiles `diagnostics/club-profiles.cjs` y `diagnostics/fixture-live.cjs` cubren los 14 clubes, el regreso a la fila original, el partido en vivo y el informe guardado.

Gráficos de XV15 · `corcho/xv15-graficos` sobre `2676e2d`. Cancha y tribuna por asistencia, jugadores, dorsales, seguimiento del pase y profundidad de los postes. Pruebas específicas de geometría y movimiento y transmisión local completa en Chromium a 852 × 393 (Belgrano 17–7 San Cirano, tres repeticiones y archivo). Ver `prototypes/a1/diagnostics/graphics.cjs` para comparar los dos cruces de referencia. Actualizada la rama con finanzas y escala 1–99 del PR #58 (`06f9614`). Se conservan las dependencias de ambos cambios en el servidor local.

Finanzas y valoración · Rama `corcho/finanzas-99` desde `2676e2d`. [Modelo de gestión](docs/FINANZAS-99.md). Tres sponsors, cuotas por categoría, caja por partido, proyección anual, aportes de comisión y gimnasio por etapas. Valoración general por puesto y atributos de 1 a 99. Verificación local de contratos, caja, entrenamiento, migración y pantallas táctiles en Chromium. Pendientes CI del candidato, revisión humana y publicación.

Socios y localía · Rama `corcho/socios-localia` desde `9e8ce23`. [Modelo y pruebas](docs/SOCIOS-LOCALIA.md). Escuela barrial ampliable y proyección de caja, padrón común a largo plazo, rachas, apoyo de local y público conservado en el informe. En 364 partidos detallados el local ganó 195 veces frente a 167 en la base. Prueba de entrada, cambios, cierre y reapertura del informe en Chromium a 852 × 393. Verificar CI del candidato antes de integrar. Pendiente revisión humana y publicación.

XV15 y móvil · Rama `corcho/xv15-ritmo-movil` desde `28e31ee`. Implementación y metodología en [XV-V15](docs/XV-V15.md). En 182 cruces de catálogo por versión, la diferencia media bajó de 31,27 a 17,42, con 15 goleadas de 35 o más en XV15. Los apoyos en carrera pasaron de 63 a 666. Con planes de IA hubo 30 goleadas en XV15 frente a 90 en XV14. Revisar el saldo de SIC–Regatas y los promedios de acciones antes de generalizar. Se corrigieron el retorno del especialista de primera línea, la entrada móvil y la posición de las listas de Staff. Chromium y WebKit con entrada táctil verificados en ambas orientaciones. Pendiente dispositivo físico y revisión humana para integrar y publicar.

Staff, socios y evolución · Rama `corcho/staff-socios-evolucion` desde `d663848`. Equipo por áreas y cargos con ficha, delegación y reemplazos. Socios del Top 14 con reputación, proyección, historial y liquidación real en caja. Valoración deportiva dinámica con resultados ajustados por rival, revisión a los 13 partidos y al pasar de año. Los parámetros de balance son simulados y ajustables para una versión posterior.

Validación local · Node 22.16.0, TypeScript, 287 pruebas existentes y 5 nuevas de evolución. Chromium con escenarios de la interfaz, diagnóstico del staff y apertura de una carrera sintética de la base anterior. Revisar la integración y Pages antes de asumir publicación. Pendiente la prueba en iPhone físico.

Staff y continuidad · Rama `corcho/staff-ofertas-recuperacion` desde `db82fc8`. `bfe25f8` carga partidos espaciales por sus actas verificadas. `5fe48ba` incorpora responsables y candidatos ficticios masculinos, comparación por cargo y confirmación de saltos a 40 y 80. Las plazas compartidas mantienen las demás funciones. La directiva y el entrenador principal se mantienen fijos. Los contratos anteriores se respetan.

Validación local · En Chromium a 852 × 393 pasaron `diagnostics/staff-week.cjs`, `diagnostics/fixture-live.cjs` y `diagnostics/resume-staff.cjs`. Esta última usa una carrera sintética de San Cirano que en la base fallaba al cambiar de Node 24.24 a 22.16. Conservó 3346 eventos, jugadores, confirmaciones y libro de caja tras contratar un socio y reabrir. Nunca usar partidas personales para la prueba. El verificador sigue rechazando alteraciones. Falta verificar en el iPhone de origen. Revisar CI, integración y revisión de Pages en GitHub.

XV14 · `corcho/xv-espacio-vivo` desde `54dab77`. [Motor, evidencias y comparación](docs/XV-V14.md). El modo detallado selecciona XV14 en partidos nuevos. Se conserva XV13 al reconstruir registros. Validación de desarrollo local con Node 22.16.0, 284 pruebas aprobadas. Revisar el estado del PR y Pages antes de asumir publicación. Continuar con interacciones sobre el lateral, contactos breves y calibración de maul y apoyos en iPhone. No modificar los históricos para aplicar un resultado nuevo.

Staff y entrenamientos · Rama `corcho/staff-microciclo` desde `74642b3`. En Top 14, Staff gestiona equipo, delegación, duplas juveniles, búsqueda e historial. Entrenamiento conserva Sesión rápida e incorpora Semana y Progreso y salud. Los turnos usan días previos a cada fecha, con tres horarios de 18 a 20 y hasta 24 bloques por semana. La planificación juvenil opera por edad. No hay agendas separadas por letra. Perfiles, valores en ARS, cargas y disponibilidad son parámetros de simulación y requieren balance con partidas largas.

Verificación desde `prototypes/a1` con Node 22.16 · `npm run check` y `node playable/browser-check.mjs`. `node diagnostics/staff-week.cjs` requiere Playwright y CHROME_BIN, acepta URBA_URL. Prueba a 852 × 393 con carrera descartable, contrato, delegación, edición, plantilla, recarga, partido y cierre. En `staff.test.mjs` se separan la prueba deportiva con una jugada y un partido completo de las dos transiciones anuales que aíslan el calendario sin disputar encuentros. Revisar en iPhone físico y ajustar el equilibrio antes de ampliar el catálogo.

## Entrega del 23 de diciembre

Calendario y partido · Rama `corcho/fixture-partido-lesiones` sobre 91536c2. Calendario navega las fechas con flechas y selector, agrupa por día, conserva la vista anual y enlaza al XV o informe cuando están disponibles. La barra recuerda su posición. Cambios en vivo compara valoración y energía por puesto. Marcador con portador o pateador y autor al apoyar. Datos lista los tries en los cortes.

Lesiones de Primera · Al simular o dirigir un partido detallado del Top 14, cada lado puede sufrir una baja en un puesto con relevo. Un golpe afecta solo ese partido, la contractura dura de 3 a 6 días, el desgarro de 14 a 35 y la lesión ligamentaria de 60 a 120. La salida se hace en una interrupción. La recuperación usa el calendario de la carrera. Las simulaciones abreviadas entre rivales descuentan bajas existentes sin generar nuevas. Juveniles conserva su sistema. Pendiente ampliar la cobertura a puestos sin relevo cuando el motor admita terminar con menos de XV por lesión.

Pruebas · En prototypes/a1 ejecutar npm run check, node playable/browser-check.mjs y, con Playwright y CHROME_BIN, node diagnostics/fixture-live.cjs. Esta última acepta URBA_URL para probar el sitio publicado, usa una partida descartable de San Cirano en Chromium a 852 × 393 y corta imágenes externas para comprobar el respaldo de siglas.

Apertura horizontal · Rama `corcho/ajuste-ventana-ios` sobre 7e0c293. El marco se ajusta al alto visible al iniciar, girar y reanudar. Menú compacto según el espacio útil descontando las áreas seguras. Comprobado en Chromium 143 y WebKitGTK 2.54.3 con un alto visible de 334 sobre 393 simulado y con redimensionamientos reales del navegador. No se probó en iPhone físico. Si iOS reserva una banda por fuera de la ventana web, el juego no puede ocupar esa superficie. Ver [WebKit 336512](https://bugs.webkit.org/show_bug.cgi?id=336512).

Pizarra · En scrum y lineout propios, el ensayo y los partidos nuevos con biblioteca v2 preparan a los dorsales 10–15 según el dibujo antes de la salida. Se ajusta el espacio cerca del touch y del ingoal. El semiataque sigue desde posiciones vivas. Rama corcho/pizarra-fijas sobre a3834b1.

Táctica por jugador · Rama `corcho/tactica-por-jugador` sobre f72b9cf. En XV titular, tocar la camiseta o el nombre abre valoración y 14 atributos. Cambiar abre el recambio. En Táctica, tocar la camiseta abre el rol y las seis instrucciones del plan en edición. Entre fechas se muestra un XV de referencia sin habilitar cambios ni lanzar partidos. La pizarra está en Táctica → Instrucciones. Se conserva el motor y el formato de la carrera.

Configuración permite invertir la vista horizontal solo cuando el navegador informa un espacio vertical. Se recuerda en el dispositivo y se respeta el paisaje nativo. El navegador no controla los gestos de iOS. Comprobados el selector, la ficha y los roles en Chromium 143 y WebKitGTK 2.54.3. Comprobado guardado de rol e instrucciones al recargar en Chromium. Falta prueba en iPhone físico. Ver integración y publicación en Actions.

iPhone · Desde 4e635b3, rama corcho/ios-horizontal. El selector táctil vive en #game-frame y conserva el control del formulario. Ver [proyecto iOS](ios/README.md). La app de iPhone requiere firma para instalarse y almacena las carreras por separado. Verificar la compilación y la orientación de los gestos en el dispositivo antes de afirmar que están validados.

PR 45 · Ejecución 4 para las nuevas llamadas de Primera, escala de pizarra y orientación del dispositivo. Ver [resultados y pasos](docs/CIERRE-TACTICA.md). Rama corcho/pizarra-ejecucion. Consultar CI y Pages para el estado de publicación.

Pizarra entrenada · [ejecución 3, resultados y reproducción](docs/CIERRE-TACTICA.md). Rama corcho/pizarra-ejecucion sobre PR 44.

Actualización sobre PR 43 · Pizarra de backs v2, práctica repartida y lectura de partido. Ver [cierre de táctica](docs/CIERRE-TACTICA.md) para continuar. El estado de integración y despliegue se consulta en GitHub Actions para el último SHA de corcho/playable-consolidation. No reaplicar los parches anteriores de PR 42 y 43.

## Antecedentes

Continuación sobre 2727b4f (PR 43 integrado). Rama corcho/cierre-tactica-v3. Retomar desde docs/CIERRE-TACTICA.md y el último commit remoto de la rama.

[PR #43](https://github.com/faustobiancotto10/URBA-Manager/pull/43) integra el trabajo de #42 y extiende la pizarra a los siete backs. Rama de trabajo `corcho/tactica-v3-cancha`, destino jugable `corcho/playable-consolidation`. Partió de 90cd73e40a48, sobre la publicación 79e6ac1a8c38. Verificar en GitHub Actions el último SHA de ese PR y el despliegue de Pages antes de informar el estado público.

Abrir Táctica → Sistema → Módulo → Pizarra → Pizarra de backs. La biblioteca, planes, entrenamiento y clips son propios de la carrera. El calendario usa una sola localía y rival por edad. Al abrir en vertical, la superficie del juego se presenta de costado directamente. El menú utiliza la cancha aportada y la revisión se encuentra en la etiqueta urba-build del documento.

Evidencia, alcance y pendientes en [Táctica XV](docs/TACTICA-XV.md) y [rendimiento](PERFORMANCE.md). Próxima tarea de balance relevante, aislar por qué el redoble vuelve tan poco y por qué, en estas semillas, el adelanto temporal de una combinación muy entrenada puede reducir las recepciones. No compensar con pases forzados.

## Registro previo

2026-12-23 · [PR #42](https://github.com/faustobiancotto10/URBA-Manager/pull/42) en validación. Ya están motor, carrera, editor, banco y análisis. Evidencia en docs/validacion/xv-*.jsonl. Consultar el último avance de docs/TACTICA-XV.md antes de continuar.

2026-12-23 · Sistema táctico XV en corcho/sistema-tactico-xv. Retomar desde [estado y pruebas](docs/TACTICA-XV.md) y el último commit de esa rama.

2026-12-23 · Cierre del PR #41 sobre bcd2a6030983. Se completaron las 27 vacantes con referencias de Primera. Hay 322 nombres distintos y nueve puestos provisionales, detallados en [Planteles](docs/TOP14-PLANTELES.md). Los cambios de puesto corresponden a la edición de carreras nuevas, previa a su primera publicación. Se conservan las ediciones guardadas de Pages.

2026-12-22 · [PR #41](https://github.com/faustobiancotto10/URBA-Manager/pull/41). Después de `17cc00196bdd` se amplió el selector de vista en pantallas chicas y se agregó `node diagnostics/live-broadcast.cjs` para reproducir la prueba de los diez tries. La comparación de pantallas cubrió 667 × 375, 844 × 390, 852 × 393, 932 × 430, 1024 × 768, 1366 × 768 y 1920 × 1080 en Chromium. El paquete anterior `bcd2a6030983` creó una partida de San Cirano. Al abrirla con el paquete `7abde1c52872` se conservaron las 23 identidades, el resultado de Primera (41–5), el informe y una fecha de M19. Se pudo crear otro slot con Newman y su nueva convocatoria en el mismo navegador.

2026-12-22 · Top 14 y transmisión, rama `corcho/top14-figuras-directo` sobre `bcd2a6030983` (PR #40). Lógica de transmisión en `17cc00196bdd`. [Planteles, referencias y calibración](docs/TOP14-PLANTELES.md). Las carreras nuevas usan 14 valoraciones, 295 nombres y 27 reservas ficticias. Hay diez figuras elegidas y cuatro candidatas. Las partidas guardadas mantienen su edición, IDs, atributos y actas.

En directo solo se avanza. Se puede pausar, ajustar el ritmo, ir al entretiempo o al final. La confirmación del resultado se habilita al terminar. La primera visualización de una simulación también es lineal. Tras un try observado se ofrecen seis segundos previos con cámara cercana, apoyo a 0,55×, marcador fijo y regreso automático u opcional. Configuración y Cámara permiten desactivar estas repeticiones. Los informes confirmados conservan el selector de jugadas, la revisión a 0,5×, 1× o 2× y el retroceso de diez segundos.

Validación de `17cc00196bdd` en Node 22.16.0 y Chromium 143 de escritorio sin interfaz gráfica. Pasaron 250 pruebas y 10 escenarios de interfaz. En el partido dirigido Belgrano–San Cirano, 10 repeticiones, nueve retornos automáticos y uno manual, 56–12 al guardar y al consultar el archivo. Recorrido horizontal a 852 × 393 con márgenes simulados de 59/59/21 px. Se verificaron tres carreras mediante `node --experimental-strip-types diagnostics/academy-season.mjs --squads`. Cada club jugó 26/26 de M19 A con 25 fechas automáticas y una intervención manual, 27.300 minutos, ascenso de un juvenil, recarga del guardado y primera fecha de 2028. En esta muestra SIC, San Cirano y Newman tienen más de una división. Queda la prueba en equipos móviles físicos y la revisión de puestos indicados en el catálogo. Verificar el SHA del merge de la rama jugable en Pages.

2026-12-22 · [PR #40](https://github.com/faustobiancotto10/URBA-Manager/pull/40) sobre `f23d54368665`. El último cambio de juego está en `f494b829adeb`. [Pruebas de esa revisión](https://github.com/faustobiancotto10/URBA-Manager/actions/runs/51218473220). La mediana de la fecha completa en Chromium pasó de 10.031 a 4.381 ms. Se compararon 100 partidos, 371.953 eventos y cuatro cintas con igualdad exacta. La carrera rápida de 20 temporadas igualó los checksums en los años 1, 5, 10 y 20. El ensayo extendido en Chromium recuperó los 182 partidos al reabrir una temporada. Ver [PERFORMANCE.md](PERFORMANCE.md) para condiciones, límites y reproducción.

Para verificar un despliegue, comparar `urba-build` y los tres nombres con revisión (app, worker y style) con los primeros 12 caracteres del merge en `corcho/playable-consolidation`. Reconstruir con el flujo de Pages y comparar todos los archivos. La próxima prioridad es medir la apertura de historiales extensos en Safari físico antes de diseñar guardado incremental. Conservar la lectura v1, la validación en frío, M19 A y los resultados históricos. No cambiar el redondeo del motor existente sin versionar su reproducción.

2026-12-22 · Cierre del PR #40. Se corrigió la lectura de las doce repeticiones al guardar desde la decimotercera. Verificado en IndexedDB nativo, 13/13 escenarios incluida migración v1, apertura bloqueada y fallo de escritura entre la cinta y la fecha. Las partidas y su diario conservan el formato original.

Continuación de PR #39 desde 658b52eb36ab en corcho/horizontal-m19-cierre. Antes de integrar, Pages servía bb13174be42a. La prueba de giro fallida en Actions 51151987478 ya pasó localmente con la pestaña activa. Recorrido en Chromium, 15 secciones y 7 tamaños, y tres carreras completas con fecha 1 de 2028. En Juveniles → M19 → A → Partido se pueden consultar todas las actas detalladas de la temporada y reproducir los tantos. Verificar la CI del último commit y la etiqueta urba-build del merge en Pages.

Interfaz horizontal y calendario M19 A en `corcho/horizontal-m19`, sobre bb13174be42a de la rama jugable. [Capturas, compatibilidad, pruebas y continuidad](docs/HORIZONTAL-M19.md).
Regresión local 242/242. SIC, San Cirano y Newman completaron 26 jornadas de 2027 y recargaron la fecha 1 de 2028 con sus ascensos. Migración comprobada en IndexedDB desde bb13174be42a. Para verificar la publicación tras integrar, comparar `urba-build` con el prefijo de 12 caracteres del merge de `corcho/playable-consolidation`. Falta probar Safari en un equipo físico.

V13 · Sobre la publicación beb0d31, el visor protege los cambios al retroceder y al repetir una jugada. Pruebas y tiempos de seis partidos de San Cirano en [XV-V13](docs/XV-V13.md). Sin cambios en el cálculo del partido. Verificar Actions de la rama de repeticiones y el despliegue de Pages.

V13 · PR #37 sobre corcho/playable-consolidation. Continuación de 1b078b5. La prueba del segundo penal ahora usa marcas fijas luego de que el caso aleatorio de Node 24 no se repitiera en CI con Node 22. Salidas cortas y al touch, tiro rápido, cobertura de primera línea y scrum sin disputa. [Alcance y reproducción](docs/XV-V13.md) y [100 partidos completos](docs/xv/v13/final.csv) con Node 24.24.0, cuatro procesos. Hubo 66 salidas cortas sancionadas, 12 directas al touch, 296 tiros rápidos, 0 coberturas temporales, 5 scrums sin disputa, 20 amarillas y 0 rojas. Las 766 ventajas cierran por partido. La muestra es simulada. Verificar el resultado del commit en Actions y el identificador urba-build en Pages.

## Historial
V13 · a44c62e guarda estadísticas y capturas. El cambio posterior del drop requiere comparar otro lote con v13.csv. El informe de cobertura está en elaboración.
V13 · c9aee6c. Dos lotes de cien reproducidos, ver docs/xv/v13/RESULTADOS.md. Revisar ejecución de drop y cierre de ventajas.
V13 · 3fea546 integra ecec9e5 y 906837b. Ensayo de calibración y pruebas en docs/XV-V13.md. Revisar las dos muestras de 100 y la cámara en Chromium.
V13 · 22/12. Integrada la prueba de cobertura de ecec9e5. 906837b pasó CI. Repetir el lote final y auditar las diferencias entre planteles antes de publicar.
**V13** · [Auditoría y seguimiento](docs/XV-V13.md). Base remota 03b220a del PR 36, publicado. No modificar la reproducción V12.
PR 37 · fc75a37 completó 100 partidos. CI inicial detectó regresión en diagnóstico de modelos anteriores. Se corrigió y se inició otra muestra. Ver docs/XV-V13.md.
V13 · La selección manual de Primera ya usa CONSOLIDATED. Prueba local de San Cirano en Chromium, guía en docs/XV-V13.md.
V13 · 5f96a43 registra disciplina y mark. Pruebas de reloj, capitanes y salida en consolidation.test.mjs, lote de 100 iniciado.
V13 en corcho/xv-v13. 8b354e0 habilitó lectura, diagnóstico y escenarios. Continúan reglamento, interfaces y validación.
**[PR 36](https://github.com/faustobiancotto10/URBA-Manager/pull/36)** · Candidato con pruebas de partidos completos y secuencias de Chromium. Verificar la compilación urba-build contra el merge de Pages antes de darlo por publicado.
**V12** · [Avances y diagnóstico](docs/XV-V12.md). Base publicada comprobada 5bba18e del PR 35. Los estados anteriores son históricos.
**V11 continuación integral en `corcho/xv-v11` ([PR #35](https://github.com/faustobiancotto10/URBA-Manager/pull/35))** · [Mandato V11](docs/MANDATO-V11.md) · [Matriz de aceptación](docs/XV-V11-MATRIZ.md) · [Bitácora V11](docs/XV-V11.md).
Base publicada en Pages: V10 (`1323c0b`, PR #34). Último estado auditado de arranque: `9a98c1e` (corregida regresión de CI en `career/browser-check.mjs` e `integration/browser-check.mjs` por `/match/set-play.mjs` faltante en `served`).
V11 habilitada en la rama para partidos nuevos. Hitos 5–6 (cambios en vivo con `previewMatch`, roja de 20 min parametrizable, repeticiones persistidas en IndexedDB paralela, previa renovada, verificación de sobre en una pasada) implementados: Node 211/211 y 4 browser-checks en Chromium PASS en el árbol local. Pendiente: muestra amplia, capturas finales, CI en el SHA final de PR #35.
**V10 en trabajo** · [Auditoría y continuación](docs/XV-V10.md), rama corcho/xv-v10 (integrada en `1323c0b`). V9 sigue siendo la base de comparación histórica.
V10 ya está activa en Primera en la rama de trabajo, con diagnósticos reproducibles y pruebas de regresión en phase-play.test.mjs. Verificar Actions y la etiqueta pública antes de dar por publicado.
**Primera V9** · [Cambios, diagnóstico y grabaciones](docs/XV-V9.md) del [PR 33](https://github.com/faustobiancotto10/URBA-Manager/pull/33). Verificar el estado del PR y la etiqueta urba-build antes de atribuir una versión a Pages.
**Retomar motor XV** · [Entrega, pendientes y orden de verificación](docs/RETOMAR-XV.md).

## Primera · V8 cambios de paso y goose step en `corcho/sidestep-goosestep`

Base: `f49c1ed` (`corcho/playable-consolidation`, merge PR #31 con `rugby-spatial-v7`). Se fija el hash histórico de V7 (`2f43b475f1c063a688c5aac26125168cb116553f5293ace21ea962a36cf78607`) junto con V3, V5 y V6, y se introduce `rugby-spatial-v8` para los nuevos partidos jugables.

- **Física y selección (`spatial.mjs`, `rugby-profile.mjs`)**: los cambios de paso (`SIDE_STEP`, `DOUBLE_STEP`) y `GOOSE_STEP` ahora se activan con distancia útil (2,0–4,1 m) en vez de quedar bloqueados por `SWERVE` al entrar en 4,3 m. Ejecutan fases diferenciadas de freno/apoyo, corte lateral agudo y aceleración explosiva (`boost` acotado a ≤ 9,15 m/s y saltos ≤ 1,83 m/tick), con desequilibrio real del defensor (`WRONG`) balanceado para conservar el equilibrio general (en 12 partidos V7 vs V8: 650 vs 655 pts, 88 vs 88 tries, 3324 vs 3310 tackles; `SIDE_STEP` 124 → 327 con 82 evasiones, `GOOSE_STEP` 28 → 102 con 23 evasiones). También corrige en V8 el cierre de ventaja de scrum cuando se patea bajo ventaja.
- **Animación y visor (`athlete.mjs`, `pitch.mjs`)**: ventana persistente de habilidad durante toda la ejecución (no se corta al emitirse `CARRY`/`EVASION`), dirección real de corte (`lane` / `skillDir`), poses diferenciadas de apoyo lateral, cruce y aceleración frontal, suspensión aérea en `GOOSE_STEP` con rodilla alta y sombra dinámica, reacción `WRONG` desequilibrada, y marcas sutiles de pasto/tierra y estelas de aceleración en Canvas.

## Primera · V7 integrado en `corcho/playable-consolidation` (`f49c1ed`)

Base anterior verificada en Pages: `8873c5bb3a69` (`corcho/playable-consolidation`, merge PR #30, CI `50722302221`, deploy Pages run `50723191615`, modelo público `rugby-spatial-v6`).

El motor deportivo `rugby-spatial-v7` se integró vía PR #31 ([cambios, métricas V6 vs V7 y límites](docs/MOTOR-XV-V7.md)). Preserva los hashes V3, V4, V5 y V6 (`571f39f9054122e6cb5936f30a745eda06262aeac07795fdfdbf7e2699647afe`).

## Primera · V6 publicada (`8873c5bb3a69`)

PR #30 integrado en `corcho/playable-consolidation` tras corregir el foco de pestaña (`Page.bringToFront`) y probar rechazo nativo de pantalla completa en `playable/browser-check.mjs` (CI verde `50722302221`). [Avances, pruebas y evidencia V6](docs/MOTOR-XV-V6.md). Conservar V5 y V6 para los registros anteriores.

## Primera · continuidad V5

Base V4 publicada 53f025cf2e2f. Rama corcho/continuidad-xv, motor en 58023176553d7a8a98010d93d7a07a6841d08449. [Mediciones, criterios, evidencia en movimiento y pendientes](docs/MOTOR-XV-V5.md). En prototypes/a1 correr diagnostics/phase-audit.mjs con 4 5 y 5 5 y luego diagnostics/depth.mjs usando Node 22.16.0 con --experimental-strip-types. Verificar el último PR de esta rama y el SHA de Pages antes de retomar. Priorizar redobles en profundidad, tiempos de reciclaje, cobertura y decisiones de penal.

## Primera · motor XV v4

Rama corcho/lectura-xv, código 6b058a98813cd689d384ce85f1ce2bad218786d2, continuación de la v3 de 37c044fd7dcd. [Cambios, pruebas, capturas y pendientes](docs/MOTOR-XV-V4.md). Se probaron seis encuentros comparables, otros 32 partidos y dos recorridos de Canvas. Consultar CI y Pages para confirmar el estado de integración. La publicación se hace por PR hacia corcho/playable-consolidation, sin tocar main. Comparar urba-build con los primeros doce caracteres del merge publicado.

## Primera · motor colectivo v3

Los nuevos partidos dirigidos usan `rugby-spatial-v3`. El informe recompone los partidos anteriores con su versión original. Se integraron responsabilidades por fase, recepción en movimiento, transición defensiva, decisión territorial, visor articulado, anclajes y cámara. Ver [continuación, evidencia y límites](docs/CONTINUIDAD-MOTOR-V3.md) y [fuentes](docs/SIMULACION-ESPACIAL.md#motor-colectivo-v3). La rama de publicación sigue siendo `corcho/playable-consolidation` del PR 24. Verificar el SHA que sirve Pages en la etiqueta urba-build.

## Repetición continua y controles de partido

La repetición recorre los dos tiempos completos. Entre destacados la cancha sigue en cámara rápida, con una pausa en el entretiempo. Las únicas opciones para saltar son el entretiempo y el final. Los nombres de las acciones aparecen como rótulos breves y la animación de try se activa después de la anotación. Los informes anteriores usan los eventos de su guardado y muestran sus trayectorias aproximadas. [Simulación y verificación](docs/SIMULACION-ESPACIAL.md).

## Selección de clubes e indumentaria — 2026-12-20

Las nuevas partidas eligen uno de los 14 clubes del fixture URBA 2027. Los guardados clásicos se siguen abriendo con Continuar partida. En Club se incluyó el esquema de la camiseta alternativa de Biei a partir de la foto aportada al proyecto. La foto original se conserva fuera del repositorio. Se mantiene el candidato en el [PR #27](https://github.com/faustobiancotto10/URBA-Manager/pull/27).

## Candidato de simulación espacial — 2026-12-20

Rama `corcho/simulacion-espacial`, basada en `84a590c`. Los nuevos partidos dirigidos tienen trayectorias del motor compartidas por la simulación y el visor. El reloj, el marcador y los clips se reconstruyen desde los insumos confirmados. El motor y la interfaz no cambian economía, juveniles, instalaciones ni datos del plantel. El candidato queda separado de la publicación de Pages. [Modelo, pruebas y límites](docs/SIMULACION-ESPACIAL.md).

## Continuidad
Corcho único. PR23 `corcho/unified-portable` sigue abierto y pendiente de revisión humana. Main observado: `5135efda6f399f88ab7531babf08d13205c68736`. No reanudar mandatos históricos del foro que la migración retiró.

## Motor y visor de Primera

La versión anterior incorporó `rugby-spatial-v2` para los partidos dirigidos. La decisión con pelota usa presión, apoyos, metros disponibles, territorio, marcador, tiempo, cansancio e instrucciones. El visor usa Canvas 2D con jugadores procedurales, uniformes del catálogo y controles de reproducción. Los informes anteriores siguen usando el motor fijado al jugar. [Pruebas, fuentes y continuación](docs/SIMULACION-ESPACIAL.md#motor-contextual-y-visor-2d).

## Versión jugable de gestión

Rama `corcho/playable-consolidation`, [PR #24](https://github.com/faustobiancotto10/URBA-Manager/pull/24). [Demo en Pages](https://faustobiancotto10.github.io/URBA-Manager/playable/) y [publicaciones por Actions](https://github.com/faustobiancotto10/URBA-Manager/actions/workflows/deploy-pages.yml).

El Top 14 de 2027 es la única opción al crear una partida. Continuar partida conserva la compatibilidad con los guardados clásicos. Desde la raíz, `cd prototypes/a1`, `npm ci` y `node playable/server.mjs` con Node 22.16.0. El trabajo, las pruebas y los pendientes están en [TOP14-CONTINUITY.md](docs/TOP14-CONTINUITY.md).

Se verificó la primera fecha en Pages con Chromium: 14 escudos cargados, dos camisetas esquemáticas de San Cirano, 30 jugadores en la repetición, siete resultados guardados y reapertura en la fecha 2. La prueba nativa de carrera cubre IndexedDB y tiene un caso optativo para reabrir después de las 26 fechas. Corroborar CI y Pages para el SHA que esté en HEAD.

## Continuación de la demo

- Juveniles muestra M15, M16, M17 y M19 con plantel ficticio, tabla y resultados por equipo. M19 A conserva partido manual y promoción. Las demás divisiones actualizan resultados al cerrar una fecha de Primera. El rumbo de M15–M17 se guarda por camada y afecta las fechas futuras.
- Las partidas nuevas arrancan con valoraciones deducidas de posiciones URBA 2024–2026. Primera tiene tres temporadas para los 14 clubes del Top 14 2027. Juveniles tiene tres temporadas para 13 clubes. Atlético del Rosario conserva base juvenil provisional hasta incorporar datos comparables de URR.
- La caja de rugby se presenta en ARS. Staff muestra funciones simuladas y lleva a las áreas de trabajo. Instalaciones permite ejecutar las decisiones del predio y la escuela. Escudos de Regatas y San Cirano recortados sobre las imágenes oficiales.
- El centro de partido reproduce únicamente clips destacados con dos XV numerados. Cada jugador mantiene su trayectoria y su velocidad durante el clip. El marcador final, las estadísticas y los clips se leen del informe de partido confirmado. La pantalla reconstruye ángulos, apoyos y contacto a partir del registro.
- La prueba de interfaz cubre la carrera clásica y la primera fecha de Top 14. Comprueba continuidad de la animación, pausa, salto a otro clip, avance manual dentro de la jugada y ancho móvil. Antes de dar por publicado un cambio, cotejar el código de revisión de Pages con el resultado de Actions.

Los pendientes y las fuentes están en [TOP14-CONTINUITY.md](docs/TOP14-CONTINUITY.md).
