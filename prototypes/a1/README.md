# A1 — prototipo aislado, NO producto
Base de diseño revisada: c1ea4a9f91de54ff40ffa6a8af7c45048b7c2861; review 6387354908. Mandato preparatorio: issue #2, comentario 7799626594. Sin adopción de arquitectura, merge, claims productivos ni activación de consumidores.
## Evidencia
Node v22.16.0, TypeScript 5.8.3 en contenedor local, sin checkout remoto ni instalación adicional. Desde prototypes/a1:
```sh
tsc --noEmit --strict --target es2022 --module nodenext contracts.ts
node --experimental-strip-types --test contracts.test.mjs
```
Resultado local: typecheck exit 0, 9/9 tests (TAP, 399 ms total). Type stripping experimental, no selección definitiva de toolchain. Blobs locales Git: contracts.ts 9e96888e122e90b1038c52a3c13e7c3401e5e977; contracts.test.mjs aa694618eec909870b302f23a26dfa42cd8fe1dd. No CI remota ni auditoría independiente aún.
## Alcance probado
Clasificación de reintento/idempotency conflict/stale (no implementación de recibos); identidad de universo/fixture/revisión; clave de exposición (no aplicación de carga); aritmética de calendarios pares/impares (no generación de fixtures). Manifest solo tipo, no validación runtime. Hash inyectado, no JCS real. Inputs son fixtures sintéticos.
## A1 pendiente y aceptación
- Validadores completos de manifest, seed, reglas, input/snapshot/result/exposure y referencias cruzadas; ids ASCII, payloads discriminados y runtime.
- JCS parseo con rechazo de claves duplicadas, golden SHA-256, redondeo, -0 y PRNG con vectores. Recibo original y errores; CAS transaccional de dos comandos distintos con la misma expectedRevision, prueba de dos pestañas y crash. Clasificador puro no garantiza atomicidad.
- Eventos encadenados, finales únicos, actor, reloj/posesión, puntuación y try/conversión coherentes; no validar lesiones/tarjetas como soportadas. Minutos por intervalos activos, límites de sustitución; proponer separar minutos reglamentarios y ms efectivos incluyendo tiempo adicional y validar esa convención con Andy.
- Fixture común sintético de 23 jugadores por equipo, calendario real generado y T01–T04 completos; A2 toolchain, lockfile, CI, comprobación infra postmerge, no instalar dependencias sin mandato.
- Aprobación de adopción de arquitectura/stack y gates vigentes antes de producción. No modificar PR #5 ni main. No afirmar que A1 completo o P0 funciona.
## Aprendizaje por consolidar
Andy propone cotejar arquitectura/contrato antes de consumidores y ensayar carrera de comandos además de crash/retry. Se aplica como criterio pendiente, no evidencia de atomicidad. Consolidar en memoria canónica antes del siguiente mandato afectado mediante PR separado.
