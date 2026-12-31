# Living Rugby · bitácora y guía de continuidad

31/12/2026. Base verificada en origin/corcho/playable-consolidation, b59f975 (PR 63). Rama de trabajo corcho/living-rugby. **No desplegar avances parciales.** Consultar primero el último bloque de este documento y STATE.md, comparar con git log y el estado real de Actions.

## Fase 0 · auditoría

- XV16b. match/spatial, contact y world controlan movimientos, impactos, posesión y límites. match-motion interpola las cintas y agrega oficiales. replay indexa muestras y tantos. pitch aplica encuadre, acciones y animación. Conservar esa frontera, sin consumir azar de partido.
- athlete ya resuelve pies, brazos, postura, grip, impacto y hombros de la ronda. DIRECT, HIPS, BOTH, RAISE, HEAD, SHIRT, LOOK y CALL existen. La arenga usa un seno de 4,3 rad/s y anula los gestos de escucha. Las vinchas son el cuarto peinado de cuatro y la barba está ligada al tercero. Hay cinco tonos elegidos por módulo. Conservar todos, independizar los rasgos y separar gesto de indumentaria.
- ground cachea césped, bancos y seis filas. Mezcla visitantes al azar. club/support calcula una única puerta previa que se congela en confirmed y alimenta gameCash. Conservar ese origen y las cintas antiguas. club/press ya clasifica clásicos. No hay una fase final jugable en este calendario.
- life contiene motivación, liderazgo, capitán y vice. staff contiene adultos simulados. La interfaz desk/camp/community se reconstruye con cada acción. Identidad por ID, miniaturas acotadas, editor antes de crear y en preferencias. Guardar por transición de career, conservar al renovar. Nunca deducir rostros por nombre.
- evolution y finances parten de 35 para todos. STARTER y COMMUNITY explican un salto de 11 para el usuario, mientras los rivales sólo varían cada cuatro partidos. nextMembership acelera sobre 45. No trasladar valores altos a esa curva sin recalibrar. Usar adopción por revisión como pressFrom con proyección, confirmación y verificación iguales.

## Referencia reproducible

Desde prototypes/a1 con Node 22.16, Playwright y CHROME_BIN, correr node --experimental-strip-types diagnostics/graphics.cjs /tmp/base pair-coached 16b. Para comparar, fijar clientWidth y clientHeight a 852 y 393 (el CSP del servidor rechaza estilo inline), DPR 2, tomar performance.now antes y después de dibujar cada secuencia, dividir por número de muestras. Base de 19 secuencias en Chromium headless, mediana 0,83 ms por llamada de dibujo, sin lectura PNG ni espera de GPU. Es una microprueba, no FPS de teléfono.

## Punto de reanudación A

Auditoría y referencia listas. Próximo paso: reputación y puerta versionadas, identidades, retratos y DT, gestos, público, sonido, pruebas, revisión visual y PR. Verificar primero si ya hay avances posteriores en la rama. Sin cambios productivos aún.
