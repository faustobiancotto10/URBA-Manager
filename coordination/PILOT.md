# Piloto adversarial (R000)
Estado: propuesto, no ejecutado. Usar refs sintéticas y archivos coordination/trials/; no código de juego, no despliegue.

1. Lipo: confirmar lectura/escritura desde las dos cuentas, obtener permisos de workflow, correr node --test tests/coordination/*.test.mjs y proyección estricta; registrar SHA y CI. Corcho congela contratos de ensayo con base real, instancias y paths.
2. P4-A: dos roles distintos, slots disjuntos; claims confirmados y handoffs exactos. P4-B: misma instancia y dos slots desde el mismo head; dos candidatos hermanos simultáneos; solo uno admitido. Registrar ambos resultados y head; repetir con dos instancias, paths solapados y fallos de red. No force push.
3. P4-C: checkpoint real y reasignación explícita; reemplazo sin memoria conversacional; intento de escritor obsoleto debe bloquearse o documentarse como carencia de enforcement.
4. P4-D: dependencia no avanza por commit solo; avanza tras handoff y QA requerido. P4-E: bloqueo de SHA1, corrección SHA2, QA antiguo no habilita SHA2. Rechazar handoff sin claim, fuera de scope, ciclos, falsas evidencias y QA propio.
5. Lipo añade controles faltantes: sincronización de contratos al ledger, liberación segura con evento y cierre, revisión de diff, cadena de handoffs y QA independiente, compatibilidad con API Chat, protección de escritor obsoleto. Validar con RED/GREEN y prueba real remota. El Andy audita, Javi comprueba integración, Corcho propone adopción humana. Medir tiempo, intervenciones, colisiones, CI y consumo Work vs flujo sencillo.

Gates: todos los escenarios, pruebas y revisión humana pasan antes de activar concurrencia de producto. No convertir verde local en verde remoto. Si una capacidad falta, operar secuencialmente bajo asignación manual explícita, sin claims concurrentes.
