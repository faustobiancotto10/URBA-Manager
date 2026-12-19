# Punto de reanudación: demo Top 14

Rama `corcho/playable-consolidation`, [PR #24](https://github.com/faustobiancotto10/URBA-Manager/pull/24). [Jugar en Pages](https://faustobiancotto10.github.io/URBA-Manager/playable/). Para identificar la versión servida, cotejar el meta `urba-build` con el último despliegue exitoso.

## Implementado

- Top 14 URBA 2027 como nueva partida por defecto. Los 14 clubes y las 26 fechas regulares provienen del fixture oficial. La demo clásica sigue disponible y conserva su formato.
- Partido del club gestionado con eventos y XV editable. Los otros seis encuentros de cada fecha usan simulación resumida reproducible, sin inventar actas de partido.
- Para la tabla de la demo, bonos de la referencia URBA 2026 y desempate simplificado. No presentar estos criterios como reglamento 2027 verificado.
- Repetición táctica con los dos XV numerados, suplencias, pelota, pases al trío o hacia la punta, evasión, tackle, pérdida de posesión, tries y patadas a los palos. X proviene del motor; ancho y apoyo son una reconstrucción visual.
- Escudos enlazados a las fichas públicas de URBA. Las 14 URLs respondieron con una imagen en la comprobación. No se copiaron los archivos al repo. Camisetas esquemáticas por colores verificados, con faltantes marcados.
- Planteles de 23 por club. Hay 29 identidades adultas documentadas en nueve clubes, incluidos Alumni, Atlético del Rosario, Belgrano Athletic, CASI, CUBA y SIC. Cada ficha guarda la formación de 2026 y una fuente independiente que acredita adultez o trayectoria. Los nombres restantes y todos los atributos deportivos se simulan. La selección y los atributos del guardado siguen usando los mismos IDs.
- El servidor de pruebas nativas incluye las dependencias del catálogo y los bonos. La reapertura evita serializar el historial entero por cada comando que reproduce. Verifica el guardado y reconstruye todo el historial desde el comienzo cuando no hay una copia ya verificada en memoria.

## Próximos pasos

1. Ampliar identidades adultas en Buenos Aires CRC, La Plata, Los Tilos, Regatas Bella Vista y San Luis. Para cada alta, buscar una formación reciente y evidencia de adultez. Guardar solo nombre, club, puesto y fuentes.
2. Incorporar semifinales y final cuando se pueda verificar el reglamento y el desempate de 2027. [URBA publicó el fixture de División Superior](https://urba.org.ar/noticias/fechas-de-inicio-de-los-torneos-2027-de-division-superior-y-divisiones-juveniles). Hasta contar con el reglamento, la carrera termina con la tabla regular.
3. Confirmar las alternativas vigentes de Buenos Aires CRC y CUBA. [Delta](https://www.deltarugbyclub.com/team/c-u-b-a-b/) documenta una alternativa histórica blanca con una V para CUBA. Falta confirmar su vigencia para Primera en 2027. Para distribuir archivos oficiales de imágenes, primero hace falta autorización de sus titulares.

## Verificación

Desde `prototypes/a1`, ejecutar `npm run check` y `CHROME_BIN=/ruta/a/chromium node playable/browser-check.mjs`. La suite de interfaz cubre la carrera clásica entera y la primera fecha del Top 14, con sus siete resultados, la repetición y la reapertura en la fecha 2.

Para reproducir la reapertura tras las 26 fechas, ejecutar `URBA_TOP14_LONG=1 CHROME_BIN=/ruta/a/chromium node career/browser-check.mjs`. El caso genera 130 comandos aceptados, guarda la partida final en IndexedDB, reinicia Chromium y comprueba los 182 resultados, 26 con acta completa y 156 resumidos. La repetición completa de clics se prueba en la primera fecha.

En el entorno de desarrollo, Node 22.16.0 reconstruyó el mismo guardado de 12,8 MB en 30,4 s antes del cambio y en 10,2 s después. La reapertura con Chromium 159 en un perfil reiniciado tardó 7,7 s para su partida de 12,9 MB. Son mediciones puntuales y el costo en Safari/iPhone sigue pendiente.
