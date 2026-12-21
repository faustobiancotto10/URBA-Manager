# Corcho · retomar acá

Leer AGENTS.md, CORCHO.md, STATE.md y MEMORY.md de la rama vigente. Un solo escritor. Objetivo exclusivo de esta etapa, calidad de partido XV de Primera. Conservar carrera, IndexedDB, clubes, fixture y planteles. No subir el video personal del usuario. Las capturas de docs/xv son del propio Canvas.

## Estado de entrega y primer paso

- **V7 publicada en Pages**: `f49c1ed6192a` (`corcho/playable-consolidation`, merge de [PR 31](https://github.com/faustobiancotto10/URBA-Manager/pull/31), CI `50725684429`, deploy Pages run `50726779490`). Verificado en vivo en [la demo](https://faustobiancotto10.github.io/URBA-Manager/playable/) (`urba-build=f49c1ed6192a`, `style.f49c1ed6192a.css`, `rugby-spatial-v7`, reloj, pausa, avance a `80:00`, recarga e informe reproducible `Final 53 : 18`, cero errores de consola). Ver [informe y tabla V6 vs V7](MOTOR-XV-V7.md).
- **V6 previa**: `8873c5bb3a69` ([PR 30](https://github.com/faustobiancotto10/URBA-Manager/pull/30), CI `50722302221`, deploy `50723191615`). No fusionar PR 24 contra `main` ni tocar PR 23.
- Desde `prototypes/a1` con Node 22.16.0 ejecutar `npm ci --ignore-scripts`, `npm run check`, `node playable/browser-check.mjs`, y `browser-check.mjs` de `persistence`, `integration` y `career`. Para diagnóstico rápido usar `node --experimental-strip-types --test laws.test.mjs` y `node --experimental-strip-types diagnostics/law-audit.mjs 7 3` (comparar con `6 3`).

## Orden de trabajo restante tras V7

1. **Dispositivos físicos**: validar Safari en iPhone y Chrome en Android físicos (rotación durante reproducción, áreas seguras, gestos nativos, entrada/salida repetida de cine y rendimiento sostenido).
2. **Arbitraje avanzado**: free kicks, try penal, obstrucción, tiempo cumplido con pelota viva (continuar fase hasta pelota muerta), gestión de capitanes y permiso diferido de reingreso tras amarilla en pelota muerta. Verificar reglamentación URBA 2027 oficial antes de habilitar reemplazo por roja.
3. **Patadas abiertas**: separar grubber, sombrerito y cruzada con persecución diferenciada de la cobertura y devolución de pelota tras tiro muerto.
4. **Locomoción y visual**: captura de secuencias a 1× del Canvas en V7 para confirmar visualmente cámara elevada de scrum/lineout, agarres ligados, anillo del ruck, asistentes y transferencia de mano.
5. **Táctica y calibración**: ampliar muestras contra más rivales y cambios de plan, revisar goles/diferencias amplias en algunos cruces (`territory 1`, `balanced 2`) y contrastar contra datos adultos comparables sin atribuir métricas simuladas a clubes reales.

## Compatibilidad

Las partidas reconstruyen el acta desde semillas. No cambiar decisiones, orden del RNG ni eventos de un modelo ya publicado (`v3`, `v4`, `v5`, `v6` tienen hashes fijados en pruebas). Para el siguiente cambio deportivo posterior a publicar V7 crear `rugby-spatial-v8` y fijar el hash V7. Mantener las listas de módulos de los tres servidores. El seguimiento guarda treinta posiciones estables y usa bit 8192 para ausencia. No quitar elementos de la fila ni sumar minutos de sancionados. La reproducción debe consumir los eventos sin inventar acciones.
