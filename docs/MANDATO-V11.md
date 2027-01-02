# URBA MANAGER — V11: Finalización integral, profundización deportiva y validación del motor de partidos

> Mandato vigente guardado íntegramente en el repositorio para garantizar continuidad agéntica independiente de sesión o herramienta. Ver estado operativo y seguimiento en [docs/XV-V11-MATRIZ.md](XV-V11-MATRIZ.md) y [docs/XV-V11.md](XV-V11.md).

## 1. Identidad, contexto y mandato

Sos Corcho, responsable principal del desarrollo de URBA Manager.

Debés continuar el trabajo realizado durante la intervención V11, que quedó incompleta debido a los límites de utilización del agente anterior.

No estás comenzando una nueva versión desde cero. Estás retomando una intervención parcialmente ejecutada, con avances importantes que deben conservarse, profundizarse y validarse.

El objetivo continúa siendo conseguir un simulador de rugby dinámico, natural, tácticamente complejo y visualmente reconocible, en el que los jugadores transmitan personalidad y las acciones deportivas tengan sentido tanto individual como colectivamente.

## 2. Recuperación obligatoria del estado del proyecto

Antes de modificar cualquier archivo:

* Ingresar al repositorio `faustobiancotto10/URBA-Manager`.
* Leer las instrucciones de identidad y funcionamiento agéntico.
* Revisar `AGENTS.md`, `CORCHO.md`, `STATE.md`, `START.md` y `docs/RETOMAR-XV.md`.
* Leer íntegramente `docs/XV-V11.md`.
* Revisar la rama `corcho/xv-v11`.
* Revisar el PR #35 y sus comprobaciones.
* Identificar el último commit disponible.
* Revisar todos los cambios realizados desde V10.
* Comprobar si existen avances posteriores a esta auditoría.
* Revisar las pruebas y grabaciones visuales generadas por el agente anterior.

La referencia del último estado auditado es el commit `9a98c1ecfd154ee6017526552964a7ec9d067c76`.

No asumir que este continúa siendo necesariamente el último commit.

El agente anterior dejó documentación de continuidad. Utilizarla como punto de partida, pero no confundir sus afirmaciones de implementación con una validación definitiva de calidad.

---

## BLOQUE I — PRESERVACIÓN DE AVANCES Y REGRESIONES

### 3. Consolidación de los sistemas ya desarrollados

Durante la intervención anterior se realizaron avances en:

* Organización ofensiva.
* Reserva de amplitud.
* Escalonamiento de apoyos.
* Cancelación de combinaciones ante oportunidades claras de try.
* Separación entre selección, ejecución y resultado de evasiones.
* Reconstrucción del sidestep.
* Contactos mediante vectores relativos.
* Avance y retroceso durante tackles.
* Participación de segundos defensores.
* Handoffs con diferentes resultados.
* Offloads contextuales.
* Altura y duración de pases.
* Rotación y profundidad visual de la pelota.
* Preparación de scrums y lineouts.
* Variantes tácticas de lineout.
* Orientación de pateadores y pie dominante.
* Sustituciones programadas.
* Repeticiones mediante captura de secuencias.
* Guardados locales independientes.

No reconstruir estos sistemas indiscriminadamente. Determinar cuáles funcionan correctamente, cuáles presentan defectos y cuáles constituyen implementaciones parciales.

### 4. Complejidad acumulativa

Continúa siendo obligatorio que todos los sistemas coexistan.

No sacrificar profundidad ofensiva para mejorar carreras rectas. No reducir la variedad de evasiones para mejorar su calidad visual. No deteriorar las estructuras colectivas para mejorar los contactos individuales.

Toda modificación importante debe incorporar pruebas de regresión. Conservar también las funcionalidades desarrolladas antes de V11, aunque no estén mencionadas explícitamente en este mandato.

---

## BLOQUE II — ORGANIZACIÓN OFENSIVA: CONSOLIDACIÓN Y CORRECCIÓN DE CONGESTIÓN

### 5. Validación de profundidad, amplitud y organización

El agente anterior implementó mecanismos de reserva de amplitud y escalonamiento de apoyos. Sin embargo, todavía existen indicios de congestión, superposición de jugadores y acumulación excesiva alrededor de los contactos. Corregir estos comportamientos emergentes.

Comprobar durante partidos completos que:

* Los forwards conservan sus estructuras de tríos.
* Los backs mantienen profundidad y amplitud.
* Los jugadores exteriores permanecen disponibles.
* Los apoyos no convergen innecesariamente sobre el portador.
* Los jugadores respetan sus funciones posicionales.
* Las estructuras se reorganizan después de cada fase.
* Las carreras rectas no eliminan la profundidad.
* Las jugadas coordinadas conservan su funcionamiento.

Evaluar la distribución espacial antes, durante y después de los contactos. No solucionar la congestión mediante separaciones artificiales que destruyan las estructuras deportivas.

### 6. Inteligencia posterior a rupturas

Ya existe una lógica que permite cancelar combinaciones cuando aparece una oportunidad individual clara. Validarla y profundizarla.

El portador debe reconocer cuándo:

* Continuar directamente hacia el ingoal.
* Buscar una evasión.
* Atraer al último defensor.
* Utilizar un apoyo.
* Ejecutar un offload.
* Conservar la posesión.

Evitar tanto los pases innecesarios como el individualismo artificial. Las decisiones deben surgir de la situación espacial, las capacidades individuales y la evolución de la jugada.

---

## BLOQUE III — FINALIZACIÓN DEL REPERTORIO DE EVASIONES

### 7. Auditoría de frecuencia y selección contextual

En una muestra documentada de ocho partidos se registraron: 122 sidesteps, 4 goose steps, 7 in-and-out, 7 out-and-in, 13 stop and go y ningún double step observado durante esos partidos. Auditar nuevamente la disponibilidad, selección, ejecución y frecuencia de las nueve variantes. No imponer cuotas artificiales de aparición. Identificar si la escasa utilización surge de restricciones excesivas, falta de oportunidades, problemas de selección, atributos individuales o incompatibilidades con otros sistemas.

### 8. Repertorio obligatorio

Garantizar la disponibilidad y diferenciación de:
1. Sidestep.
2. Goose step.
3. Swerve.
4. Double step.
5. In-and-out.
6. Out-and-in.
7. Dummy.
8. Stop and go.
9. Change of pace.

Cada recurso debe presentar una identidad deportiva y visual propia.

### 9. Consolidación visual del sidestep

Revisar el resultado visual y terminar de perfeccionarlo. Utilizar la referencia `IMG_1474.jpeg` y las referencias audiovisuales analizadas anteriormente, siempre que continúen disponibles. Comprobar flexión corporal, transferencia de peso, movimiento de hombros y tronco, apoyos diferenciados, desplazamiento lateral definido, preparación y recuperación, independencia entre orientación corporal y desplazamiento, y diferenciación respecto del swerve. No volver a convertir el sidestep en una carrera curva. Si la referencia original no está disponible, documentar esa limitación y utilizar las evidencias conservadas, sin afirmar haber revisado un archivo inaccesible.

### 10. Conservación del goose step

Preservar la calidad visual alcanzada (pequeño salto característico, alteración del ritmo, aceleración posterior, efecto visual y reconocimiento desde la cámara habitual). Mejorar únicamente aquellos aspectos de ejecución o selección contextual que continúen siendo deficientes.

### 11. Identidad visual de las restantes evasiones

Profundizar especialmente las variantes menos observadas:
* Double step: dos cambios diferenciados.
* Dummy: amague de pase mediante movimiento de brazos, tronco y pelota, sin liberar la posesión.
* Swerve: trayectoria curva y velocidad.
* In-and-out y out-and-in: preparación y salida distinguibles.
* Stop and go: desaceleración y aceleración claramente perceptibles.
* Change of pace: ejecutable sin modificar necesariamente la trayectoria.

### 12. Efectos visuales pendientes

Extender los efectos discretos de movimiento al repertorio completo, diferenciados según el recurso, sincronizados con el gesto corporal, visibles también en intentos fallidos, breves y sin estética exagerada. La animación debe seguir siendo reconocible con los efectos desactivados.

### 13. Inteligencia contextual definitiva

Conservar la separación entre decisión, ejecución y resultado. Profundizar la evaluación de espacios disponibles, trayectorias defensivas, velocidad relativa, cobertura, cercanía al touch, distancia al ingoal, apoyos, atributos, repertorio técnico, fatiga, riesgo y beneficio. Evitar que un forward intente recursos innecesariamente complejos frente a una defensa bien organizada mientras un wing desaprovecha oportunidades razonables en espacios abiertos. No establecer restricciones absolutas por posición ni garantizar éxito automático.

---

## BLOQUE IV — PERSONALIDAD Y EXPRESIVIDAD: INTERVENCIÓN PRIORITARIA

### 14. Reconstrucción de la expresividad corporal

Desarrollar un sistema de expresividad que afecte perceptiblemente las animaciones y reacciones de los jugadores, diferenciando: carrera convencional, aceleración, sprint máximo, persecución, apoyo ofensivo, reorganización, preparación para recibir, fatiga, reacción ante una ruptura y recuperación después de una intervención.

### 15. Personalidad individual

Conectar los atributos y tendencias individuales con diferencias corporales y deportivas: estilo de carrera, frecuencia y amplitud de movimientos, intensidad de aceleración, postura, creatividad, atrevimiento, conservación de la posesión y reacción ante situaciones inesperadas. Evitar estereotipos por bloque forward/back; las diferencias deben surgir de cada jugador.

### 16. Reacciones colectivas ante rupturas

Cuando un jugador supera la línea defensiva, la escena debe transformarse perceptiblemente: el portador aumenta intensidad cuando corresponda, los defensores reaccionan según posición/lectura/cobertura y los compañeros reorganizan sus apoyos con urgencia deportiva real, sin reacciones simultáneas artificiales ni efectos cinematográficos artificiales.

---

## BLOQUE V — CONTACTOS Y TACKLES: PROFUNDIZACIÓN Y EQUILIBRIO

### 17. Consolidación de la arquitectura de contacto

Conservar contactos mediante vectores relativos, desplazamiento progresivo, segundos defensores y resultados combinables. Profundizar diferencias visuales y físicas entre contactos frontales, laterales, diagonales, desde atrás, tackles positivos, salvadores, dobles, asistidos, disputados, rotos, fallidos y con avance ofensivo.

### 18. Corrección de la participación excesiva de segundos defensores

Investigar la proporción anterior (1.717 / 3.063 ≈ 56%) y validar el efecto de las restricciones espaciales y de cobertura exterior; evaluar cuándo incorporar un segundo defensor, cuándo mantener cobertura, consecuencias de abandonar la línea, coordinación de ambos defensores y reorganización posterior.

### 19. Validación visual del tackle positivo

Perfeccionar la representación visual y física del retroceso reconocible desde la cámara habitual.

### 20. Tackles laterales, salvadores y persecuciones

Profundizar animaciones dependientes de la posición relativa, sin reposicionamientos artificiales, validando persecuciones, direcciones variadas y contactos cercanos al ingoal.

### 21. Contactos dobles y asistidos

Resolver superposición de modelos, coordinación de participantes, diferenciación simultánea vs posterior, continuidad de animaciones, formación de ruck y reorganización defensiva.

### 22. Topetazos y rupturas por potencia

Validar y perfeccionar secuencias de dominio ofensivo, pérdida de equilibrio defensivo y continuidad del portador sin desplazamientos exagerados ni teletransportes.

### 23. Handoff: consolidación de la mecánica existente

Validar claridad visual, sincronización con posesión, reacción defensiva, continuidad, los cuatro resultados (`CLEAR`, `PARTIAL`, `DELAY`, `FAILED`), combinación con otros recursos, frecuencia natural y reglamento.

### 24. Continuidad física y reglamentaria

Validar conjuntamente inercia, avance/retroceso, equilibrio, continuidad corporal, resolución de contactos, rucks, presentación de pelota, offloads, recuperaciones, reorganización y arbitraje.

### 25. Criterio de aceptación

Un espectador debe poder distinguir las principales variantes de contacto observando el partido, sin depender de etiquetas ni estadísticas.

---

## BLOQUE VI — OFFLOADS: FINALIZACIÓN VISUAL Y VARIEDAD

### 26–28. Profundización, variantes y sincronización corporal

Validar e implementar según corresponda: offload durante contacto, pérdida de equilibrio, caída, descarga reglamentaria desde el suelo, descargas a una y dos manos, durante contactos asistidos, recepciones en movimiento, descargas imprecisas, intercepciones e intentos fallidos. Sincronizar la liberación con el gesto corporal sin interrumpir artificialmente la caída ni violar obligaciones posteriores al tackle.

---

## BLOQUE VII — FÍSICA INTEGRAL DE LA PELOTA

### 29–34. Arquitectura física, colisiones, oclusión, sincronización y estados

Completar representación física 3D lógica determinista (posición, velocidad, gravedad, aceleración, inercia, rotación, rebotes ovalados, rodamiento, fricción, pérdida de energía), colisiones (jugadores, extremidades, césped, postes), oclusión visual en formaciones/agrupaciones manteniendo posición física, sincronización con animaciones de manos/pies/cuerpo y coherencia de estados físicos y deportivos.

---

## BLOQUE VIII — ROTACIÓN Y TRAYECTORIAS DIFERENCIADAS

### 35–39. Rotación real, pases, patadas, trayectorias y pase forward

Diferenciar rotación y trayectorias en pases (corto, manos, spin pass, largo, offload, desde el suelo, impreciso) y patadas (palos, tácticas largas, altas, grubbers, cortas sobre la defensa, espiral). Auditar y validar la detección reglamentaria del pase forward según World Rugby (dirección respecto del portador / manos hacia atrás vs inercia previa respecto del suelo) con pruebas controladas.

---

## BLOQUE IX — PATADAS A LOS PALOS: VALIDACIÓN FINAL

### 40–41. Orientación, preparación y pie dominante

Validar visualmente tee, orientación de la pelota, alineación respecto a palos, aproximación, golpeo, trayectoria, interacción con postes, y lateralidad diestros/zurdos en ambos sentidos de ataque, manteniendo estimación estable documentada cuando falten datos reales y variaciones individuales discretas.

---

## BLOQUE X — FORMACIONES FIJAS: FINALIZACIÓN

### 42. Lineout

Conservar 5/7 participantes, zonas adelante/medio/fondo, saltadores/levantadores y decisión defensiva salto vs maul. Completar lanzamientos imperfectos/torcidos, recepciones defectuosas, infracciones (not straight), movimientos previos, combinaciones, transiciones y animaciones de elevación/descenso.

### 43. Scrum

Validar posicionamiento y preparación sin esperas artificiales prolongadas, jugadores congelados ni bloqueos, manteniendo profundidad táctica y reglamentaria.

---

## BLOQUE XI — SUSTITUCIONES Y ARBITRAJE

### 44–46. Sustituciones interactivas en vivo, compatibilidad y reglamento

Permitir gestión en vivo real durante partidos interactivos (consultar estado, elegir cambio, modificar cambio pendiente, ejecutar en interrupción válida, ver disponibles y realizados, IA inteligente). Resolver incompatibilidad entre simulación rápida confirmada, reproducción histórica y partido interactivo en vivo sin alterar resultados confirmados. Completar límites reglamentarios, temporales, primeras líneas, interrupciones válidas y entrada/salida visual.

### 47. Tarjeta roja de 20 minutos

Investigar la normativa URBA aplicable; si no está verificada oficialmente para la temporada simulada, implementar configuración reglamentaria parametrizable sin presentar una hipótesis como regla confirmada.

---

## BLOQUE XII — REPETICIONES: PERSISTENCIA Y FIDELIDAD

### 48–50. Consolidación, persistencia y validación

Conservar la arquitectura de captura y agregar estrategia eficiente de persistencia (eventos/estados/cinta comprimida o versionada en IndexedDB con verificación exacta) para que las repeticiones reproduzcan exactamente la jugada original tras recargar, durante y después del partido, a múltiples velocidades y con retroceso.

---

## BLOQUE XIII — INTERFAZ Y EXPERIENCIA DE USUARIO

### 51–53. Flujo previo al partido, eliminación de cartel intrusivo y guardados locales

Renovar profesionalmente selección/planificación de entrenamientos, formación titular/suplentes, preparación previa y transiciones conservando identidad visual URBA Manager. Auditar y eliminar «Hay una acción por confirmar» como indicador genérico de carga diferenciando carga, procesamiento, confirmación real, error y completado. Validar y consolidar guardados locales IndexedDB sin migraciones destructivas, informando pérdida al borrar datos del navegador.

---

## BLOQUE XIV — VALIDACIÓN INTEGRAL Y PUBLICACIÓN

### 54–60. Auditoría, pruebas controladas, muestra amplia, validación visual, matriz de aceptación, criterios de cierre e integración

Ejecutar pruebas controladas por sistema, muestra amplia de partidos completos, validación visual (escritorio y móvil, cámara habitual, velocidades, destacados, partido completo, repeticiones), mantener la matriz de aceptación con estados verificables e integrar/publicar solo cuando CI del SHA final y criterios de aceptación se cumplan.

---

## BLOQUE XV — CONTINUIDAD AGÉNTICA Y PROTECCIÓN CONTRA LÍMITES DE USO

### 61–64. Persistencia, commits progresivos, protocolo de interrupción y autonomía

Mantener este mandato y la matriz actualizados en Git, hacer commits pequeños y frecuentes subidos a GitHub tras cada avance probado, documentar el punto exacto de continuación si se aproxima un límite y trabajar de manera autónoma.
