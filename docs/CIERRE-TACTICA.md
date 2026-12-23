# Cierre de táctica V3

Base jugable 2727b4f56583d350e6e44d822c17f51e8828e566. Los PR 42 y 43 ya se integraron. No restaurar encima la copia parcial anterior a la pizarra. Ver la matriz de docs/TACTICA-XV.md y el proyecto integral V3 de diciembre de 2026.

1. Recuperado diagnostics/strategy-controls.mjs, ejecutable desde prototypes/a1 con Node 22.16.0 y NODE_OPTIONS=--experimental-strip-types. Compara cada ajuste por separado y verifica el caso inactivo. La semilla es el tercer argumento.
2. Pendientes de la base, sincronización de redoble y práctica, ramificación, reparto semanal, informes por rol y regresión. Conservar la versión 1 en el diario y las repeticiones anteriores. El candidato solo se integra tras probarlo.

## Ejecución y editor

La biblioteca v2 incorpora curvas de longitud parametrizada y ramas con sus propias rutas, tiempos y acciones. Límite de tres niveles y doce alternativas por jugada. Usar Avanzado → Pelota → Alternativa → Continuar con el dorsal. Aplicar rama vuelve al padre. El ensayo ideal se reproduce desde el portador de cada rama. En partido solo se entra si recibe realmente la segunda opción. En Rutas → Nodos elegir un punto posterior al inicio y ajustar Curva lateral. El editor actualiza una biblioteca v1 al guardar en la pizarra. El diario conserva las instrucciones de cada partido.

Redoble sincronizado con el pase real y la posición del centro, lectura temprana si hay receptor viable. En el caso 710 entrenado hubo 4 devoluciones completas en 100 inicios (antes 0 en 104). Todavía infrecuente. [Resultados por semilla](validacion/cierre-jugadas.jsonl). Probados guardado de rama y recarga con 60 minutos de práctica. Ejecutar node diagnostics/board.cjs y node --test playbook.test.mjs. COMPILER=1 node diagnostics/moves.mjs reproduce la prueba anterior.
