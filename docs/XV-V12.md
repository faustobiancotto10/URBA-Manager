# Primera XV · V12

Base comprobada en Pages 5bba18e04ef0, PR 35. Rama corcho/xv-v12. V11 conserva su identificador de repetición. No mezclar los borradores anteriores a la integración del PR 35.

## Punto de partida
Desde prototypes/a1 usar Node 22.16 y node --experimental-strip-types diagnostics/identity.mjs 3 11. Tres cruces (La Plata–Atlético, Hindú–CUBA, Los Tilos–SIC), cuatro tácticas locales, semillas 704–706. La medida de ruptura formal termina en el siguiente acarreo. No equivale a todas las carreras largas. En 12 partidos V11 hubo 86 rupturas registradas, 923 m posteriores, 2 de 40+ m, 47 topetazos con ruptura, 168 descargas, 79 inicios de ventaja y 185 detenciones por knock-on. El propio pateador recuperó 13 de 19 chips y 7 de 139 reinicios. No se confirma que siempre recupere la salida. Tampoco faltan todos los topetazos ni todas las ventajas. Revisar causas visuales y de decisión.

## Primer corte
Mayor intervalo sin eventos de una mitad, 1.390 s. Con la semilla 704 y territorio, tras penal fallado en 12:06 del primer tiempo se esperaba más de lo permitido por el estacionamiento. V12 ajusta la precisión de llegada de los drops de 22 e ingoal y persigue la ubicación real de la pelota suelta. Prueba identity.test.mjs y comparador anterior con último argumento 12.

## Orden de continuidad
1. Lanzadores configurables, profundidad, persecución, evitar regalar rupturas y medir destinos de pases del 9.
2. Posturas individuales, fatiga, impulso compartido y reacción al topetazo. Revisar evidencia de cámara, sin perder steps.
3. Tee y giro, ambiente, rebote, salidas, disputa, chip. Controlar 22, 50:22 y penales.
4. Pérdidas físicas, forward por gesto, ventaja, apoyos y defensa en ingoal.
5. Repetir muestra, Chromium, suite, PR a corcho/playable-consolidation, verificar CI, despliegue y modelo de partido nuevo.

## Juego lanzado
Primer corte remoto 7b49018. Hash de V11 y escenario sin bloqueo pasan en Node 22.16. Para V12 se agrega la elección de dorsal de lanzador al borrador y al comando de partido. El coste incluye tiempo de llegada, lectura y técnica. Si organiza el 15, el 10 puede barrer por detrás. La defensa cierra por tiempos de encuentro y conserva reemplazo del último hombre. Un pase en carrera tras quiebre requiere salida más limpia y trayectoria despejada. Primera tanda de cuatro partidos V12 sin intervalo mayor a 41,8 s. Repetir tras integrar las físicas.

## Cuerpo y contacto
c48f5f5 incorpora lanzadores y cobertura. Las muestras V12 guardan aceleración, velocidad, agilidad, fatiga y reacción en bits altos de la fila de cada jugador. No crece la cantidad de columnas. En V11 la cadencia quedaba anulada al usar pies plantados, la fatiga se estimaba por reloj y puesto y la reacción de un defensor en caída se frenaba inmediatamente. Se modifica el apoyo, el contragiro de cadera y hombros, el recorrido de brazos y la altura del pie según perfil. En un topetazo ya ganado se evita descontar dos veces el impulso del atacante. Se conserva el impulso del defensor durante cuatro ticks. Tee independiente de la pelota, sin giro residual. Pendiente de validación visual.

## Aire y territorio
f72bb2f añade el perfil y la animación. Para V12 se comparten condiciones sintéticas deterministas, viento en ejes de cancha, rotación, pique y recepción. En la primera tanda hubo 9 saltos en 12 partidos porque la decisión miraba el punto final en el césped y un tick podía abarcar más de tres metros verticales. Se incorpora la ventana descendente y el objetivo de las manos a la carrera. Los perseguidores toman la carga de las salidas, el 10 organiza por detrás. El chip requiere apoyar después de patear. Una pelota sin dueño puede continuar y picar. El receptor y los defensores usan la misma función de alcance.

El viento en un pase largo provocó SPATIAL_RECEPTION. Se conserva por separado la salida de manos y el punto de recepción, recalculado por el validador. Pendientes los bordes de pelota suelta, salidas fallidas y sanciones aéreas. No usar estos coeficientes como datos de URBA. Referencias World Rugby Passport, leyes [7](https://passport.world.rugby/laws-of-the-game/laws-by-number/7-advantage/), [9](https://passport.world.rugby/laws-of-the-game/laws-by-number/9-foul-play/), [12](https://passport.world.rugby/laws-of-the-game/laws-by-number/12-kick-off-and-restart-kicks/), [18](https://passport.world.rugby/laws-of-the-game/laws-by-number/18-touch-quick-throw-and-lineout/), [21](https://passport.world.rugby/laws-of-the-game/laws-by-number/21-in-goal/). No se verificó una reglamentación particular de URBA 2027.

## Continuidad y apoyo
8c56b2a incorpora aire y clima. Se separan destino previsto, liberación con error, deriva por impulso y viento, llegada y fallo de recepción. El árbitro interpreta dirección de manos y admite ventaja tras una intercepción. Al primer contacto con el piso se juzga el derrame de una recepción en juego abierto. La disputa por una pelota hacia atrás sigue viva. Persisten ramas antiguas en lineout e intercepción fallida. En el ingoal se usa el plano de goal como límite longitudinal y se busca mejorar el ángulo lateral según tiempos de llegada. Falta profundidad longitudinal real. El desvío de manos guarda jugador, altura y tick de contacto.

La recarga de una temporada falló al mutar el código del motor en caliente entre la creación y la reapertura. Se debe probar en un árbol inmutable. Nunca exponer a Pages distintos algoritmos bajo el mismo phaseModel. El CI del corte f72bb2f sí pasó, verificar el candidato final de nuevo.

## Candidato de integración · PR 36

fc6d060 pasó el flujo de CI completo. En ese corte resultaron 6326 pases y 4588 rucks retenidos en 12 partidos, con reciclaje medio de 2,33 s. En el siguiente corte la apertura depende del trabajo acumulado de los limpiadores contra la resistencia de los disputantes, ángulo, fatiga y momento de llegada. Se sigue midiendo desde la caída. El test de llegada tardía detectó un NaN cuando todavía no había contraruck. Corregido y repetida la muestra. A su vez el receptor aéreo evita desviar hacia un apoyo ya marcado y la decisión de apoyo usa la velocidad anterior al límite de goal.

### Cómo reproducir
Desde prototypes/a1 sobre un checkout inmutable, Node 22.16.0, instalar con npm ci y ejecutar

```sh
npm run check
node --experimental-strip-types diagnostics/identity.mjs 3 11
node --experimental-strip-types diagnostics/identity.mjs 3 12
node --experimental-strip-types diagnostics/duels.mjs 1 /tmp/xv12.json 12
node playable/browser-check.mjs
```

identity imprime acumulados, usar la última línea. liveMs suma intervalos entre eventos con estado LIVE, no es cronometraje oficial. afterBreakMetres mide únicamente hasta el primer acarreo antes de un pase, tackle, score o fin de período. BUMP es ruptura por potencia, no todo intento de carga. Un HIGH_BALL clasifica la recuperación posterior al vuelo, incluso con pique. RESTART agrupa modalidades de reinicio. Los conteos de sanción no incluyen todas las ventajas jugadas.

### Tanda final de doce partidos

| Indicador | V11 | V12 |
|---|---:|---:|
| Mayor intervalo entre dos eventos de un tiempo | 1390 s | 47,8 s |
| Pase del 9 al 10 | 731 | 1089 |
| Pase del 9 al pack | 2514 | 1918 |
| Pases | 6860 | 6193 |
| Rupturas / metros posteriores | 86 / 923 | 122 / 1045 |
| Rupturas con 40 m o más | 2 | 3 |
| Topetazos ganados / descargas | 47 / 168 | 49 / 131 |
| Tries | 79 | 71 |
| Chips recuperados por quien patea | 13 de 19 | 11 de 23 |
| Reinicios recuperados por quien patea | 7 de 139 | 0 de 137 |
| Ventajas iniciadas | 79 | 102 |
| Detenciones por knock-on | 185 | 193 |

Los otros 12 chips fueron para la defensa en 11 casos y un compañero en uno. Hubo 23 reinicios recuperados por compañeros y 114 por rivales. Estos datos no prueban un porcentaje óptimo ni una reducción de carreras de 40 m. La cobertura necesita más muestras y trazas comparables. Hubo 172 recepciones clasificadas JUMP, 34 cacheteos y 27 desvíos SPILL. Aparecieron 12 detenciones por forward, 87 retornos de ventaja y 10 ventajas terminadas explícitamente. Auditar los otros cierres. Los penales originaron 134 elecciones de touch, 35 de palos, 38 rápidas, 12 de scrum y 13 al campo. Hubo 261 despejes EXIT y 299 salidas por touch con ganancia o sin restricción, 2 sin ganancia. No todos los EXIT salen al touch.

Se vieron 71 tries, 20 en contacto, 18 en carrera, 17 de pie, 15 por extensión y uno en la esquina. Solo dos mejoraron el ángulo más de un metro según la medición. Hubo 13 held up. Falta probar apoyo por potencia en esta muestra. Los cuatro resultados de Hindú contra CUBA y tres ceros de Los Tilos ante SIC requieren comparar planteles y rotar sede y semillas antes de atribuirlo a tácticas.

Quedan demasiadas fases. Los 4326 rucks retenidos promediaron 3,05 s y 678 de 703 limpios duraron hasta 3 s. Hubo unos 516 pases y unos 49 min de reloj LIVE por partido. Como contraste de magnitud, [Seis Naciones 2023, World Rugby](https://resources.worldrugby-rims.pulselive.com/worldrugby/document/2023/11/20/6924cd1d-a781-404e-99bc-d17252357221/2023-6-NATIONS-STATISTICAL-REPORT.pdf) registró 314 pases, 185 rucks y 37 min 38 s de juego por partido. Son niveles y mediciones diferentes. No usar esto como cuota URBA.

### Evidencia y límites

Secuencias automáticas de 3 s, 12 fotogramas por segundo, Chromium 143, cámara auto, recortes de los partidos de la semilla 704. Se usa el renderizador de cancha con las muestras originales sin interfaz ni árbitros. No constituyen una observación completa a velocidad normal.

- [Topetazo y segundo contacto](xv/v12-BUMP.webp) y [extensión al apoyar](xv/v12-REACH.webp).
- [Patada a los palos](xv/v12-SHOT.webp), [recepción](xv/v12-JUMP.webp) y [cacheteo en salida](xv/v12-TAP_BACK.webp). A esta escala cuesta leer las manos y distinguir el cacheteo.
- [Error de lineout](xv/v12-DROP.webp). Caso pendiente que todavía se corta al perder la pelota.

### Continuación

1. Conservar el algoritmo de repetición de cada versión publicada. Para cambiar resultados abrir el siguiente phaseModel. Eliminar los cortes de derrame en SET_PIECE_FEED y auditar ventaja sucesiva y contacto peligroso aéreo. Verificar salidas fallidas y excepciones del 50:22 con escenarios dirigidos.
2. En diagnostics/identity.mjs agregar tiempo de cada posesión y distinguir pelota realmente disponible de reloj LIVE. Verificar el exceso de contactos, la escasez de grubbers, los cierres de ventaja y la caída de descargas. Desglosar rupturas por causa, dorsal que cierra y metros hasta la siguiente intervención. Probar más rivales, sedes y semillas.
3. En playable/pitch.mjs y athlete.mjs revisar visibilidad de manos, tee y oclusión con cámara general. Falta evaluación humana continua en móvil físico. Extender ingoal con coordenadas propias en vez de retener el límite de goal. No se acreditan todas las variantes de apoyo, viento real del estadio ni memoria estratégica por sector.
