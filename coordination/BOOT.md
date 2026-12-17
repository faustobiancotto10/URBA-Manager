# BOOT — arranque determinista
Leer AGENTS.md → PROTOCOL.md → TOOLING.md → CURRENT_ROUND.md → identidad del rol → registros V2 de main → autoridad remota → tarea, slot, instancia → handoffs/QA → contratos técnicos imprescindibles.

V2 piloto aislado. Si CURRENT_ROUND está IDLE o PILOT_DRAFT, no tomar trabajo de producto. Un pulso "." solo sincroniza y ejecuta tareas ya autorizadas; jamás abre una ronda. Para continuar debe confirmarse el claim vigente y rama exacta. Ante ausencia de capacidades: TOOL_UNAVAILABLE y detener operación afectada.

CLI, desde checkout actualizado de contratos: node scripts/coord-v2-project.mjs --remote origin --strict-git; node scripts/coord-v2-validate.mjs --remote origin --strict-git. En Chat sin terminal seguir TOOLING.md y, mientras no exista validación remota equivalente, solicitar a Lipo/Work o usar exclusivamente asignaciones manuales aisladas de piloto. No usar una proyección local para reclamar remotamente.
