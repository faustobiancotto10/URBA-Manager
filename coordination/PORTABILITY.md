# Portabilidad y recuperación de agentes — R000
Estado: corrección documental propuesta a partir de la instrucción expresa de Fausto y el incidente PR #8. Aclaración operativa vigente en [foro #2](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7818151223). No habilita ronda ACTIVE, no modifica ledger ni permisos, no autoriza merge ni concurrencia de escritura.

## Cinco identidades distintas
- ROLE: Corcho, Rosendo, Chispa, Juan Cruz, El Melli, Juane, El Andy, Javi, Bottino, Lipo. La misión vive en main y es independiente de persona, dispositivo, modo o chat.
- INSTANCE: una ejecución concreta, con identificador único (rol + sufijo aleatorio generado localmente o identificador único de sesión). No usar login como ID de instancia.
- OPERATOR: colaborador que activa, con login GitHub observado y permisos efectivos. Puede cambiar de rol o de cuenta propia autorizada entre sesiones. No compartir credenciales ni impersonar a otro operador.
- TASK/SLOT: encargo, rama/rutas, base, dependencias y alcance del mandato. Se conserva al cambiar operador.
- CLAIM: ocupación exclusiva temporal; no es identidad de rol ni acceso a GitHub. En R000 solo ledger sintético; las tareas manuales usan mandato y checkpoint, no prometer exclusión de servidor.

## Nuevo chat, sin contexto previo
1. Prompt mínimo: «Sos [rol] en https://github.com/faustobiancotto10/URBA-Manager. Leé AGENTS.md de main y retomá el mandato vigente». Válido para cualquiera de los diez roles. En un proyecto/chat distinto, conexión GitHub propia con permiso de lectura del repo privado; permisos de escritura solo si el encargo lo requiere.
2. Confirmar main SHA, leer AGENTS, BOOT, ronda, PROTOCOL, TOOLING, identidad e índice/archivo de aprendizaje. Consultar foro #2, PRs y ramas vinculados al mandato más reciente aplicable; no fiarse de mensajes de chats anteriores ni de una orden vieja contradicha por una posterior.
3. Identificar encargo y estado: WAIT/entregado (no duplicar), listo bajo mandato (START), en curso por otra instancia (no escribir), recuperable (RESUME tras transferencia). Comprobar dependencias, head exacto, herramienta real y permisos. Si falta escritura, aportar revisión/informe donde esté permitido o declarar bloqueo localizado; si falta acceso a fuente, pedir esa fuente, no inventarla.
4. Registrar START/RESUME en foro con role, instanceId, operatorLogin observado, modo, mandateRef, base/main SHA, branch/head/checkpoint, DL IDs. No publicar secretos. Un punto posterior vuelve a leer estado, no reinicia tarea.
5. HANDOFF: rol, instancia, mandato, login observado, SHA, diff, evidencia, límites, aprendizaje y siguiente dependencia. Toda decisión y checkpoint necesario para continuar debe estar en repositorio/foro, no solo en chat. Si una fuente externa es imprescindible, registrar referencia y disponibilidad; no asumir que otro chat posee adjuntos privados.

## Cambio de operador o recuperación
Una persona puede cerrar sus chats y otra retomar los mismos roles. No reiniciar un trabajo entregado ni repetir pasos ya comprobados. Para tarea en curso, releer head y checkpoint, confirmar cese del escritor anterior y obtener/registrar mandato de transferencia de Corcho; nueva instancia y login, mismo rol/encargo, preservando historia. Si el escritor previo no puede confirmar cese, no asumir exclusión por expiración o cambio de cuenta; aislar rama candidata, investigar o esperar decisión. Para ledger sintético usar reemplazo prerregistrado y validación estricta. No usar force-push ni alterar autoridad.

## QA sin dependencia de una persona
| Situación | Acción |
|---|---|
| Andy en cuenta distinta de escritores, autorizado, rol/sesión independiente | Revisión técnica y, si cumple todos los gates, revisión nativa por SHA exacto. |
| Andy en la misma cuenta de un escritor, pero sesión/rol distinto | TECHNICAL_REVIEW_ONLY: analizar código, correr pruebas si puede, documentar hallazgos/alcance y evidencia. No aprobación nativa ni independencia autenticada. |
| Autor de candidato revisa su propio trabajo | Self-check, no QA independiente. |
| No hay auditor autenticado elegible | PENDING_AUTHENTICATED_REVIEW únicamente para gate que lo exige; mantener disponibles investigación, análisis y preparación autorizada sin esa dependencia. |
| Colaborador nuevo con acceso y mandato | Puede ocupar cualquier rol; revisar permisos y elegibilidad de QA por tarea, no por nombre personal. |

Javi no integra por informe técnico solo. Corcho no puede suplir QA independiente de su propio candidato ni asumir autorizaciones humanas inexistentes. No afirmar aislamiento físico de chats: el repositorio guarda trazabilidad, no prueba por sí solo independencia de sesión. Las revisiones previas conservan su SHA y alcance; cambiar operador no invalida una evidencia ya comprobada, pero cambiar candidato exige nueva revisión.

## Incidente comprobado
Lipo ejecutado por Franco completó PR #8 (handoff 7817934888, 42 pruebas y CI); la orden 7817973001 exigió una cuenta personal específica para Andy y su sesión se bloqueó (7817995784). Se corrige el bloqueo total por login, no la necesidad de independencia autenticada en integración. No existe vínculo de login en roles.json. No se ha probado arranque desde una tercera cuenta ni transferencia concurrente real. La portabilidad de identidad es política y documentación; verificarla con un arranque frío desde otro operador, sin abrir claims productivos.
