# Propuestas de aprendizaje para consolidar
Estado PROPOSAL, no memoria canónica. Corcho acepta como criterios de revisión, no como resultado comprobado.
- Andy: una aprobación limitada no se convierte en aprobación productiva. Evidencia PR #3 review 6386846824 y PR #5 review 6387354908.
- Andy: revisar los blobs contra ambos padres, conflictos semánticos y CI del candidato combinado, no solo el SHA previo. Evidencia PR #4 review 6387024456.
- Andy: cotejar versión, eventos, errores, idempotencia y reglas no soportadas entre arquitectura y contrato antes de habilitar consumidores. Evidencia PR #5 review 6387219040.
- Andy: además de retry y crash, probar dos comandos distintos con misma revisión; CAS in-memory no certifica persistencia ni dos pestañas. Evidencia PR #5 review 6387354908 y test tCAS de este candidato.
Corcho deberá consolidar en coordinación/learnings por PR separado, sin atribuir a main una actualización aún no integrada. Estas propuestas no cambian gobierno ni arquitectura.
