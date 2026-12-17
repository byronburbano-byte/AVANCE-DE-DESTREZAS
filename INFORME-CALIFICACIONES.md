# Protección de calificaciones en HCA

## Alcance

La versión anterior enviaba celdas vacías pegadas como borrados, compartía un único borrador entre pestañas y exportaba únicamente los datos de la evaluación. También eliminaba notas al cambiar de curso o retirar estudiantes. El guardado de notas y la actualización del avance tenían confirmaciones independientes y la interfaz omitía los fallos del avance.

La nueva versión conserva los identificadores, separa borradores por proyecto, sala, cuenta, evaluación y pestaña, y compara la versión de cada casilla. Una escritura atómica incluye nota, versión e historial. Un conflicto detiene el reemplazo de la casilla y permite elegir entre el borrador y el valor remoto. La opción de borrar una nota requiere vaciarla y confirmar con Guardar calificaciones. El pegado omite vacíos y rechaza el bloque completo si algún puntaje es inválido.

Los registros de historial se guardan bajo `ccnn/{sala}/gradeHistory/{evaluación}/{estudiante}/{pregunta}/v{versión}`. Cada evento conserva el UID, correo, hora del servidor y valores anterior y nuevo. Cuando falta un valor, la casilla estaba vacía. La restauración de Coordinación crea otra versión. La matrícula, el orden de preguntas y los cambios de nombre conservan los identificadores usados por las notas.

## Pruebas con datos ficticios

| Escenario | Entorno | Resultado observado |
|---|---|---|
| 30 estudiantes y 20 preguntas | Authentication y Realtime Database locales | Se guardaron y se releyeron las 600 casillas, incluidos ceros. |
| Nueva sesión | Emuladores | Una autenticación posterior recuperó los valores guardados. |
| Dos sesiones sobre la misma casilla | Emuladores, dos tokens de la misma cuenta | Una escritura fue aceptada y la otra recibió 401. |
| Dos docentes en materias distintas | Emuladores | Se conservaron ambos puntajes. Se rechazó la escritura cruzada. |
| Eliminar y restaurar una nota | Emuladores | Coordinación consultó el valor anterior y lo restauró. Firebase rechazó la lectura, edición y eliminación del historial por el docente. |
| Actualizar la evaluación | Emuladores | Tras cambiar el nombre y añadir un estudiante se recuperaron las 600 notas. |
| Dos pestañas | Chrome, transporte simulado | Una pestaña conservó el borrador mientras la otra guardaba. Se detectó la apertura simultánea y se recuperó el borrador tras cerrar y abrir otra pestaña. |
| Pegado | Chrome, datos simulados | Se ignoró una celda en blanco, se conservó un cero y se rechazó un bloque con un valor fuera de rango. Se reconocieron coma y punto decimal. |
| Guardado y desconexión | Chrome, fallo de escritura simulado | El autoguardado esperó la inactividad, el borrador sobrevivió al fallo durante el envío y se confirmó al reintentar. |
| Conflicto de edición | Chrome, actualización remota simulada | El cambio local permaneció pendiente hasta confirmar qué versión guardar. |
| Respaldo con cambios pendientes | Chrome, descargas reales sobre datos ficticios | Se verificó la marca de pendiente en CSV y se reabrió el XLSX con cero, decimal y estado. El XLSX de confirmadas usó el valor de la consulta simulada. |
| Matrícula y notas | Node, transporte simulado | Pasaron las pruebas de los 15 cursos, grupos de Inglés, rechazo de escritura, cambio de cuenta y edición durante un guardado. |
| Importación de preguntas | Node y Realtime Database local | Pasaron la importación parcial y quimestral, el reparto, el reintento y la lectura posterior. |

### Cómo repetir las pruebas

Usar únicamente los emuladores de un proyecto de demostración. La prueba de integración escribe datos ficticios y carga reglas en el emulador local.

- Ejecutar `node tests/firebase-emulators.cjs` con Authentication en 9198 y Realtime Database en 9123 para demo-hca.
- Ejecutar `node tests/grade-tabs.cjs` con playwright-core disponible en Node y HCA_CHROME apuntando al ejecutable de Chrome.
- Ejecutar `node tests/teacher-roster-grades.cjs` y `node --test tests/roster-grades.test.cjs`.
- Ejecutar `node tests/question-import.cjs` con Realtime Database en 9124 para demo-hca-import.

## Publicación y riesgos pendientes

1. Guardar una copia de las reglas vigentes y comparar con database.rules.json. Si existen personalizaciones en producción, conciliarlas antes de publicar.
2. Publicar el archivo completo en Firebase Console → Realtime Database → Reglas. Las nuevas escrituras de notas incluyen el historial y requieren estas reglas.
3. Después de aprobar el PR y desplegar la aplicación, cerrar las pestañas antiguas y recargar la versión nueva. Las versiones anteriores pueden escribir sin generar historial. Los eventos empiezan con la primera modificación efectuada por la versión nueva.
4. Verificar en un entorno de prueba institucional la navegación, la recuperación y el aviso de fallo del avance. Las pruebas de concurrencia utilizaron sesiones independientes en un único equipo. No se utilizaron dos dispositivos físicos ni datos de producción.

La recuperación local depende del almacenamiento del navegador y del mismo perfil. La detección de pestañas y la recuperación de borradores abandonados se probaron con BroadcastChannel y Web Locks en Chrome. Los avisos al cerrar dependen del navegador. La hora verde la muestra el equipo tras la confirmación de Firebase. El historial utiliza la hora del servidor. El avance se escribe después de confirmar las notas y puede requerir reintento independiente. El historial aumenta el volumen de datos que recibe Coordinación.
