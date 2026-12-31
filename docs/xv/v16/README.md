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

Las dos últimas requieren Playwright y CHROME_BIN. Los archivos JSONL incluyen índice de partido, hash del registro, marcador, decisiones de penal con distancia redondeada, segundo y margen, y conteos de eventos. SKILL cuenta gestos. EVASION incluye también hand-offs y topetazos. Su cociente no representa una tasa de éxito. TACKLE cuenta contactos iniciados, incluidos los que terminan en descarga. XV15 no rotulaba por separado todos los intentos fallidos ni los contactos parciales. El origen del try es el último cambio de posesión detectado, no una clasificación causal de la jugada. Ver la comparación en el PR 61.

A 6 m/s, tras un segundo de giro hacia un objetivo perpendicular, el avance lateral medio fue 1,73 m para pilares izquierdos y 2,66 m para wings derechos. Los alas 6 de la muestra promediaron 85,08 en su puesto, 85,04 como 7, 60,28 como 13 y 47,56 como 10. Son resultados del modelo. No se usaron como estadísticas del rugby real.

En Chromium horizontal se revisaron las capturas de SIC y Regatas, desde el contacto inicial hasta el ruck, la ronda y la salida. La transmisión Belgrano Athletic 29–19 San Cirano llegó a 80:00, produjo siete repeticiones y conservó el marcador en el archivo. El reloj virtual no permite inferir los FPS en un iPhone.

## San Cirano

[Formación de semifinales](https://www.rugbychampagneweb.com/urba/primera-division-a/las-formaciones-de-las-semifinales-de-primera-a) y [crónica contra San Albano](https://www.rugbychampagneweb.com/urba/primera-division-a/san-cirano-sufrio-pero-le-gano-en-su-visita-a-san-albano-y-sigue-en-la-cima-de-la-tabla-de-posiciones). Se respeta a Nicolás Sánchez como apertura. Juan Ignacio figura por separado en la crónica, sin confirmación suficiente para modificar la lista de 2027. Lucas Gordillo figura de suplente. El dato de centro proviene del usuario. La ficha muestra 12 y reconoce igual familiaridad como 13 sin afirmar titularidad en un canal concreto. Se redistribuye su perfil sintético manteniendo la valoración técnica ponderada y el identificador original.
