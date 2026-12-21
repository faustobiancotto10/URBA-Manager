# Primera XV V10 · evidencias de juego

[PR 34](https://github.com/faustobiancotto10/URBA-Manager/pull/34) · [código probado](https://github.com/faustobiancotto10/URBA-Manager/commit/c7e56fdebed74c7ae30cdd475e8db8ea5e8e318c) · [auditoría del motor](XV-V10.md)

Las grabaciones salen del Canvas del juego, con la cámara automática en Chromium 138, área de 960 × 540 y exportación a WebP animado a 20 fps, velocidad normal. No incluyen los archivos de referencia. Abrir el enlace individual si el navegador no reproduce la animación incrustada. Los tiempos se cuentan desde el inicio de cada período.

## Hindú – CUBA

Escenario 1, wide, capitanes en AUTO. Resultado 6–12. La simulación, los identificadores de los participantes y las muestras de posición determinan la animación.

### [Salida por detrás, primer tiempo, 177,4 s](xv/v10-BEHIND5.webp)

![Fase con pase por detrás](xv/v10-BEHIND5.webp)

### [Cambio de paso, segundo tiempo, 586,6 s](xv/v10-SIDE_STEPEVASION0.webp)

![Cambio de paso en carrera](xv/v10-SIDE_STEPEVASION0.webp)

### [Goose step con tackle, primer tiempo, 1037,8 s](xv/v10-GOOSE_STEPTACKLE1.webp)

![El defensor cierra el espacio](xv/v10-GOOSE_STEPTACKLE1.webp)

### [Goose step con evasión, primer tiempo, 1926,2 s](xv/v10-GOOSE_STEPEVASION0.webp)

![Suspensión, apoyo y salida](xv/v10-GOOSE_STEPEVASION0.webp)

### [Conversión, segundo tiempo, 640,6 s](xv/v10-CONVERSION1.webp)

![Carrera y remate](xv/v10-CONVERSION1.webp)

## Escenarios de prueba

### [Los Tilos – SIC, doble cambio, segundo tiempo, 1215,2 s](xv/v10-DOUBLE_STEP3.webp)

Escenario 2 wide con acarreo y pase en 18 en ambos planteles solo para el ensayo. El partido generó cinco dobles, dos seguidos de evasión y tres de tackle. No apareció el doble en los ocho partidos de la comparación principal.

![Dos apoyos](xv/v10-DOUBLE_STEP3.webp)

### [CASI – Alumni, salida de 22, primer tiempo, 101 s](xv/v10-DROP_220.webp)

Escenario 3 territory con GOAL como instrucción. El primero de los dos reinicios de 22 después de un intento fallido.

![Drop de reinicio](xv/v10-DROP_220.webp)

## Qué queda por revisar

- En La Plata – Atlético del Rosario (0 wide) se contaron grupos de tres inversiones de desplazamiento lateral en menos de 12 ticks por forward, con un umbral de 12 cm por tick. Bajaron de 790 a 426 y de 465 a 12 durante la espera posterior a la decisión de penal. Este indicador incluye cambios tácticos reales. Inspeccionar las rectificaciones al salir del ruck. Todavía hay cuerpos superpuestos en el scrum y gestos que se pierden con varios tackleadores.
- Reproducción a 1× por tramos de ambos tiempos. No se hizo una observación humana de 80 minutos de corrido ni prueba física en iOS. Los tiempos de cierre y las fases de apoyo son decisiones de diseño.
- En ocho partidos hubo en promedio 276,25 tackles, 2,875 quiebres y 17,375 decisiones de penal. Como referencia puntual el [informe de SANZAAR, Australia – Argentina, Townsville](https://super.rugby/therugbychampionship/match-centre/match-packs/round-3-post-match-australia-v-argentina-townsville/) registró 294 tackles, seis quiebres y 22 penales. Cambian el nivel y el criterio de registro. No extrapolar objetivos de una sola fecha. Revisar la escasez de quiebres, las largas posesiones y las diferencias de marcador entre equipos.
- Ver [circulares de la URBA](https://urba.org.ar/urba/circulares), en particular 11/26, 15/26 y 30/26 y Reglamento de Competencias 2026. En el material consultado no se identificó una excepción de Primera sobre las alternativas ante un penal. Las fuentes de World Rugby y los límites del modelo están en la auditoría.

## Verificación de publicación

[Partido de Primera](https://faustobiancotto10.github.io/URBA-Manager/playable/?v=1323c0bf8f0f) · [merge 1323c0bf8f0f](https://github.com/faustobiancotto10/URBA-Manager/commit/1323c0bf8f0f9929c3e0f51a44cf186a6f3ca5b4) · [pruebas del candidato](https://github.com/faustobiancotto10/URBA-Manager/actions/runs/50855077867) · [despliegue correcto de Pages](https://github.com/faustobiancotto10/URBA-Manager/actions/runs/50856491616)

Se descargaron HTML, JS y CSS de GitHub Pages. El metadato urba-build indicó 1323c0bf8f0f. JS y CSS coincidieron byte a byte con la compilación local del merge mediante esbuild 0.25.12. SHA-256 de app.1323c0bf8f0f.js `313ad2de7ecd8e6974f3b68b532bf23731fb08777d8af9d728ba27c11bd2218f`.

Se ejecutaron los archivos descargados en Chromium con pantalla móvil simulada de 393 × 852 y escala 2. San Cirano, universo xv-10-smoke, entrenamiento, selección sugerida, amplitud wide, capitán AUTO. Se verificaron las siete opciones, rugby-spatial-v10, 30 jugadores activos, reproducción 1×, entretiempo, final y confirmación del guardado sin excepciones de página. Las repeticiones previas mantienen el modelo con que se generaron.
