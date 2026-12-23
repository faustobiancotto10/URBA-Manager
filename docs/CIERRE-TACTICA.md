# Cierre de táctica V3

## Ejecución entrenada · actualización sobre 1339fc16595b

Las próximas partidas dirigidas y ensayos con biblioteca v2 usan ejecución 3. Un libro v1 pasa a v2 al guardarlo en la pizarra. No hace falta empezar una carrera. PLAY fija el algoritmo en la entrada del diario. Los partidos ya jugados y sus repeticiones conservan la versión que tenían. No editar comandos históricos.

La práctica conjunta y de los involucrados, el pase y la toma de decisiones influyen en sostener la llamada. La preparación alcanza su peso máximo a 32 puntos de familiaridad media si pase y decisiones promedian al menos 11. Es un parámetro de juego. El motor prioriza apoyos alternativos para limpiar el ruck, prepara profundidad antes de la salida y proyecta el punto de encuentro con la aceleración, la velocidad y la fatiga del receptor. El portador prioriza el pase previsto si llega a tiempo. En el redoble el centro corta adentro, el pasador da la vuelta y el pase de retorno espera a que gane el exterior. Se conservan los controles de distancia y dirección, la física de vuelo, la defensa, los errores y los tackles.

### Prueba de secuencias completas

[30 partidos y cortes por paso](validacion/ejecucion-pizarra.jsonl). Comparación emparejada en 12 partidos por versión con cuatro cruces Top 14 de atributos proyectados. Se usa una sola jugada por partido para provocar repeticiones. Las posesiones divergen con las decisiones. Un inicio es una llamada con portador que inició el patrón. Se exige cada pase y recepción en el orden completo, incluida la alternativa prevista. El inicio por el segundo eslabón no cuenta como éxito. La métrica no mide ganancia territorial ni tries.

| Patrón | Anterior | Actual | Actual, solo principal |
|---|---:|---:|---:|
| Cruce | 18/327 (5,5%) | 190/287 (66,2%) | 190/287 |
| Salteo | 62/290 (21,4%) | 197/305 (64,6%) | 178/305 |
| Redoble | 6/319 (1,9%) | 144/257 (56,0%) | 144/257 |
| Total | 86/936 (9,2%) | 531/849 (62,5%) | 512/849 |

Hubo 1002 llamadas nuevas, de las que 849 iniciaron y 531 completaron la secuencia. En seis partidos adicionales se usó rehearse con tres sesiones de 60 minutos, asistencia completa y los mismos titulares, sin asignar el porcentaje manualmente. Con 33 de coordinación completaron 281/473 (59,4%). El redoble en esta segunda muestra quedó en 72/149, con 35/56 por abierto y 37/93 por ciego. Queda variabilidad entre rivales y lados. No extrapolar a todas las rutas libres, formaciones o niveles de práctica.

Desde prototypes/a1 con Node 22.16.0 y NODE_OPTIONS=--experimental-strip-types, ejecutar estas dos series. El diagnóstico comprueba el receptor de cada envío contra los eventos reales.

```sh
for v in 2 3; do
  node diagnostics/execution.mjs "$v" 55 705 1 1
  node diagnostics/execution.mjs "$v" 60 706 -1 2
  node diagnostics/execution.mjs "$v" 65 709 -1 5
  node diagnostics/execution.mjs "$v" 70 710 1 3
done
SESSIONS=3 node diagnostics/execution.mjs 3 0 711 1 0
SESSIONS=3 node diagnostics/execution.mjs 3 0 712 -1 4
node --test playbook.test.mjs strategy.test.mjs
```

## Antecedentes del PR 44

Base jugable 2727b4f56583d350e6e44d822c17f51e8828e566. Los PR 42 y 43 ya se integraron. No restaurar encima la copia parcial anterior a la pizarra. Ver la matriz de docs/TACTICA-XV.md y el proyecto integral V3 de diciembre de 2026.

1. Recuperado diagnostics/strategy-controls.mjs, ejecutable desde prototypes/a1 con Node 22.16.0 y NODE_OPTIONS=--experimental-strip-types. Compara cada ajuste por separado y verifica el caso inactivo. La semilla es el tercer argumento.
2. Pendientes identificados al comenzar, sincronización de redoble y práctica, ramificación, reparto semanal, informes por rol y regresión. Conservar la versión 1 en el diario y las repeticiones anteriores. El candidato solo se integra tras probarlo.

## Ejecución y editor

La biblioteca v2 incorpora curvas de longitud parametrizada y ramas con sus propias rutas, tiempos y acciones. Límite de tres niveles y doce alternativas por jugada. Usar Avanzado → Pelota → Alternativa → Continuar con el dorsal. Aplicar rama vuelve al padre. El ensayo ideal se reproduce desde el portador de cada rama. En partido solo se entra si recibe realmente la segunda opción. En Rutas → Nodos elegir un punto posterior al inicio y ajustar Curva lateral. El editor actualiza una biblioteca v1 al guardar en la pizarra. El diario conserva las instrucciones de cada partido.

Redoble sincronizado con el pase real y la posición del centro, lectura temprana si hay receptor viable. En el caso 710 entrenado hubo 4 devoluciones completas en 100 inicios (antes 0 en 104). Todavía infrecuente. [Resultados por semilla](validacion/cierre-jugadas.jsonl). Probados guardado de rama y recarga con 60 minutos de práctica. Ejecutar node diagnostics/board.cjs y node --test playbook.test.mjs. COMPILER=1 node diagnostics/moves.mjs reproduce la prueba anterior.

## Práctica y controles

Con biblioteca v2, en Entrenamiento elegí dos módulos distintos y el reparto. El comando permite hasta siete y exige 100% exacto. Las fracciones acumuladas se redondean conservando los minutos de asistencia. Se registra trabajo por pareja en Jugadas y Formaciones. El motor usa la coordinación de los socios en la jugada y del lanzador y levantadores con el saltador. La familiaridad de la jugada decae 5% por semana completa después de dos de gracia sin práctica. Es un parámetro de diseño. No se eliminan minutos históricos. En Chromium, node diagnostics/board.cjs --split confirmó que de 60 minutos quedaron 45 en Jugadas después de recargar. El partido terminó 49 a 12 y se abrió su archivo.

[61 contrastes](validacion/cierre-controles.jsonl) con semilla 705. Ejecutar node diagnostics/strategy-controls.mjs desde prototypes/a1. Un cambio de log confirma sensibilidad, no su calidad ni la dirección del efecto. COMPILER=1 reprodujo exactamente las 15 filas de cancha-jugadas.jsonl.

## Qué retomar después de esta entrega

| Área | Comprobación | Alcance |
|---|---|---|
| Decisiones | diagnostics/strategy-controls.mjs | 61 cambios en el log con plan activo. Se comprueba igualdad al resolver el plan inactivo, no se simulan 61 partidos negativos. No cubre cada combinación posible. |
| Variantes | diagnostics/branch.mjs y playbook.test.mjs | Con oposición, 10 continuaciones desde el 12 tras recibir la segunda opción. Un envío al 15 y una recepción. Dos niveles probados en el validador. |
| Pizarra y móvil | diagnostics/board.cjs --split | Chromium 143 automatizado, 852×393 y 393×852, dibujo, corrección, deshacer y rehacer, alternativa, curva, planes A y B, ensayo, entrenamiento, recarga, órdenes y archivo. Sin retroceso en directo. 9 repeticiones, 8 retornos automáticos y uno manual. El reloj virtual no sirve para medir FPS. |
| Análisis | match/spatial.mjs y playable/coaching.mjs | Separación media de pares del mismo pod al organizar la fase, roles por dorsal con sustituciones, motivos de corte con clips. Las categorías son descriptivas. Una ventana vencida no prueba que el jugador leyó mal. No se infiere intención ni se calcula xP. |
| Compatibilidad | diagnostics/perf-xv.mjs | 100/100 sin órdenes. Ver PERFORMANCE.md. Al guardar en pizarra solo se actualiza el libro actual. Se conservan los partidos fijados y sus reglas de ejecución. |

En Chromium se verificó la carrera de San Cirano ante Belgrano. El panel de datos registró los dos equipos, el plan del banco, los cortes y las distancias. Si hay cambios sin confirmar en Sistema se advierte antes de dirigir o entrar en el partido manual. El ensayo toma la práctica por jugador y del pack de la carrera.

El cruce base terminó 19 veces en 130 inicios frente a 5 en 108. El salteo terminó 26 en 88 frente a 43 en 119. En el redoble espejado hubo 0 en 75. La muestra no permite garantizar una mejora uniforme. Antes de ajustar ventanas, medir por lado, posición del 12 al recibir, tiempo hasta el tackle, cobertura del 13 y oposición en más semillas. No garantizar una devolución mediante pases imposibles. Pendientes de campo, pinza y fluidez en iOS/Safari y Android físicos, calibración por especialista y balance estadístico entre estilos. Las curvas usan un control lateral por tramo, sin edición independiente de ambas tangentes.
