# Interfaz horizontal y semana de M19

Base de trabajo bb13174be42a, confirmada en la etiqueta urba-build de Pages. El programa de la Primera de 2027 y los módulos del motor XV13, repeticiones, capitanes y banco pertenecen a esta base.

## Diagnóstico

San Cirano, TOP14_RATED, universo m19-audit y semilla 00112233445566778899aabbccddeeff, Node 22.16.0. Se ejecutaron PLAY de Primera, RIVALS y CLOSE_WEEK para la fecha 1. En M19 A el club pasó a la segunda fecha con cero resultados y la tabla sumó seis encuentros de siete. M19 B, C y las letras de M17, M16 y M15 mostraron los siete encuentros de cada grupo.

En players/academy-league.mjs la condición own && !tableOnly omite explícitamente al club de M19 A. El único camino que genera su resultado es ACADEMY_PLAY para la ronda vigente. El cierre de career/career.mjs avanza el día sin invocarlo. Las partidas verifican el historial desde el origen. Hay que preservar los comandos previos y recuperar solo los encuentros faltantes.
