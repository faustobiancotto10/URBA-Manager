# A2 — tooling experimental (no producto)
Mandato Corcho: [issue #2 / 7817465084](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7817465084).
Base exacta A1: b9bf0ec726480edfba21ad44745e1c1fdf98c0a3. Main leído: 6868e41c6ab82fd88d2263bac0a9543706d45768. Revisión Andy: 6387616947.

## Repetición
Desde este directorio, en un checkout de la rama candidata:
```sh
nvm use
node --version # v22.16.0
npm --version # 10.9.2
npm ci --ignore-scripts --no-audit --no-fund
npm run check
```
Node/npm fijados en engines y .nvmrc (engine-strict para instalación); TypeScript 5.8.3 exacto, lock v3 con integridad publicada por https://registry.npmjs.org/typescript/5.8.3. Instalación limpia no ejecutada localmente: DNS GitHub/npm no disponible; tsc global 5.8.3 ya instalado. Workflow experimental solo push de esta rama, contenido de lectura, sin secretos ni cambios a main; CI no se considera aprobada hasta comprobar run del SHA final. Typecheck strict abarca contracts.ts y deterministic.ts, no runtime JS.

## Evidencia local real
Entorno Node v22.16.0, npm 10.9.2, tsc 5.8.3. Sin checkout remoto: seis blobs fuente recuperados del SHA base por conector, copiados y contrastados con git hash-object (todos idénticos). No se usaron credenciales fuera del conector.
- Base: `tsc --noEmit --strict --target es2022 --module nodenext --allowImportingTsExtensions contracts.ts deterministic.ts` exit 0; `node --experimental-strip-types --test *.test.mjs` 35/35 pass, 0 fail (152.513159 ms).
- Pruebas nuevas contra base: 1/7 pass, 6 fail (218.212363 ms). Fallaron sparse/inherited RNG, no-array/tipos RNG, accessor RNG, coerción de tokens/seed, parser de fuente no string, y JSON incompatible en mock CAS. Unicode canónico ya pasaba.
- Candidato: `npm run check` exit 0; 42/42 pass, 0 fail, 0 skip (277.688567 ms). Typecheck y node:test reales, no QA independiente.
- Cambios de código: validar cuatro palabras uint32 densas propias sin getters y tokens string; parser requiere string; copia del mock usa mismo dominio JSON que hash, rechaza Unicode inválido en claves/valores; golden etiquetado artificial.
- No se cambió el algoritmo PRNG ni sus vectores válidos. No se agregó normalización Unicode. El mock traduce errores de copia a INVALID_STATE con causa; no declara compatibilidad estable de errores.

### Blobs ejecutados (Git SHA-1)
| Archivo | Base | Candidato |
|---|---|---|
| contracts.ts | 9e96888e122e90b1038c52a3c13e7c3401e5e977 | igual |
| contracts.test.mjs | aa694618eec909870b302f23a26dfa42cd8fe1dd | igual |
| deterministic.ts | 4bd590fea5a508b35fdd9f5e5e548f476f9f9618 | 6f47fc73c6ed8e70f95a3430c01db234229540f5 |
| deterministic.test.mjs | 47f47c25e727797b535c03aabb2a43de2a50f070 | igual |
| runtime.mjs | 06fab6fc38166004745d4e6c028bb38f3fe579cb | f5f911eabb6bb02dbd7d2cb16d27ba3397d9ae4a |
| runtime.test.mjs | 63c88154c1113cf83f5a37aca9d3f2de3e08e459 | 6416e9ccfff63761861a3f6ad1f185a6e320857d |
| a2-regressions.test.mjs | — | 3c2be00d1637108f6c980c275e4efabb4458ffff |
| package.json | — | 5b717b69c25e84ecfae4085481f79e32c6e4ce89 |
| package-lock.json | — | 2e2ecd5d59bda4fa525e1af0d277e2bec666e65c |
| tsconfig.json | — | cd9f1e28f1cbdfdaee682b18a17d255bafd1b7fa |

## Pendientes explícitos de Andy / fuera de este mandato
- CAS sigue mock síncrono por handle, no almacén transaccional compartido, no IndexedDB, no durabilidad ni prueba de dos procesos/pestañas. Hash inyectado no recalculado ni ligado a comando completo; faltan atomicidad persistente, crash real y concurrencia de handles.
- Selección y exposición: validar pertenencia/estado real de actores, minutos efectivos por intervalos, elegibilidad y sustituciones, snapshots y límites cruzados. El golden de marcador es artificial (pelota muerta en mitad de cancha), no acredita legalidad deportiva ni simulación de partido.
- Log: validación de payloads discriminados, territorio/reglas, actor real, secuencia de juego, terminales y referencias cruzadas. No se corrigen estas reglas de dominio en A2.
- JSON restringido no certificado RFC8785 completo; faltan browser/Node y límites de redondeo de dominio. No se declara contrato estable, A1 completo ni motor.
- Sin adopción de arquitectura, claims, ronda ACTIVE, merge, publicación o habilitación B–G. QA independiente del candidato y gate bilateral siguen pendientes.
- DL-LIP-001 aplicado: identidad observada y rama exacta separadas de protección de servidor; no se ensayó fencing ni segunda cuenta aquí. Propuesta a Corcho: exigir paridad entre dominio de serialización/hash y copia de estado, con regresiones red/green y evidencia de blobs; no sustituye prueba de persistencia real.
