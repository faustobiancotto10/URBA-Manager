# URBA Manager

Simulador de gestión de rugby argentino centrado en URBA. Corcho es el único agente, portable entre cuentas, modelos y plataformas.

## Cuerpo técnico y semana del Top 14

En **Staff → Equipo** elegí Cancha, Salud, Club u Otros. Tocá un cargo para ver el nivel, el costo, la disponibilidad y las funciones de la persona. Desde su ficha podés comparar reemplazos y delegar tareas compatibles.

En **Staff → Buscar** podés sumar voluntarios o aprobar un contrato. En **Equipo** asigná cargos y en **Juveniles** armá las duplas. En **Delegar** elegí una tarea, un responsable y su autonomía. En asistido revisás la propuesta. En delegado se programa el trabajo y podés corregirlo antes de cada sesión.

En **Entrenamiento → Semana** elegí la prioridad y tocá **Proponer**. Editá los bloques y confirmá la semana. Para ensayar una jugada, activala en el plan de la pizarra y elegila en un bloque de Primera. **Continuar** ejecuta un día por vez. Consultá ausencias, carga y cambios en **Progreso y salud**. Podés seguir usando **Sesión rápida** si no activaste un calendario semanal.

## Socios y evolución deportiva

En **Socios** consultá el padrón del Top 14, la variación mensual, la recaudación que se proyecta para el mes siguiente y el historial de cobros. **Finanzas** muestra el efecto en caja. Las cifras son simuladas. Cada club arranca en el punto medio del rango de diseño. El aporte a rugby es de ARS 6.000 por socio al mes. Los gastos fijos también reflejan el tamaño de la institución al inicio de la partida.

Los resultados frente a rivales de distinto nivel y las decisiones institucionales afectan la reputación. El padrón cambia como máximo un 0,6 % al mes. La valoración general puede moverse un punto al cumplir 13 partidos en casos excepcionales. Al iniciar otra temporada se recalcula con todos los resultados disputados, hasta tres puntos respecto al inicio del año anterior. El cambio influye tanto en partidos detallados como en resultados rápidos.

## Jugar

[URBA Rugby Manager en GitHub Pages](https://faustobiancotto10.github.io/URBA-Manager/playable/).

El juego se abre en horizontal. Elegí **Nueva partida** o **Continuar partida**. Usá el menú de la izquierda para abrir las secciones. **Continuar** te lleva al entrenamiento, la previa o el cierre de fecha. Las carreras se guardan en ese navegador y se pueden elegir desde **Cargar partida**.

La M19 A juega automáticamente al llegar a su fecha. En **Juveniles → M19 → A** podés elegir el trabajo semanal y simular el encuentro antes, consultar los tantos, revisar el plantel y subir jugadores. Después de la última fecha del Top 14 podés iniciar una temporada con calendario generado. [Ver capturas, pruebas y compatibilidad](docs/HORIZONTAL-M19.md).

En iPhone los selectores del juego siguen la orientación de la cancha. Safari usa la orientación del sistema para los gestos. Para una ventana exclusiva en horizontal está el [proyecto de iPhone para Xcode](ios/README.md).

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
