# Estado actual — 2026-12-19

## Continuidad
Corcho único. PR23 `corcho/unified-portable` sigue abierto y pendiente de revisión humana. Main observado: `5135efda6f399f88ab7531babf08d13205c68736`. No reanudar mandatos históricos del foro que la migración retiró.

## Versión jugable
La consolidación está en `corcho/playable-consolidation`, propuesta en PR #24 contra PR23. Importa `prototypes/a1/**` del árbol PR22 `ad1431a291ccfdd5b19f33be895391ba571cd5f2`, sin reintroducir `coordination/`, ledger ni workflows históricos. Incluye opción LAN explícita, manteniendo localhost por defecto.

La CI de origen pasó en run [50391804226](https://github.com/faustobiancotto10/URBA-Manager/actions/runs/50391804226). La consolidación pasó toda la suite en el SHA exacto `9ed80943849048785295824c76ff3770621e857f`, run [50522369122](https://github.com/faustobiancotto10/URBA-Manager/actions/runs/50522369122): typecheck y pruebas Node, prueba del servidor LAN, UI Chromium (8 escenarios), persistencia IndexedDB (11/11), integración fixture y carrera (9/9). La captura visual se hizo luego de recargar y verificar el estado persistido; tardó 71 s, pero terminó correctamente.

Artefacto ZIP generado por esa CI: [urba-manager-playable.zip](https://github.com/faustobiancotto10/URBA-Manager/actions/runs/50522369122/artifacts/17324160951), válido hasta 2027-03-19. Para correrlo localmente, extraer el zip y seguir `prototypes/a1/README.md`; para probarlo desde el iPhone, el servidor debe iniciarse con `URBA_HOST=0.0.0.0` y ambos dispositivos deben compartir Wi-Fi.

## Límites
El universo es ficticio (4 clubes, 6 fechas, 12 partidos, puntuación 4/2/0). Persistencia y recuperación son locales y cooperativas. La revisión de PR22 fue técnica y compartió login con el escritor; no equivale a QA independiente autenticada. No hay autorización para merge, publicación pública ni adopción como simulador real.

## Próximo
Conseguir una prueba de juego humana y anotar fricciones concretas. Después, elegir el siguiente incremento jugable pequeño. Mantener reglas oficiales y datos reales fuera del fixture sintético hasta validarlos por una fuente autorizada.