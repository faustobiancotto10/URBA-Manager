# Preparación de integración manual de R000

El candidato parte del main `816c40610795f428c489d898d16e026c59043891` e incorpora la historia de `33edf8e6aa1a393abea14a49dbecd412c11cd0dd`. La infraestructura incluye la fundación del PR #1 y las correcciones del PR #3. El primer padre conserva el historial de main y el segundo conserva el historial ya revisado. La resolución documental reúne el arranque manual y la infraestructura de coordinación todavía en PILOT_DRAFT. El mandato y la revisión previos se refieren al piloto. [Mandato de Corcho](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7798670079) · [Revisión nativa del PR #3](https://github.com/faustobiancotto10/URBA-Manager/pull/3#pullrequestreview-6386846824)

## Verificación del candidato

Desde un checkout del SHA combinado ejecutar:

~~~sh
node --test tests/coordination/*.test.mjs
node scripts/coord-v2-validate.mjs --strict-git
node scripts/coord-v2-project.mjs --strict-git
git diff --check HEAD^1 HEAD
git diff --exit-code HEAD^1 HEAD -- coordination/learnings
git diff --exit-code HEAD^2 HEAD -- coordination/agents coordination/v2 scripts tests .github/workflows
~~~

Corroborar en GitHub que la CI y la revisión independiente apuntan al SHA combinado, y verificar el head vigente de main. Si main se adelanta, volver a preparar y revisar la combinación sobre la nueva base antes de solicitar integración. La aprobación anterior documenta el alcance del candidato de origen. El Andy y Javi aplican sus gates al combinado.

La concurrencia de producto permanece bloqueada mientras falten la escritura autenticada de una segunda cuenta y el control de push directo en servidor. La contingencia es el piloto manual secuencial con revisión autenticada por SHA. La rama de preparación no es una autoridad de claims.

## Reversión

Mientras la entrega siga en borrador, si se decide retirar el candidato se puede cerrar su PR y conservar la rama y los enlaces como evidencia. La reversión de una integración futura requiere la autorización correspondiente. Identificar primero el commit de integración en main y verificar que su primer padre sea la línea de main que debe conservarse. Para una integración por merge, preparar la reversión en una rama nueva desde el main vigente:

~~~sh
git revert -m 1 <commit-de-integracion>
~~~

Inspeccionar el diff de esa reversión y repetir pruebas, proyección y CI antes de revisar el PR de rollback. Si hubo cambios posteriores, conservarlos y resolver cada conflicto revisando el main vigente, en particular el índice y los diez archivos de aprendizaje. Sin cambios intermedios, el árbol de la reversión debe coincidir con el primer padre del merge. Si la integración futura usa otra forma de commit, identificar sus padres y el cambio efectivamente integrado antes de elegir el comando. Conservar refs de ensayo, historial, evidencia y decisiones humanas.
