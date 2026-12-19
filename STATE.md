# Estado actual — 2026-12-19

## Continuidad
Corcho único. PR23 `corcho/unified-portable` está abierto y pendiente de revisión humana. Main observado: `5135efda6f399f88ab7531babf08d13205c68736`. No reanudar mandatos históricos del foro que la migración retiró.

## Versión jugable
Consolidación en curso en `corcho/playable-consolidation`, basada en PR23 `036b525ab106a5444e82b2a90b8c0467c079ba60`. Se importan fuentes, fixtures, pruebas y evidencias de `prototypes/a1/**` del árbol PR22 `ad1431a291ccfdd5b19f33be895391ba571cd5f2`, sin copiar su coordinación ni workflows históricos que dependen de ella. Se añade un workflow unificado para ejecutar la suite del prototipo y un artefacto descargable; la app sigue aislada bajo `prototypes/a1`.

INSTANT-01 CI del árbol de origen verificada: run [50391804226](https://github.com/faustobiancotto10/URBA-Manager/actions/runs/50391804226), SUCCESS sobre el SHA fuente exacto. Verificación del árbol consolidado y CI exacta de esta rama: pendiente.

El servidor conserva localhost como valor predeterminado y permite acceso LAN solo con `URBA_HOST=0.0.0.0`. Esto sirve para probar desde un dispositivo en el mismo Wi-Fi; no es despliegue público.

## Límites
El universo es ficticio (4 clubes, 6 fechas, 12 partidos, puntuación 4/2/0). Persistencia y recuperación son locales y cooperativas. La revisión de PR22 fue técnica y compartió login con el escritor; no equivale a QA independiente autenticada. No hay autorización para merge, publicación pública ni adopción como simulador real.

## Próximo
Verificar alcance y pruebas en el candidato exacto; corregir fallos hasta CI verde. Después, ofrecer al usuario el zip producido por Actions y continuar con el siguiente incremento jugable pequeño, manteniendo fuentes y reglas oficiales separadas del fixture sintético.