# Finanzas y valoración de jugadores

Esta versión amplía las partidas del Top 14. Los montos en pesos, las empresas y las condiciones son parámetros ficticios del juego.

## Elegir un sponsor

En Finanzas → Sponsors se comparan el anticipo, el ingreso fijo, el premio trimestral y la salida anticipada. La primera ventana de objetivos empieza al firmar y termina al tercer cierre. La pantalla indica cuántos partidos quedan en esa ventana. Se puede firmar un contrato por vez.

| Oferta | Plazo | Anticipo | Fijo mensual | Premio por trimestre | Salida |
| --- | ---: | ---: | ---: | --- | ---: |
| Cooperativa Sur | 18 meses | $9 M | $8,2 M | Sin condiciones | $13 M |
| Pampa Motor | 9 meses | $14 M | $5,5 M | $21 M por al menos tres triunfos de Primera | $19 M |
| Río Equipamientos | 12 meses | $10 M | $6,8 M | $13,5 M por acumular público de local equivalente a la mitad del padrón al firmar | $16 M |

San Cirano con 2.500 socios necesita 1.250 espectadores acumulados cada trimestre. El objetivo se mantiene aunque el padrón cambie. El premio se paga una sola vez al cierre de cada trimestre y el avance vuelve a cero. El contrato vence después del último pago. La comparación a doce meses incluye el anticipo y limita las cuotas al plazo contratado. Los máximos suponen que se consiguen todos los premios, algo que depende del calendario.

## Ingresos, gastos y previsión

* Cuotas reparte el padrón en grupos de veinte con dos infantiles, tres juveniles, doce activos y tres familiares. El resto se cuenta como activos. Las tarifas base de $3.000, $4.000, $6.000 y $10.000 conservan el promedio previo de $6.000. Cada tarifa admite una variante social y otra plena de $1.000 menos o más. El precio modifica la retención mensual hasta un 0,25 % del padrón. Durante una racha muy mala prevalece la caída por resultados.
* En casa se estiman entradas pagas para el 32 % del público a $5.000, buffet para el 45 % a $3.000 y merchandising para el 4 % a $12.000. Cada visita cuesta $1,2 M en traslados. Caja registra esas partidas al confirmar el partido. En Gestión se puede organizar una fiesta por mes con costo y recaudación a la vista.
* Directiva desglosa canchas, gimnasio, vestuarios, equipamiento, atención médica, operación, escuela, servicios y honorarios. La previsión a doce cierres incluye las fechas pendientes, los contratos vigentes y los premios alcanzados. Para los meses de la próxima temporada estima según el calendario actual. No anticipa nuevos contratos, resultados, obras, eventos ni servicios a demanda.

## Inversiones

La comisión renueva el presupuesto de obras en marzo según caja, margen recurrente y reputación. En Directiva se elige un proyecto y una justificación. La comisión revisa la relación entre ambos y si hay caja y presupuesto para la parte del club. El aporte es del 35 % o del 45 % desde 65 de reputación. Se admite una solicitud al mes y una reserva vigente. El aporte se registra al ejecutar la obra, se puede liberar y vence al renovar el presupuesto.

El gimnasio básico cuesta $1,2 M mensuales. Equiparlo requiere $24 M, sube el mantenimiento a $2,1 M y mejora la ganancia física en entrenamientos de Primera un 10 %. El alto rendimiento requiere otros $48 M, cuesta $4,1 M por mes y lleva la mejora total al 22 %. La mejora se aplica también al trabajo delegado.

## Escala y partidas anteriores

La ficha y las comparaciones muestran enteros de 1 a 99. La valoración pondera acarreo, defensa, pase, patadas y ruck según el puesto. El motor conserva su precisión y escala interna para simular y reproducir partidas. Las estrellas de evasión y los porcentajes de estado se mantienen.

La primera orden aceptada con la nueva gestión fija la revisión de adopción. Los cierres anteriores conservan sus reglas y los sponsors existentes siguen vigentes hasta la rescisión. Para verificar desde prototypes/a1 usar las pruebas de business.test.mjs y evolution.test.mjs, además de diagnostics/business.cjs con Chromium y Playwright.

En Primera del Top 14 se calcula cuánto se aparta la valoración técnica de cada jugador de la media de su plantel. Una desviación estándar equivale a dos puntos de GRL, con un máximo de cuatro puntos por encima o por debajo de la valoración vigente del club y un tope de 99. Para planteles con muy poca dispersión se usa una desviación mínima de un punto. La ficha ajusta también los atributos para conservar las especialidades del jugador dentro de esa escala. Los juveniles conservan su progresión propia hasta subir a Primera.
