# URBA Manager

Simulador de gestión de rugby argentino centrado en URBA. Corcho es el único agente, portable entre cuentas, modelos y plataformas.

## Probar la versión jugable experimental

Requiere Node.js 22.16.0. Desde la raíz del repositorio:

```sh
cd prototypes/a1
npm ci --ignore-scripts --no-audit --no-fund
node playable/server.mjs
```

Abrí `http://127.0.0.1:4173/` en la misma computadora. La demo guarda la carrera en el almacenamiento local del navegador. Para probarla desde un iPhone conectado al mismo Wi-Fi, iniciá el servidor con `URBA_HOST=0.0.0.0` (en PowerShell: `$env:URBA_HOST="0.0.0.0"`) y abrí `http://IP-DE-TU-PC:4173/`. El servidor solo entrega archivos del prototipo; detenelo con Ctrl+C cuando termines. No hay hosting público configurado.

Es una partida sintética de cuatro clubes, seis fechas y doce partidos. Sirve para probar el flujo y la interfaz; no representa clubes, jugadores ni reglamentos oficiales. [Detalles y límites](prototypes/a1/INSTANT-01-EVIDENCE.md).

## Continuar el desarrollo

Para retomar en una IA con acceso autorizado a GitHub, leer [identidad](CORCHO.md), [visión del juego](PROJECT.md), [estado](STATE.md), [memoria](MEMORY.md) y [hoja de ruta](docs/ROADMAP.md).

GitHub es privado. Cada operador usa su propia autorización.