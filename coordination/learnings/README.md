# Durable learning — R000

Memoria de trabajo persistente en GitHub, no entrenamiento del modelo. Lectura al inicio y reanudación, en main, obligatoria para todos. 10 roles / 15 lecciones (10 iniciales y 5 adicionales) consolidadas por Corcho el 2026-12-17; no certificadas como resultados de producto. Las heurísticas se aplican como criterios de diseño, no como decisiones arquitectónicas.

| Rol | Archivo | ID |
|---|---|---|
| Corcho | [corcho.md](corcho.md) | DL-COR-001, DL-COR-002, DL-COR-003 |
| Rosendo | [rosendo.md](rosendo.md) | DL-ROS-001 |
| Chispa | [chispa.md](chispa.md) | DL-CHI-001 |
| Juan Cruz | [juan-cruz.md](juan-cruz.md) | DL-JC-001 |
| El Melli | [el-melli.md](el-melli.md) | DL-MEL-001 |
| Juane | [juane.md](juane.md) | DL-JUA-001 |
| El Andy | [el-andy.md](el-andy.md) | DL-AND-001 a DL-AND-004 |
| Javi | [javi.md](javi.md) | DL-JAV-001 |
| Bottino | [bottino.md](bottino.md) | DL-BOT-001 |
| Lipo | [lipo.md](lipo.md) | DL-LIP-001 |

## Ciclo
1. START/RESUME: SHA de main + IDs relevantes o motivo de no aplicación.
2. HANDOFF: evidencia de aplicación; PROPOSAL con contexto, lección concreta, evidencia, límite, o NO_CHANGE con motivo.
3. Corcho revisa evidencia, deduplica, rechaza con motivo o incorpora con ID estable, fecha, fuente, límite y revisión. No convertir hipótesis en hechos ni alterar permisos o contratos. QA independiente cuando la propuesta dependa de validación técnica o cambie arquitectura.
4. Corcho registra UPDATED con commit verificable y enlace; los agentes releen main al próximo pulso. No atribuir aplicación sin evidencia.
5. Antes de siguiente mandato afectado, revisar propuestas pendientes y comunicar las aceptadas/rechazadas. Revisiones posteriores conservan historial Git y marcan lecciones sustituidas.

No hay automatización ni enforcement de lectura todavía. El foro es entrada de propuestas, no memoria consolidada. El sistema de claims y las identidades auditadas permanecen intactos. Al integrar PR #1/#3 conservar esta memoria y regla de arranque, revisar conflictos con AGENTS/README y secciones antiguas de identidad.
