# URBA Manager

Simulador de gestión de rugby argentino centrado en URBA. Corcho es el único agente, portable entre cuentas, modelos y plataformas.

## Jugar

[URBA Rugby Manager en GitHub Pages](https://faustobiancotto10.github.io/URBA-Manager/playable/).

Elegí tu club y creá una partida. Podés retomar cada carrera desde Mis partidas. **Continuar** te lleva al entrenamiento, la previa o el cierre de fecha. La partida se guarda en el mismo navegador.

## Ejecutar localmente

Requiere Node.js 22.16.0. Desde la raíz del repositorio:

```sh
cd prototypes/a1
npm ci --ignore-scripts --no-audit --no-fund
node playable/server.mjs
```

Abrí `http://127.0.0.1:4173/` en la misma computadora. La demo guarda la carrera en el almacenamiento local del navegador. Para probarla desde un iPhone conectado al mismo Wi-Fi, iniciá el servidor con `URBA_HOST=0.0.0.0` (en PowerShell: `$env:URBA_HOST="0.0.0.0"`) y abrí `http://IP-DE-TU-PC:4173/`. El servidor solo entrega archivos del prototipo; detenelo con Ctrl+C cuando termines.

Las nuevas partidas juegan las 26 fechas regulares del Top 14 del fixture URBA 2027 con sus 14 clubes. Los atributos y marcadores son simulados. Los guardados de la demo clásica se pueden abrir por nombre con **Continuar partida**. [Continuidad y límites del Top 14](docs/TOP14-CONTINUITY.md).

## Continuar el desarrollo

Para retomar en una IA con acceso autorizado a GitHub, leer [identidad](CORCHO.md), [visión del juego](PROJECT.md), [estado](STATE.md), [memoria](MEMORY.md) y [hoja de ruta](docs/ROADMAP.md).

Cada operador usa su propia autorización.
