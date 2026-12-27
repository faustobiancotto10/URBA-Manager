# Socios, formación y localía

Parámetros de juego del Top 14 sobre la versión `9e8ce23`. Todas las cifras de asistencia y dinero son simuladas.

## Desarrollo del club

Las cifras dadas para cada club siguen fijando el padrón inicial. Con reputación de 35 y sin mala racha, el padrón de apertura se mantiene. Por encima de 45, el peso de la base inicial va cediendo hasta que a 100 todos aspiran a 18.000 socios. Por mes se recorre una parte de la distancia al objetivo. El alta neta está limitada al 3,5 % y a 260 personas. La baja normal se limita al 1,2 %. Con reputación 100 sostenida desde el comienzo, San Cirano parte de 2.500, alcanza 8.529 al tercer año y supera los 13.000 de un CUBA estable en el mes 54.

La cuota aporta $6.000 por mes a rugby. Por cada socio por encima del padrón inicial, $3.000 cubren servicios. Se conserva la estructura de gastos inicial. El saldo previsto de cada decisión incluye las cuotas del próximo mes y los honorarios mensuales ya comprometidos. Los pagos por sesión dependen de la actividad posterior.

| Decisión | Inversión | Costo mensual adicional | Reputación inicial | Bono de escuela para M15 |
|---|---:|---:|---:|---:|
| Barrial | $8 M | $0,4 M | +4 | +1 |
| Ampliar la barrial | $36 M | $5,6 M | +8 | Sube a +2 |
| Completa desde el inicio | $44 M | $6 M | +12 | +2 |

La barrial suma un punto de reputación al comenzar cada trimestre calendario. La completa suma uno al mes. Los niveles son excluyentes. El bono se agrega al que corresponde por reputación. Ambas opciones se administran desde Finanzas o Instalaciones.

Prueba de caja aislada desde marzo de 2027 con San Cirano, sin sponsor, resultados deportivos, gastos de personal ni otras decisiones. Abrir la completa de inmediato deja saldo negativo en el mes 16. Con la barrial quedan $122.554.000 al mes 36. Ampliar recién entonces deja un mínimo de $14.340.000 durante los diez años probados. Es un escenario de referencia, no una garantía para una carrera con sueldos, obras o derrotas.

## Partidos y confianza

- El local recibe 0,09 sobre la escala de 20 en acarreo, defensa, pase y ruck antes de aplicar forma física y fatiga. El efecto solo dura ese partido. Las patadas y el marcador no reciben puntos extra.
- La cuarta derrota consecutiva activa el primer nivel de desánimo. La quinta y la sexta suman un nivel cada una. Cada nivel reduce 0,09 las mismas destrezas, un 12 % la convocatoria propia y da una baja neta mensual de al menos el 0,4 % del padrón. Un empate recupera un nivel, una victoria dos. Ambos cortan la racha. Una fecha sin jugar no cuenta. La pretemporada reinicia la confianza.
- La convocatoria local parte de un 16–24 % del padrón según el encuentro, con ajustes por reputación y confianza. Los visitantes viajan en una proporción menor, con un cupo del 9 % del padrón anfitrión. El cálculo no consume azar del partido ni depende de quién gana.
- La transmisión muestra el total junto al estado del partido. Datos distingue ambas hinchadas. El entretiempo, el resultado, el calendario y el informe conservan la misma cifra. Las actas anteriores quedan sin público registrado.
- El primer comando nuevo fija la revisión de adopción. Las órdenes anteriores mantienen el algoritmo de su momento. El guardado de un partido en vivo utiliza los mismos parámetros que la vista previa.

## Prueba de localía

[Detalle de los 364 partidos](xv/v15/localia.csv). Mismos cruces y semillas de las pruebas [de catálogo](xv/v15/liga.csv) y [con entrenadores](xv/v15/planes.csv), planteles frescos y sin derrotas acumuladas. Las dos muestras recorren el mismo calendario. Comparan una configuración de juego, no 364 partidos reales independientes.

| Muestra | Triunfos locales antes | Triunfos locales ahora | Diferencia media absoluta antes y ahora | Goleadas de 35 o más antes y ahora |
|---|---:|---:|---:|---:|
| Catálogo | 84/182 | 96/182 | 17,42 → 17,19 | 15 → 17 |
| Planes IA | 83/182 | 99/182 | 19,59 → 20,35 | 30 → 30 |
| Combinada | 167/364 | 195/364 | 18,50 → 18,77 | 45 → 47 |

Se descartó un impulso de 0,18 porque daba 212 victorias locales. Con 0,09, el local ganó el 53,57 % frente al 45,88 % previo, con 8 empates. El aumento observado de 7,69 puntos porcentuales supera los cinco orientativos. Los tantos totales medios pasaron de 59,43 a 58,04. Conviene repetir con otras semillas y temporadas antes de ajustar otra vez.

La simulación resumida reemplaza el antiguo extra de 0,035 por 0,0288 en cada oportunidad de try y admite una penalización por mala racha. Con dos equipos iguales y probabilidad base de 0,34 por oportunidad, la probabilidad de ganar pasa del 48,60 % en cancha neutral al 53,94 % de local. El cálculo incluye empates, conversiones y penales.

Desde `prototypes/a1` con Node 22.16 y Chromium disponible para la última prueba, ejecutar

```sh
node --experimental-strip-types --test support.test.mjs evolution.test.mjs
node --experimental-strip-types diagnostics/home.mjs 0 1 league
node --experimental-strip-types diagnostics/home.mjs 0 1 coached
node diagnostics/fixture-live.cjs
```
