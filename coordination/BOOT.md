# BOOT — arranque determinista

1. Leer AGENTS, CURRENT_ROUND, PROTOCOL y TOOLING desde el SHA vigente de main. Leer el [índice de aprendizaje](learnings/README.md), el archivo propio y la [identidad del rol](agents/README.md). Usar main y el foro operativo como fuentes vigentes; no reconstruir identidad de una conversación anterior. Leer [PORTABILITY](PORTABILITY.md): todos los roles son portátiles entre operadores autorizados.
2. Consultar el [foro operativo #2](https://github.com/faustobiancotto10/URBA-Manager/issues/2) y confirmar el mandato aplicable, la capacidad real, los heads y las dependencias. Registrar START o RESUME con rol, instancia nueva, login observado (o capacidad no comprobada), modo, encargo, SHA leído, head/checkpoint y los IDs de aprendizaje. No tratar una sesión nueva como propietario automático de una rama en uso. Leer [WORK_POLICY](WORK_POLICY.md). Un punto inicia o retoma todo el encargo READY autorizado; seguir hasta entrega o bloqueo real, no pedir pulsos por pasos internos. La apertura de rondas requiere decisión humana.
3. Durante R000 PILOT_DRAFT, ejecutar únicamente el mandato manual explícito. La preparación técnica se limita a la rama y rutas asignadas. Los encargos manuales se controlan por el foro y se entregan allí. Los ensayos autorizados del ledger usan autoridades sintéticas separadas. El producto sigue sujeto a los gates de activación.
4. Para un ensayo del ledger, verificar contratos canónicos, autoridad remota, tarea, slot, instancia, claim vigente, rama exacta y handoffs/QA. La identidad del rol por sí sola no habilita una mutación. Ante ausencia de capacidad, registrar TOOL_UNAVAILABLE y detener la operación afectada.

CLI desde un checkout de contratos del ensayo:

~~~sh
node scripts/coord-v2-project.mjs --remote origin --strict-git
node scripts/coord-v2-validate.mjs --remote origin --strict-git
~~~

En Chat, seguir [TOOLING](TOOLING.md). Para un mandato manual, registrar HANDOFF y aprendizaje desde el [procedimiento de activación](ACTIVATION.md) y las instrucciones de AGENTS.
