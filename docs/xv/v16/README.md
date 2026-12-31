# XV16 · Partido y puestos

## Diagnóstico y cambios

- XV15 elegía al marcador por cercanía estimada y podía ordenarle correr en dirección opuesta tras un amague. Ahora compara trayectorias con tiempo de reacción, vuelve a asignar al superado y protege el hombro interior sin abandonar a un receptor próximo. Se conservan el péndulo, los postes y la cobertura profunda.
- El vector de carrera se corregía con un límite de aceleración común. En juego abierto se reparte la tracción entre frenado y giro según agilidad, desgaste y tamaño corporal. La masa relativa deriva del perfil físico sintético, sin asignar kilos reales.
- Antes el desenlace del tackle y el avance se calculaban por separado. El intercambio de impulso, agarre y equilibrio condicionan la velocidad compartida, el avance, la ayuda, la reincorporación y la animación del impacto. Se mantienen los offloads, la disputa y el ruck existentes.
- El plan automático podía convertir la preferencia del entrenador en una orden. El capitán estima el valor de cada alternativa según marcador, reloj, viento, alcance, presión, efectivos y rendimiento de las formaciones. Las órdenes explícitas conservan prioridad dentro de los límites reglados del simulador. La ejecución tiene sus propias tiradas.
- La conversión compartía la espera de los penales. Ahora el equipo que recibió el try se reúne detrás de la línea y el que anotó se desplaza para recibir la salida. Se conserva la carga de dos defensores habilitados.
- La interfaz y el adaptador exigían el puesto original. Se puede intercambiar titulares y suplentes. El motor conserva el físico y aplica la adaptación en los atributos del partido. El indicador usa las ponderaciones técnicas por familia de puestos, afinidad, versatilidad, experiencia y práctica. Los datos se derivan al leer partidas antiguas. Los minutos confirmados, la práctica opcional y las sesiones afines del staff alimentan el aprendizaje. El scrum pasa a ser sin oposición si falta habilitación específica. No se simulan todas las sanciones administrativas posibles por falta de primeras líneas.

## Comprobaciones

Ejecutar en prototypes/a1 con Node 22.16.0. Cada corrida de liga cubre los 182 partidos de ida y vuelta a disponibilidad inicial, sin acumular fatiga entre fechas. Las 24 pruebas adicionales cambian semillas y planes. Cada versión deriva su generador del mismo conjunto de semillas maestras y de su identificador de motor. Las secuencias internas pueden divergir. El perfil corregido del suplente de San Cirano es una diferencia de datos intencional.

```sh
node --experimental-strip-types --test xv16.test.mjs
node --experimental-strip-types diagnostics/xv16.mjs 15 > /tmp/15.jsonl
node --experimental-strip-types diagnostics/xv16.mjs 16 > /tmp/16.jsonl
node diagnostics/xv16-report.mjs /tmp/15.jsonl /tmp/16.jsonl
node --experimental-strip-types diagnostics/xv16-profiles.mjs --cpu
node --experimental-strip-types diagnostics/graphics.cjs /tmp/frames pair-coached 16
node --experimental-strip-types diagnostics/live-broadcast.cjs
```

Las dos últimas requieren Playwright y CHROME_BIN. Los archivos JSONL incluyen índice de partido, hash del registro, marcador, decisiones de penal con distancia redondeada, segundo y margen, y conteos de eventos. SKILL cuenta gestos. EVASION incluye también hand-offs y topetazos. Su cociente no representa una tasa de éxito. TACKLE cuenta contactos iniciados, incluidos los que terminan en descarga. XV15 no rotulaba por separado todos los intentos fallidos ni los contactos parciales. El origen del try es el último cambio de posesión detectado, no una clasificación causal de la jugada. La comparación se detalla a continuación.

A 6 m/s, tras un segundo de giro hacia un objetivo perpendicular, el avance lateral medio fue 1,73 m para pilares izquierdos y 2,66 m para wings derechos. Los alas 6 de la muestra promediaron 85,08 en su puesto, 85,04 como 7, 60,28 como 13 y 47,56 como 10. Son resultados del modelo. No se usaron como estadísticas del rugby real.

En Chromium horizontal se revisaron las capturas de SIC y Regatas, desde el contacto inicial hasta el ruck, la ronda y la salida. La transmisión Belgrano Athletic 29–19 San Cirano llegó a 80:00, produjo siete repeticiones y conservó el marcador en el archivo. El reloj virtual no permite inferir los FPS en un iPhone.

## San Cirano

[Formación de semifinales](https://www.rugbychampagneweb.com/urba/primera-division-a/las-formaciones-de-las-semifinales-de-primera-a) y [crónica contra San Albano](https://www.rugbychampagneweb.com/urba/primera-division-a/san-cirano-sufrio-pero-le-gano-en-su-visita-a-san-albano-y-sigue-en-la-cima-de-la-tabla-de-posiciones). Se respeta a Nicolás Sánchez como apertura. Juan Ignacio figura por separado en la crónica, sin confirmación suficiente para modificar la lista de 2027. Lucas Gordillo figura de suplente. El dato de centro proviene del usuario. La ficha muestra 12 y reconoce igual familiaridad como 13 sin afirmar titularidad en un canal concreto. Se redistribuye su perfil sintético manteniendo la valoración técnica ponderada y el identificador original.

## Comparación observada

Se completaron 412 partidos distintos por versión e índice combinados, más repeticiones de control. Los 29 casos donde aparece San Cirano en XV16 se recalcularon tras corregir su plantel. Las columnas de 24 encuentros usan la muestra de control con planes de entrenador. El conteo de tries excluye los tries penales.

El margen medio se mantuvo casi igual en la liga. Hubo 15 goleadas en XV15 y 25 en XV16. En la otra muestra hubo 4 y 3 respectivamente. La variación entre muestras impide afirmar una mejora del equilibrio. Bajaron los quiebres y los penales lejanos a palos. Los tackles que hacen retroceder al portador más de 45 cm bajaron mucho, aumentaron las ayudas y subió el avance neto. Conviene contrastar esa distribución con video y revisar la respuesta al choque frontal antes de volver a ajustar la fuerza.

|Por partido|XV15 (182)|XV16 (182)|XV15 (24)|XV16 (24)|
|---|---:|---:|---:|---:|
|Puntos|56.21|53.31|68.17|56.21|
|Margen absoluto|17.42|17.24|18.67|18.46|
|Goleadas ≥35 (%)|8.24|13.74|16.67|12.50|
|Tries|7.98|7.54|9.88|8.17|
|Penales a palos|2.07|1.97|1.67|1.25|
|Touch|12.10|13.92|10.21|17.96|
|Scrum|0.10|0.07|0.08|0.00|
|Rápido|3.19|4.43|2.46|4.13|
|Gestos de evasión|52.90|50.00|46.21|44.04|
|Evasiones registradas|32.42|30.08|31.96|27.75|
|Limpias|s/d|6.15|s/d|5.83|
|Parciales|s/d|11.66|s/d|11.33|
|Caídas del defensor|s/d|2.55|s/d|2.25|
|Topetazos ganados|4.89|6.16|3.38|4.42|
|Hand-offs ganados|4.16|3.51|4.71|3.83|
|Contactos de tackle|378.65|384.12|337.67|342.92|
|Con ayuda|106.69|137.85|90.46|118.88|
|Dominantes|74.73|14.24|65.29|11.25|
|Avance|104.36|109.66|96.54|97.75|
|Disputa|199.57|260.21|175.83|233.92|
|Frontal|133.14|129.57|118.88|115.00|
|Lateral|100.26|103.23|88.79|92.38|
|Diagonal|95.66|97.86|81.83|85.17|
|Persecución|49.58|53.46|48.17|50.38|
|Quiebres|13.54|12.21|14.92|12.33|
|Offloads|12.31|15.00|9.13|12.54|
|from_RECEPTION|4.48|4.13|5.67|5.08|
|finish_RUN_IN|3.66|3.51|4.75|3.92|
|finish_PRESSURE_DIVE|1.14|1.10|1.29|1.29|
|from_HIGH_BALL|1.82|2.13|1.96|1.79|
|finish_SLIDE|0.18|0.16|0.29|0.29|
|from_TURNOVER|1.07|0.89|1.38|0.96|
|finish_DIVE|1.55|1.42|1.96|1.33|
|finish_CENTRE|0.40|0.22|0.50|0.17|
|from_RESTART|0.53|0.36|0.75|0.33|
|finish_PLACE|0.04|0.03|0.04|0.00|
|finish_CONTACT|0.67|0.65|0.71|0.50|
|finish_REACH|0.26|0.37|0.29|0.67|
|finish_LOOSE|0.04|0.05|0.00|0.00|
|from_PICKUP|0.08|0.04|0.13|0.00|
|finish_CORNER|0.04|0.02|0.04|0.00|
|Metros netos por contacto medido|0.59|0.99|0.64|1.00|
|Palos / decisiones · A más de 40 m|42/2657|19/2751|0/346|1/436|
|Palos / decisiones · Últimos 2 min, perdiendo por 4–7|0/13|0/18|0/3|0/1|
|Palos / decisiones · Últimos 5 min, ganando por 1–3 y dentro de 35 m|2/5|5/12|0/0|0/0|

Se probó además La Plata contra Atlético del Rosario con intercambio del 1 y el 14 sin sustituciones. El wing completó 80 minutos de pilar y los 21 scrums fueron sin oposición. Una ventaja llamada durante un apoyo podía dejar al grabador con una referencia al portador ya liberada por la decisión arbitral. La repetición ahora exige un apoyo activo y el motor cancela el gesto al volver a la infracción.
