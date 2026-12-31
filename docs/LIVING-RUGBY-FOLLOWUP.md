# Living Rugby · ampliación de aceptación 31/12/2026

Pendiente de implementación y validación. Revisar primero STATE.md, docs/LIVING-RUGBY.md y las diferencias con la rama jugable e88feae. No sobrescribir avances concurrentes.

## P0 Motor deportivo
- Usuario reporta dos tries irreales: portador corre de costado y cobertura profunda pasa de largo. Video SC–BAC, tramo 14:35–14:51, anotación de Francisco Calello; captura SIC–SC 16:46, Ciro Plorutti. Separar orientación visual de velocidad real y decisiones de cobertura. Revisar interceptación, frenado, rectificación, selección de objetivo y tackle cerca del ingoal. No garantizar tackle; conservar evasiones legítimas. Reproducir casos con semillas y registrar métricas antes/después. Versionar cambios deportivos para conservar actas.
- Patadas a palos: calibrar potencia y precisión por distancia, ángulo, viento, fatiga y habilidad. En Primera Superior, corto desde distancia habitual debe ser infrecuente, sin eliminarlo. Validar trayectoria física y resultado. Referencia audiovisual aportada: pateador se coloca detrás del tee, se desplaza lateralmente, pausa, aproxima, golpea y acompaña; reflejar pie dominante, apoyo y seguimiento. No publicar videos personales.

## P1 Ambiente
- Sustituir barullo estático por capas originales de bombo, platillos, repiques, trompetas, murmullo y aplausos. Patrones variables, sin canciones reales. Reacciones por sector a try propio/rival, quiebre, penal, conversión y final; controlar volumen y evitar saturación, sincronizar con reloj/replay y pausa.
- Público visible como personajes simplificados animados, no PNG de siluetas. Colores, brazos, banderas, instrumentos, grupos, desfases y LOD. Mantener asistencia/localía/distancia/importancia y nombres de agrupaciones verificados (no apodos). Medir rendimiento móvil.

## P1 Staff y noticias
- Investigar DT de Primera Superior de cada club con fuentes fechadas, distinguir temporada 2026/2027 y cargos. Si no hay evidencia tras búsqueda, entrenador ficticio explícitamente marcado. Mantener DT del usuario personalizado. Mostrar asistentes, PF y staff pertinente en banco, con identidad persistente y reacciones.
- Noticias más desarrolladas: contexto histórico con fuentes, precedentes verificables, resultados de carrera claramente simulados, diversidad editorial sin inventar citas. Marcar noticias como vistas al entrar en sección Noticias, no exigir abrir artículo; persistir y probar contador.

## P0 interfaz replay
- Captura SIC–SC muestra barra inferior Pausar / Seguir en vivo y rótulos duplicados del anotador. Usuario informa botones inferiores inoperantes o redundantes. Auditar hit testing, overlays y orientación táctil. Eliminar controles redundantes/inertes, conservar pausa funcional donde corresponda y renombrar Seguir en vivo a Saltar repetición. Debe regresar al instante vivo correcto sin duplicar eventos ni permitir rebobinado libre. Probar móvil en ambas orientaciones y archivo.

## Cierre
Actualizar bitácora por commit con archivos, pruebas, pendientes y SHA. No declarar implementado ni publicar hasta verificar CI y revisión visual. Las referencias audiovisuales se inspeccionaron mediante fotogramas; causa raíz todavía no confirmada.

## Bloque C · continuidad en corcho/vivo-xv

Se partió de e88feae (incluye PR 64 y 65), con el encargo de 951b677. Ya existen reputación y asistencia por club, retratos y editor, parciales y sonido básico. No volver a traer la rama antigua.

- COVER_XV en spatial-laws, app y career fija XV16c para nuevos partidos. XV16b conserva su camino. En unit, collective y spatial se proyecta la carrera cruzada, se distingue al perseguidor superado, se frena al cambiar de hombro y se reduce la separación entre compañeros en los últimos metros. En place-kick se ajustan impulso y elevación de pateos desde tee. Sin cambios a drops. En athlete y pitch se ajustan apoyo, brazos, seguimiento y orientación del portador.
- En desk y app, el único control de la repetición automática junto a la salida de pantalla completa es Saltar repetición. Se mantiene la pausa en el archivo y en vivo. Se retiró el rótulo de portador duplicado del canvas. El comando LIFE readEdition marca la edición completa.
- Validación inicial en curso. Ejecutar desde prototypes/a1 con Node 22.16 npm run check, node playable/browser-check.mjs y node --experimental-strip-types diagnostics/cover-audit.mjs 32. Primera comparación dio más tries en el candidato. Se corrigió la separación que expulsaba al segundo defensor y se está repitiendo. Pendientes ambiente, cuerpo técnico, archivo histórico, pruebas específicas, CI y Pages.
