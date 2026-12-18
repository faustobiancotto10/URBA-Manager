# Capacidades y procedimiento Chat-first

Antes de operar, comprobar cuenta autenticada, permisos y acceso a refs, archivos y CI por SHA. El login identifica al operador, nunca al rol. No exigir un login fijo para tareas de un rol; consultar [PORTABILITY](PORTABILITY.md). Registrar resultados ejecutados y las capacidades que faltan. Distinguir permisos informados, escritura efectiva y restricciones aplicadas por el servidor. GitHub Actions corre pruebas y proyecciones de solo lectura. Una ejecución local o CI sirve para revisar código, con evidencia remota por separado.

## Autoridad y ensayos

El CLI admite mutaciones de ledger exclusivamente para R000 en estado PILOT_DRAFT, con la autoridad y los contratos bajo refs/heads/pilot/r000-lipo-trial/. Las ramas asignadas de trabajo usan el mismo prefijo y son distintas de la autoridad, de los contratos y entre sí. Los contratos congelados y los dos refs parten de la misma semilla Git.

En Work, desde un checkout con la configuración de ese ensayo:

~~~sh
node scripts/coord-v2-project.mjs --remote origin --strict-git
node scripts/coord-v2-claim.mjs --remote origin --slot <slot> --instance <instance>
node scripts/coord-v2-validate.mjs --remote origin --strict-git --slot <slot> --instance <instance> --claim <claim-sha>
node scripts/coord-v2-reassign.mjs --remote origin --slot <slot> --from <owner> --to <replacement> --checkpoint <sha>
node scripts/coord-v2-release.mjs --remote origin --slot <slot> --instance <owner> --claim <claim-sha>
~~~

Un claim válido se confirma por el SHA de su mutación y el titular leído después del push. La precondición cooperativa del escritor usa esa generación. Una reasignación comprueba el checkpoint y el head de trabajo; el reemplazo debe estar prerregistrado. Una liberación conserva un evento, exige una entrega VERIFIED del titular vigente y retira la instancia. Con resultado incierto, releer antes de reintentar.

En Chat, la ruta API se probó en refs sintéticas bajo una cuenta. Leer los heads vigentes, validar el modelo completo, crear tree y commit con el head de autoridad como único padre, actualizar con expected_sha y force=false, releer y verificar el titular exacto. Si falta un validador equivalente, escalar a Work. La validación posterior no reemplaza la precondición. Para confirmar la segunda cuenta, su titular inicia su propia sesión, verifica su login y realiza y confirma un fast-forward limitado a una ref sintética asignada. Registrar login observado, ref, SHA anterior y posterior y enlace del commit. Un permiso write, una reseña o un nombre de autor no prueban esa escritura de ref.

## Entregas y revisión manual

Leer el head de la rama asignada, contrastar el diff con ownedPaths y fijar workRef, workHeadSha y candidateSha en el handoff. Crear el commit de evidencia como hijo único del head canónico publicado. Antes de mover la ref de contratos, validar el commit candidato:

~~~sh
node scripts/coord-v2-validate.mjs --remote origin --strict-git --contracts-candidate <sha>
~~~

El validador comprueba que el candidato esté contenido en workHeadSha y que ese head siga en el historial de la rama asignada que devuelve el remoto. Mantener esa rama accesible con historial fast-forward mientras la auditoría o la reconstrucción dependan de ella. Si la ref desaparece o el pin ya no pertenece al historial, la validación se detiene. Al publicar evidencia por API, comprobar el mismo padre con expected_sha y force=false y volver a validar el ref leído.

Fuera del ensayo, la proyección indica MANUAL_REVIEW. Los recibos JSON no habilitan dependientes ni sustituyen una aprobación autenticada. El modo manual opera un encargo a la vez por asignación explícita. El titular entrega por PR. El Andy, como rol/sesión distinto del escritor, realiza análisis técnico y documenta hallazgos incluso si comparte login, en modo TECHNICAL_REVIEW_ONLY: sin APPROVED nativo ni independencia autenticada afirmada. Para el gate de integración, cualquier auditor autorizado que no haya escrito el candidato y use un login distinto de los escritores puede emitir una revisión nativa APPROVED; no asignar una cuenta personal fija. Corcho o Javi comprueba autorización del auditor, login observado distinto de los escritores, revisión vigente y commit_id exacto. Si no hay cuenta elegible, dejar PENDING_AUTHENTICATED_REVIEW sin impedir análisis, investigación o preparación autorizada que no dependan de ese gate. También contrasta head del PR, diff, alcance, evidencias y CI por ese SHA. Enlazar revisión, PR y CI en el handoff. Si cambia el head, se desestima la revisión o falla una comprobación, volver al auditor. Los informes técnicos no habilitan dependientes que exijan QA autenticada ni sustituyen el gate de merge. Javi prepara la integración manual del SHA solo con autorización humana. Esta comprobación se realiza fuera del ledger; no crea estados VERIFIED ni libera claims por CLI.

La comprobación cooperativa no controla pushes directos ni ofrece exclusión en servidor. La consulta de rulesets del piloto devolvió 403. Mantener secuencial el modo manual hasta que una política de servidor verificada y un ensayo autenticado de ambas cuentas permitan evaluar concurrencia. Usar credenciales propias en sesiones distintas.

## Elección de modo y entrega
Ver [WORK_POLICY](WORK_POLICY.md). Chat por defecto sin límite artificial de tamaño; verificar herramientas reales al comenzar. Escalar solo el componente que no puede ejecutarse o verificarse desde Chat, con checkpoint. PR terminado: crear draft=false o marcar Ready for review, comprobar estado remoto y entregar SHA; mantener gates de revisión y autorización. Un PR Ready no es un merge ni una aprobación.
