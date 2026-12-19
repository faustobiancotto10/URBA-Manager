# Punto de reanudación: demo Top 14

Rama `corcho/playable-consolidation`, PR #24. Base previa de Pages: `597ec67c00c6`. Retomar desde HEAD de la rama y comprobar el último despliegue antes de anunciar un enlace.

## Implementado

- Top 14 URBA 2027 como nueva partida por defecto. Los 14 clubes y las 26 fechas regulares provienen del fixture oficial. La demo clásica sigue disponible y conserva su formato.
- Partido del club gestionado con eventos y XV editable. Los otros seis encuentros de cada fecha usan simulación resumida reproducible, sin inventar actas de partido.
- Para la tabla de la demo, bonos de la referencia URBA 2026 y desempate simplificado. No presentar estos criterios como reglamento 2027 verificado.
- Repetición táctica con los dos XV numerados, suplencias, pelota, pases al trío o hacia la punta, evasión, tackle, pérdida de posesión, tries y patadas a los palos. X proviene del motor; ancho y apoyo son una reconstrucción visual.
- Escudos enlazados a las fichas públicas de URBA. Las 14 URLs respondieron con una imagen en la comprobación. No se copiaron los archivos al repo. Camisetas esquemáticas por colores verificados, con faltantes marcados.
- Planteles de 23 por club. El registro inicial documenta identidades adultas de San Cirano, Hindú y Newman a partir de formaciones de 2026 y fuentes independientes sobre edad o trayectoria. Los nombres restantes y todos los atributos deportivos se simulan. No presentar el plantel como registro de 2027.

## Próximos pasos

1. Verificar CI, publicar el candidato por Pages y recrear una primera fecha en la URL pública. Confirmar el SHA servido y que carguen escudos, camisetas y los 30 jugadores en la repetición.
2. Ampliar identidades adultas de los clubes restantes. Requiere una formación reciente y evidencia de adultez; guardar solo nombre, club, puesto y fuente. No importar contacto, imágenes personales ni datos de menores.
3. Incorporar semifinales y final con reglamento de desempate verificado para 2027. El modo actual termina con la tabla regular.
4. Medir el costo de reabrir un guardado del Top 14 al final del año. Aumentar cobertura end to end de campaña larga y mejorar caché/reconstrucción si resulta lenta.
5. Confirmar alternativas de Buenos Aires CRC y CUBA. Para distribuir las imágenes oficiales como archivos y no como enlaces, resolver autorización con titulares.

## Verificación

Desde `prototypes/a1`: `npm run check`. Para el flujo de usuario: `CHROME_BIN=/ruta/a/chromium node playable/browser-check.mjs`. Controles centrales: nueva carrera de 14 clubes, dos entrenamientos, XV inicial, repetición, seis rivales, siete resultados, cierre de fecha y reapertura. Ejecutar por separado las pruebas de carrera larga si el tiempo lo permite.
