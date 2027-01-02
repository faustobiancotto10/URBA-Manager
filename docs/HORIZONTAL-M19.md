# URBA Manager · Juego horizontal y M19 A

[Entrar al juego](https://faustobiancotto10.github.io/URBA-Manager/playable/)

![Menú principal](horizontal/menu.jpg)

Base de trabajo bb13174be42a, confirmada en la etiqueta urba-build de Pages. El programa de la Primera de 2027 y los módulos del motor XV13, repeticiones, capitanes y banco pertenecen a esta base.

## Diagnóstico de la versión anterior

San Cirano, TOP14_RATED, universo m19-audit y semilla 00112233445566778899aabbccddeeff, Node 22.16.0. Se ejecutaron PLAY de Primera, RIVALS y CLOSE_WEEK para la fecha 1. En M19 A el club pasó a la segunda fecha con cero resultados y la tabla sumó seis encuentros de siete. M19 B, C y las letras de M17, M16 y M15 mostraron los siete encuentros de cada grupo.

En players/academy-league.mjs la condición `own && !tableOnly` omitía explícitamente al club de M19 A. El único camino que generaba su resultado era `ACADEMY_PLAY` para la ronda vigente. El cierre de `career/career.mjs` avanzaba el día sin invocarlo. Las partidas verifican el historial desde el origen. Hay que preservar los comandos previos y recuperar solo los encuentros faltantes.

## Cómo jugar

- Con la pantalla horizontal, elegí un club o retomá una carrera local. El botón de menú abre las etiquetas de la barra izquierda. La campana muestra la bandeja. En pantallas chicas también se puede bajar por los íconos.
- En **Plantel**, cambiá las columnas entre Estado, Técnica y Actividad. Tocá el encabezado para invertir el orden o elegí un nombre para consultar los atributos, las cargas y el historial de minutos. El nivel es la media de los atributos técnicos sobre 20. Se respeta el potencial privado del modelo. El juego carece de datos de moral y no se le asignaron valores arbitrarios.
- En **Táctica**, tocá un puesto en la cancha para elegir a su titular. Suplentes y Plan conservan los cambios programados, el lanzador, los capitanes, la gestión de penales y las opciones de roja. **Dirigir en vivo** permite cambiar jugadores en las interrupciones habilitadas. La pestaña Plan del visor permite consultar las instrucciones dadas. Para elegir otras, usá la previa.
- La pelota junto a un escudo indica la posesión. **Datos** suma acciones ya vistas. **Cámara** permite ajustar el encuadre, retroceder y elegir repeticiones. El modo inmersivo es independiente de la capacidad del sistema de entrar en pantalla completa. El modo automático conserva la velocidad del director de destacados.
- En **Juveniles**, elegí categoría y letra. En Jornada podés leer el resultado y tocar el resultado de cualquier partido de M19 A con acta detallada. **Plantel** permite promover a Primera desde los 18 años y dos partidos, con lugar en el puesto. Las restantes categorías conservan su simulación resumida. El visor espacial XV13 sigue reservado a Primera.

### Repasar M19 A

En **Partido**, elegí la fecha y tocá **Repetir**. Podés pausar, mover el reloj entre 0 y 70 minutos y desplegar el XV. El marcador muestra primero a tu club, incluso si juega de visitante. Cada tanto identifica al equipo, al autor y, en los tries convertidos, al pateador. Los partidos anteriores sin registro de acciones conservan su resultado en Jornada. El repaso no modifica la carrera.

## Capturas de Chromium

Pruebas locales a 852 × 393 con 59 px reservados a cada lado y 21 px abajo. El control de orientación se fotografió a 393 × 852. Los escudos se cargaron de la fuente que usa el juego, con caché local para las pruebas. La portada es original y la fuente Barlow se incluye con su licencia OFL.

| Inicio | Plantel |
| --- | --- |
| ![Escritorio](horizontal/inicio.jpg) | ![Plantel](horizontal/plantel.jpg) |
| ![Ficha](horizontal/ficha.jpg) | ![Táctica](horizontal/tactica.jpg) |
| ![Entrenamiento](horizontal/entrenamiento.jpg) | ![Calendario](horizontal/calendario.jpg) |
| ![Juveniles](horizontal/juveniles.jpg) | ![Finanzas](horizontal/finanzas.jpg) |
| ![Partido](horizontal/partido.jpg) | ![Cambios](horizontal/cambios.jpg) |
| ![Fecha de M19 A resuelta al jugar Primera](horizontal/m19.jpg) | ![Minutos de M19 A](horizontal/minutos.jpg) |

[Ver la pantalla vertical](horizontal/vertical.jpg)

Se usó la distribución de información de los juegos de gestión deportiva como referencia. La identificación del club, la fecha y el avance quedan siempre a mano en gestión. Las columnas, filtros y pestañas ocupan el espacio restante. Durante el partido se retira la navegación general. Se comprobó el menú, las secciones del club, la rotación y un partido con resultado juvenil en Chromium a 667 × 375, 844 × 390, 852 × 393, 932 × 430, 1024 × 768, 1366 × 768 y 1920 × 1080. Los paneles largos, por ejemplo el detalle del club, tienen desplazamiento interno.

Se usan viewport-fit, unidades dinámicas y áreas seguras. Si el navegador acepta pantalla completa, se solicita el bloqueo horizontal dentro de esa interacción. El aviso de orientación y la pausa del partido funcionan sin esas API. En Safari de iPhone queda pendiente comprobar en hardware el teclado, las barras dinámicas del navegador y la autonomía de batería.

## Calendario y persistencia

- `settleM19` recorre las fechas alcanzadas del club, excluye las libres y las actas existentes y agrega los resultados en la misma transacción que avanza el día. La vía manual usa la misma simulación. El primer comando aceptado en el calendario nuevo fija `academyFrom`. El verificador reconstruye los comandos anteriores con su lógica original.
- En la lectura de una carrera antigua se proyectan solo los partidos faltantes de la edición. El siguiente comando aceptado guarda la recuperación. Prueba de migración en IndexedDB con la versión bb13174be42a, San Cirano, dos jornadas de Primera y solo M19 A de fecha 2. Se recuperó el 12–12 de la primera, se conservó el 31–19 de la segunda y los 14 resultados de Primera. Tras avanzar y recargar se mantuvieron 140 minutos por juvenil.
- La M19 A usa partidos resumidos de 70 minutos, posesiones de ataque según atributos de los dos XV, patadas, localía, foco semanal, carga, reemplazos por puesto y bajas. Los puntos y minutos individuales proceden de las actas. Los partidos de IA y las letras B y C de M19 se calculan de forma determinista según los planteles sin guardar video. En juveniles del Top 14 se aplican 4 puntos por triunfo, 2 por empate y 1 por derrota hasta 7. Es una regla del simulador inspirada en el [antecedente juvenil de URBA](https://urba.org.ar/noticias/nuevo-sistema-de-puntuacion-y-bonus-divisiones-juveniles).
- `NEXT_SEASON` se habilita después del cierre de la última fecha del Top 14. Genera nuevas fechas de sábado con los descansos del calendario base e invierte las localías en los años pares. Se conserva el club, la caja con los cierres mensuales, los jugadores promovidos, las decisiones institucionales y los juveniles de M19 que siguen en edad. Se reinician los minutos anuales y las tablas. El Centro de datos guarda las posiciones finales y los marcadores de Primera y M19 A. El fixture oficial consultable sigue siendo el de 2027.

## Pruebas reproducibles

Desde `prototypes/a1` con Node 22.16.0, usá `npm run check` y `node --experimental-strip-types diagnostics/academy-season.mjs`. Para probar la interfaz y el guardado, ejecutá `node playable/browser-check.mjs`, `node persistence/browser-check.mjs`, `node integration/browser-check.mjs` y `node career/browser-check.mjs` con Chrome y la variable `CHROME_BIN` si hace falta.

| Carrera Top 14 | PJ de M19 A | Automáticos | Manuales | Minutos del XV | Tantos | Fecha 1 de 2028 |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| SIC | 26 de 26 | 25 | 1 | 27.300 | 893 | Completa |
| San Cirano | 26 de 26 | 25 | 1 | 27.300 | 750 | Completa |
| Newman | 26 de 26 | 25 | 1 | 27.300 | 861 | Completa |

Las tres carreras se iniciaron por separado en 2027. Cada una promovió un jugador después de la fecha 2, simuló manualmente M19 A en la 4, verificó la partida desde cero en las fechas 13 y 26 e inició y recargó la primera fecha de 2028. En cada carrera se completaron 182 partidos de liga por letra de M19. Se verificaron las tablas, las sumas de minutos, los quince jugadores distintos por acta y la suma de tantos individuales. La prueba de carrera usa el motor de partidos de Primera por la vía `PLAY` sin reproducir en tiempo real todos los partidos en un navegador.

Todos los clubes del catálogo Top 14 presentan M19 A, B y C. La diferencia de profundidad se observa en las demás categorías. En M17, SIC tiene cuatro letras, San Cirano dos y Newman tres. La liga clásica permite probar una sola letra. [Datos completos y huellas de los guardados](horizontal/temporadas.json).

La regresión local pasó 242 pruebas. Las suites de persistencia, integración y carrera en Chromium pasaron 11, 5 y 9 escenarios respectivamente. La prueba de la interfaz cubre también recarga, pantalla completa concedida y rechazada, vista vertical, navegación por teclado y ascenso juvenil.
