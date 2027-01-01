# Top 14 · tabla, playoffs y sonido de cancha

## En la app

En Inicio y Competencias → Posiciones, una llave verde marca del primero al cuarto y una roja del 13.º al 14.º. El club propio conserva el fondo azul. La tabla completa incluye bonus, rótulos y acceso a las fichas. Los dos últimos permanecen en el Top 14 hasta que exista Primera A.

Competencias → Playoffs muestra el cuadro provisional. Al cerrar las 26 fechas con 182 resultados se congela el orden. Continuar prepara el XV si juega el club dirigido y simula el cruce si juegan otros dos clubes. Las semifinales y la final se disputan en sede neutral. El campeón y el subcampeón quedan en el historial. Aún se admite cerrar expresamente jornadas sin jugar, en cuyo caso el historial incompleto se conserva sin coronar campeón.

En Configuración se puede silenciar la cancha y regular las grabaciones de trompetas y bombos. Al habilitar el audio se descargan dos recortes mono de las grabaciones aportadas para el proyecto, con nivel ajustado y fundidos en los bordes. La primera reproducción requiere un gesto del usuario. El reloj de audio conserva el tempo aunque cambie la velocidad de juego. La concurrencia y la jugada modulan el nivel. Son dos mezclas de tribuna compartidas por los clubes. Las reacciones breves siguen siendo sintéticas y el acompañamiento procedural cubre un fallo de descarga.

## Criterios y límites

- Referencia de diseño aportada por el usuario, Reglamento de competición 2027. Se conserva el fixture de 2027. Para temporadas generadas las eliminatorias se programan 13, 14 y 21 días después del cierre regular.
- La minitabla computa los bonus y luego compara victorias, diferencia de tantos, tantos a favor, diferencia de tries y tries a favor. Si persiste el empate se aplican los últimos cinco criterios generales y el ranking anterior. En 2027 este último se aproxima con la clasificación regular de 2026 y los ascendidos detrás de los clubes que permanecen. En las siguientes temporadas se priorizan campeón y subcampeón y se mantiene el resto en orden de fase regular.
- Los parciales de las otras canchas y el puesto provisional al descanso usan solo datos de la primera mitad y fechas anteriores. En partidos resumidos los minutos son estimaciones reproducibles. Las partidas anteriores conservan sus actas y se omite el puesto al descanso si faltan tries parciales.
- Semifinal empatada por ventaja deportiva. En una final empatada el acta audiovisual cubre los 80 minutos. Al confirmar se simula el suplementario por minuto con sorteo, cambio de campo y muerte súbita. Si se llega al minuto 100 se usan los criterios de la final que figuran en Reglamento. El marcador oficial, el motivo y el resultado a los 80 se guardan por separado.
- El alcance es la definición deportiva y su presentación. Sin movimientos entre divisiones, sanciones administrativas automáticas, control de equipos mínimos ni nuevas suspensiones por acumulación anual. Las tarjetas de la final sí cuentan para el desempate.

## Pruebas desde prototypes/a1

Con Node 22.16, ejecutar npm run check y node playable/browser-check.mjs. El diagnóstico node --experimental-strip-types diagnostics/playoffs.mjs simula la temporada, juega el cruce del usuario en XV, abre el año siguiente y verifica de nuevo el guardado. Con Chromium y Playwright disponibles, CHECK_MATCH=1 node diagnostics/league.cjs prueba las zonas, las dos descargas, su decodificación, el arranque de la grabación en el partido y los parciales. URBA_URL permite repetirlo contra Pages.
