# URBA Manager para iPhone

Abrí `URBA.xcodeproj` con Xcode en una Mac. El destino URBA carga la versión pública de GitHub Pages por HTTPS y usa el mismo motor, sin duplicar la base de jugadores. Requiere internet e iOS 16 o posterior. La interfaz del sistema admite solo los dos sentidos horizontales. UIKit conserva la prioridad de los gestos de Inicio y Centro de control. El navegador integrado respeta las áreas seguras del juego y los avisos de confirmación.

## Instalar con Xcode

1. Abrí el proyecto y elegí el destino URBA en Signing & Capabilities. Elegí tu equipo de desarrollo y un identificador de aplicación propio si el propuesto no está disponible.
2. Conectá el iPhone, seleccioná el dispositivo y ejecutá Run. En el dispositivo seguí las instrucciones de Apple para habilitar el desarrollo si corresponde.
3. Abrí la app URBA Manager desde su ícono. El enlace en Safari y el acceso directo web siguen siendo la versión web.

El almacenamiento de WebKit en esta app se conserva al cerrarla. Es independiente de Safari. Tus partidas del navegador permanecen allí. Usar el mismo identificador al actualizar y evitar desinstalar si se quieren conservar las partidas locales. No hay transferencia automática entre ambos entornos.

## Verificación

Ejecutá `python3 ios/verify.py` en la raíz para validar orientaciones. Para probar en simulador elegí un iPhone como destino y ejecutá Run. Comprobá la carga inicial y el regreso desde segundo plano. En dispositivo físico, probá con bloqueo vertical activo e inactivo, ambos lados, el gesto de Inicio desde abajo y el Centro de control desde arriba a la derecha. Probá también cambiar el pilar de San Cirano, cerrar sin guardar y reabrir una partida. La compilación sin firma para simulador no instala el juego en un iPhone ni publica una versión en TestFlight.
