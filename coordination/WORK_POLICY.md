# Regla operativa: Chat-first, entregables amplios y cierre real
Mandato humano explícito, 17/12/2026. Regla comunicada en [foro operativo #2](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7828100103). Aplica desde esa orden a todos los roles y encargos manuales autorizados; esta rama documenta su permanencia en main tras revisión e integración.

## 1. Modo por capacidad, no duración
- Chat es preferido para investigación, diseño, análisis, documentación, programación mediante GitHub y revisión, incluso si son complejos o largos. Verificar permisos, lectura/escritura y capacidad real de prueba; no atribuir modelo exacto o rendimiento por intuición.
- Work/Codex cuando sea necesario ejecutar/compilar, probar navegador, interactuar con entorno de desarrollo, o cuando una limitación concreta impida terminar desde Chat. GitHub Actions cuando el encargo lo autorice. No imponer Work por número de pasos ni fijar agente a una cuenta.
- Escalar solo lo que falta: checkpoint, SHA, pruebas hechas, bloque exacto, siguiente acción y modo requerido. Mantener el resto de trabajo ejecutable. No prometer trabajo en segundo plano ni ejecución ausente.

## 2. Mandatos por resultado
Corcho define entregables funcionales amplios; ejemplos tras habilitación de producto: motor de partido completo, calendario/tabla/bonus, ciclo de jugador, gestión de clubes, UI navegable. No convertir estos ejemplos en autorización actual. Cada mandato explícito incluye role, taskId, READY o WAIT/BLOCKED y motivo, alcance, base SHA, rama/paths cuando corresponda, dependencias, criterios de aceptación, pruebas, exclusiones, facultades y gate de entrega. Identificar el estado del encargo en foro, no inventar estados del ledger. Un mandato READY puede ser manual durante PILOT_DRAFT.

## 3. Una activación por objetivo
1. Leer main, rol, aprendizaje, foro y último mandato; confirmar dependencia, permisos, sesión/ocupación y START o RESUME.
2. Descomponer internamente el resultado; investigar/diseñar, implementar, comprobar, corregir y repetir pruebas dentro del alcance. No pedir confirmación por decisiones rutinarias ni nuevos puntos para subtareas, tests fallidos o errores solucionables. Guardar checkpoints recuperables en GitHub sin multiplicar mandatos.
3. Detener solo si terminó, falta una autorización/dependencia/capacidad real, existe conflicto de propiedad, o se agota efectivamente la capacidad de sesión. Si queda trabajo posible dentro del alcance, continuar. Para bloqueo, documentar lo resuelto, prueba del impedimento, checkpoint y acción mínima que lo destraba. No falsear ejecución.
4. Entregar HANDOFF/CESE con resultados y SHA exacto, evidencia de pruebas, alcance, límites, aprendizaje y estado real del PR. QA independiente revisa el entregable completo, no cada microcommit; una corrección dentro del mismo alcance puede ejecutarse con el mandato que la habilite, y se revisa el delta nuevo sin heredar aprobación a otro SHA.

## 4. Encargo vs ronda vs PR
| Estado | Significado |
|---|---|
| R000 PILOT_DRAFT | Piloto sin claims productivos; permite mandatos manuales explícitos. No es una orden de esperar para todos. |
| Mandato READY | Encargo ejecutable con autorización y dependencias satisfechas. No es estado VERIFIED del ledger. |
| WAIT/BLOCKED | Falta dependencia o autorización concreta, no una espera genérica. |
| PR Draft | Trabajo parcial que todavía no solicita revisión final. |
| PR Ready for review | Entregable completo dentro de su alcance, evidencia disponible; revisión pendiente o ya registrada. |
| APPROVED | Dictamen nativo independiente para SHA y alcance específicos. |
| Merge | Integración autorizada por separado y verificada, no automática por Ready. |

Al entregar completo, abrir PR normal (draft=false) o usar Mark ready for review, verificar estado remoto. Si falta permiso, avisar a Javi/Corcho para esa transición, sin repetir el trabajo. Si hay defectos bloqueantes sin resolver, no fingir que está completo: Draft y checkpoint con causa explícita. Si el entregable es un prototipo acotado, puede estar Ready aunque el producto futuro no esté completo. No marcar PRs históricos absorbidos o abandonados como Ready; registrar procedencia y cerrar solo bajo mandato. No confundir no-draft con mergeable, APPROVED, adopción o publicación.

## 5. Controles preservados y medición
Mantener un escritor manual activo a la vez mientras no se verifique exclusión; investigación/diseño/revisión independientes pueden avanzar en paralelo bajo mandato y sin competir por escrituras de rama. Los roles siguen portátiles. No modificar arquitectura, alcance mayor, permisos, gasto, visibilidad o publicación sin autorización correspondiente. R000, autoridad de claims y gates de QA/merge no cambian con esta regla. Corcho mide por entregable: pruebas superadas, defectos reabiertos, intervención humana, capacidad que obligó a cambiar de modo, costo/tiempo observado si disponible; no inventar cifras ni imponer duración mínima. Priorizar primer partido jugable y no convertir coordinación en trabajo principal.
