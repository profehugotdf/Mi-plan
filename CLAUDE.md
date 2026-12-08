# Mi plan / Plan de Ciclos (repo Mi-plan)

> Archivo de instrucciones para Claude (y para cualquiera que trabaje en este repo). Se lee solo al arrancar una conversación con este repo. Si algo de acá deja de ser cierto, actualizalo en el mismo cambio.


Periodización de natación, bici, carrera, kayak y fuerza a partir de la planilla de Hugo:
- curva EXPONDIST, % de carga y zonas;
- ciclos encadenados por evento;
- calendario, semana con horarios y "Plan de hoy" con semáforo de cumplimiento;
- proyección de la Forma y "¿Cómo estoy hoy?" (HRV, TSB y nutrición);
- umbrales y perfil; importar .FIT y .TCX de Garmin;
- sesiones que manda Rumbo.

Lo comparten colegas, su hermano y su primo: la terminología de entrenamiento tiene que ser correcta (periodización, no "planificación"). Hugo prefiere la periodización inversa.

## Lo propio de este repo

- No tiene número de versión visible. Si se agrega, que sea con el mismo formato que Bici o Kayak.
- **Lee** las claves de las otras apps: `correr_sesiones`, `bici_sesiones`, `kayak_sesiones`, `fuerza_sesiones`, `rumbo_sesiones`. Cada una tiene un formato distinto: normalizar al leer, sin asumir.
  - Correr guarda `fecha` al **terminar**, no al empezar; para el inicio, usar `inicioISO` si existe.
  - `fuerza_sesiones.fecha` es solo `AAAA-MM-DD`: no pasarla por funciones de fecha y hora.
- Ciclo nuevo: si la persona no eligió todavía, un asistente pregunta qué deportes entrena y qué modelo de periodización quiere (`plan_preferencias_ciclo`). Sin elección guardada se toma la del último ciclo. `configBase()` es neutro (lineal, los 5 deportes); `configDefault()` le aplica las preferencias.
- **Escribe**: `plan_preferencias_ciclo`, `plan_ciclos_v1`, `entrenamiento_umbrales`, `entrenamiento_perfil`, `entrenamiento_hrv_registro`, `entrenamiento_proximo_evento`, `entrenamiento_plan_hoy`, `plan_minimos_config`, `plan_minimos_sueno`, `plan_minimos_sueno_calidad`.
- **Mínimos** (pestaña propia): fuerza, aeróbico, proteína y sueño por semana de domingo a sábado, con racha y últimas 8 semanas. Usa las sesiones de `informeContexto()` (apps + natación + Garmin importado, ya con fecha local) y `nutricionDia`/`leerPerfil`; no tiene lectura propia de sesiones. La parte pura (`mnResumenSemana`, `mnRacha`, `mnCfgEfectiva`, entre los marcadores `INICIO/FIN MÍNIMOS PURO`) se prueba con `node tests/minimos.js`. Metas por defecto = referencias generales de la OMS (150 min de aeróbico, 2 sesiones de fuerza), editables en la pestaña. La semana en curso nunca se pinta en rojo ("en camino"). Una semana cuenta como cumplida con fuerza y aeróbico en verde y proteína en verde o sin datos de Nutrición; el sueño (carga manual en h y min, con calidad mala/regular/buena en `plan_minimos_sueno_calidad`; guarda horas decimales) y las calorías (solo informativas) no cuentan. Sin peso en Perfil no se inventa una meta de proteína.
- **Recuperación estimada** ("¿Cómo estoy hoy?", fila Recuperación): `calcularRecuperacion(sesiones, ahoraMs, estadoHrv)` + `horasRecuperacionSesion(tss)` (pura). Horas por sesión = 0,3·TSS hasta 100, +0,45 por punto desde ahí, tope 96 h; se acumulan desde el fin de cada sesión y bajan 1 h por hora; HRV Bajo ×1,25, Desequilibrado ×1,1. Es una guía (no es Firstbeat) y no entra en el veredicto del semáforo (`info:true`). Prueba: `node tests/recuperacion.js`.
- **Salto (CMJ)** ("¿Cómo estoy hoy?", fila Salto, 8-dic): lee `entrenamiento_saltos` que escribe Fuerza (solo `tipo:'cmj'`, normalizando) y compara el mejor CMJ del último día con el promedio de los mejores CMJ diarios de los 28 días anteriores a ese salto (hacen falta ≥ 3 días). Bandas orientativas: baja ≥ 5 % amarillo, ≥ 10 % rojo (un cuadro a 240 fps ≈ 2 %). Es informativa (`info:true`, no entra en el veredicto); si el último salto tiene más de 3 días queda en gris. Parte pura entre `INICIO/FIN SALTOS PURO`; prueba: `node tests/saltos.js`. Si Fuerza cambia el formato de la clave, adaptar acá.
- **Asistente de entrenamiento** (Hugo, 19-nov: para parientes y amigos triatletas sin formación de entrenador). Botón "🧭 Armar mi plan con el asistente" en Ciclo; el formulario de siempre quedó como "🛠️ Modo entrenador". Pasos: objetivo (sprint, olímpico, 70.3, Ironman, 10 km, 21 km, sin carrera), fecha, nivel, deportes, horas máximas por semana, días y día largo, resumen con el por qué. Decisiones de Hugo: el asistente elige solo el modelo y las fases; las sesiones salen completas (entrada en calor, principal con series y zona, vuelta a la calma).
  - Lógica pura en el bloque `/*ASIS-INI*/…/*ASIS-FIN*/` (después de `calcularDia`): `asisPlan(perfil, ctx)` → fases y semanas (carga/descarga 3:1, o 2:1 si está empezando o tiene ≥ 50 años; lineal salvo carrera larga y no principiante → inversa; afinación 1–2 semanas), `asisSesionesSemana` (cantidad por deporte, minutos, larga en el día largo, transición en el día largo cerca de la carrera, tope de minutos de calidad `ASIS_CAL_MAX`, test de umbral la semana 1 si falta), `asisBloques`, `asisZonaTxt` (zonas % del pulso de umbral: carrera y kayak con Friel de carrera `ASIS_ZP` 85/90/95/100; bici con Friel de ciclismo `ASIS_ZP_BICI` 81/90/94/100, igual que `HRZ` de Bici (ambas salen de `ZP_CORTES`; `zpTablaReloj` arma la tarjeta de Datos para el reloj); pulsaciones de ceil(umbral·desde) a ceil(umbral·hasta)−1, como Correr; ritmo y FTP si hay; sin umbral, pulso ≈ por la edad; natación solo RPE), `asisConfigCiclo`. Prueba: `node tests/asistente.js`.
  - **Adaptación de los tejidos** (Hugo, 8-dic: "¿tiene en cuenta los tiempos de adaptación de los diferentes tejidos?"): el sistema cardiovascular se adapta en semanas y los tendones y huesos en meses; el volumen (sobre todo el de impacto) no tiene que subir más rápido. En los planes nuevos (`perfil.topes = 1`, que pone `asisAbrir`): (1) la semana 1 parte de la carga real, `perfil.base = asisBaseReal(sesiones, hoy)` (promedio semanal de las últimas 4 semanas completas, con `informeContexto().sesiones`; se **congela en el perfil** para que el plan no cambie con el tiempo): horas = base +5 % (mínimo 2 h); sin 2 semanas con datos se usa el 60–70 % de las horas máximas de siempre; (2) cada semana de carga sube como mucho 15 % (10 % si empieza o tiene ≥ 50 años) sobre la anterior de carga; (3) los minutos de **carrera** suben como mucho 10 % por semana (o 10 min), con la descarga al 75 % y la afinación al 80 % de la última semana de carga (`asisTopeCarrera`; lo que sobra va a las sesiones suaves de bici, natación y kayak); sin historial de carrera, referencia de 45 min/semana. Son topes prudentes, no una ley (el "10 %" no tiene base científica firme). Los planes viejos, sin `topes`, se calculan como antes. Además (issue #3, 8-dic, solo planes con `topes`): (4) si una semana de carga trae una sesión de carrera más intensa que la última semana de carga (`asisIntensidadCarrera`: tempo/test 1, ritmo/umbral 2, vo2 3), los minutos de carrera no suben esa semana; (5) quien empieza (`nivel:'inicio'`) corre en intervalos de trote y caminata por etapas (`asisCaminarCorrer`: semanas 1–2 1'/2', hasta la 4 2'/1', 6 3'/1', 8 5'/1', 10 8'/1', 12 12'/1', continuo desde la 13) y no hace calidad de carrera las primeras 8 semanas; (6) fuerza con bloque de tendones (talones lentos e isométrico) desde el principio, y saltos bajos recién desde la semana 13 (principiante), 10 (≥ 50 años) o 7 (resto); (7) parate: `perfil.base.previa` (12 semanas anteriores a las 4 de `base`); si casi no entrenó en las últimas 4 semanas (< 2 con datos) pero venía con ≥ 3 h/semana, el plan arranca en la mitad de eso, con ciclo 2:1 y la carrera desde la mitad de lo previo (mínimo 45 min). Pendiente: nada de este issue.
  - Los ritmos por zona del asistente (`ASIS_ZRITMO`) son los mismos cortes que `PACE_ZONAS` de Correr (1,29 / 1,14 / 1,06 / 1,00 / 0,90 × ritmo de umbral).
  - Se guarda en el ciclo `asistente: {v:1, perfil}` más los campos de siempre; las sesiones **no** se guardan: se recalculan (si cambia el umbral, cambian las zonas). `calcularDia` llama a `asisAjustarDia` (horas y sesiones de la semana real del plan, así Calendario, Forma e Informe cuentan lo mismo). Pantallas: `asisAbrir`/`asisRender`/`asisCrear` (acorta un ciclo anterior que se pise, con confirmación; si otro empieza dentro, no deja), `asisRenderResumenCiclo` (tarjeta en Ciclo con fases y semanas), `asisRenderHoy` (tarjeta "Tu sesión de hoy"; esconde "Sesiones de series sugeridas"), y el detalle del día del Calendario.
- **Correr, respaldo desde su base**: si el espacio de localStorage se llena, el resumen `correr_sesiones` no entra y la clave queda vacía, aunque Correr tenga todo su historial en IndexedDB. Por eso `leerSesionesCrudas()` fusiona (por `id`) el resumen con lo que lee `cargarSesionesCorrerDeBase()` de la base `correr_almacen` (solo lectura, nunca la crea; conserva las muestras solo de los últimos 30 días) y vuelve a dibujar cuando termina. La tarjeta de Volumen acumulado avisa si una disciplina no tiene sesiones y muestra el estado de esa base. Desde el 3-dic, lo mismo para **Kayak** (`kayak_almacen`, v166) y **Fuerza** (`fuerza_almacen`): `cargarSesionesDeBaseApp(_otrasBases.kayak|fuerza)` lee la base (sin crearla; muestras solo de 30 días) y `leerSesionesCrudas` la fusiona con el resumen de localStorage por `id`.
- Sesiones de Rumbo: `importarDesdeRumbo()`, `tssRumbo()` y `rumboDuplicada()` / `limpiarDuplicadosRumbo()`. No se cuentan dos veces las salidas que también grabó una app dedicada.

## Quién y cómo trabajamos

- Usuario: Hugo (profe de educación física y entrenador de triatlón en Ushuaia). Escribe en castellano rioplatense; la app, los textos y los comentarios del código también van en rioplatense.
- Prueba todo en el teléfono: Brave para Android (Samsung S26 Ultra). Manda capturas o videos de pantalla. En Android no hay herramientas de desarrollador: cualquier diagnóstico tiene que estar **adentro de la app** (una tarjeta o un botón de "copiar").
- Si Hugo pega código o un prompt que viene de otra conversación, **primero mirá cómo está el repo ahora** y después actuá. No lo apliques a ciegas.
- **GitHub es la única fuente de verdad.** Arrancá siempre desde lo que está en `main`, nunca desde una copia vieja de otra conversación. Ya pasó: dos versiones de Mi plan se separaron y hubo que unirlas a mano.
- **Pendientes en Issues de GitHub** (Hugo, 3-dic: "a veces no recuerdo en qué chat te hice peticiones"). Al arrancar, mirar los últimos commits y los issues abiertos de este repo (`gh api repos/profehugotdf/Mi-plan/issues`; si la sesión no tiene acceso, `add_repo` con `access:"push"`). Lo que Hugo pida y no quede terminado en ese momento, o una propuesta que espera su respuesta, se anota como issue con sus palabras (y lo que mostraba la captura, si hubo). El commit que lo resuelve lo cierra con `Closes #N` en el mensaje (GitHub solo entiende la palabra en inglés). Si un pedido toca varias apps: un issue en cada repo, enlazados entre sí. Al terminar, decirle a Hugo qué issues se cerraron y cuáles siguen abiertos.

## Filosofía de las apps (todas iguales)

- **Un solo `index.html`** con el CSS y el JS adentro. Sin dependencias externas ni build. Funciona sin conexión.
- Hosting: GitHub Pages en `profehugotdf.github.io/<repo>/`. Lo que se sube a `main` se publica solo, en un minuto.
- Pensada para el celular: botones grandes, tolerante a pantallas apagadas y a cortes de señal.
- **No perder datos nunca.** Si guardar falla, que se vea en pantalla, y la sesión no se descarta. Nada de `catch(e){}` mudos en lo que guarda.
- Cambios aditivos: no tocar lo que ya anda (poses, fórmulas calibradas, claves de almacenamiento) salvo que el pedido sea justo eso.

## Cómo entregar un cambio

1. Leer el código que se va a tocar (y lo que lo usa) antes de editar.
2. Si es un bug, primero reproducirlo con una prueba (Node con el pedazo de JS, o Playwright con la página). Después arreglarlo y ver que la prueba pase.
3. Chequear la sintaxis de cada `<script>` (por ejemplo con `node -e "new Function(código)"` o `node --check` sobre el JS extraído).
4. Si la app muestra un número de versión, subirlo y anotar en el comentario de historial **qué se cambió y por qué** (incluido lo que dijo o mostró Hugo).
5. Commit en castellano, directo a `main`, y avisarle a Hugo en pocas líneas qué cambió y cómo probarlo en el teléfono.

## Lo usan otras personas

Además de Hugo, usan las apps su primo, su hermano y compañeros, cada uno en su teléfono y con sus datos (que quedan solo en ese teléfono).

- **Nada personal en el código.** Nada de valores por defecto pensados para Hugo: peso, edad, umbrales, calibraciones de sus equipos, su ciudad, su nombre en los ejemplos. Lo personal se pregunta o se toma del perfil compartido (`entrenamiento_perfil`, `entrenamiento_umbrales`), y si no hay nada, se usa un valor neutro.
- **Los cambios en cómo se guardan los datos tienen que leer lo viejo** (migrar), nunca empezar de cero ni borrar. Una actualización les llega a todos al instante.
- Lo que depende de un equipo (rodillo, sensor, ergómetro) tiene que decir qué hace falta y cómo calibrarlo, para quien no lo tiene configurado.

## Ecosistema compartido (mismo origen profehugotdf.github.io)

Todas las apps comparten `localStorage` (unos 5 MB en total para todas) y pueden leer las claves de las otras.

- `entrenamiento_forma_registro`: `[{fecha:'AAAA-MM-DD', deporte, tss, id, calorias?}]`. Es la Forma combinada (CTL/ATL/TSB con EWMA). Cada app hace upsert **por id** y **nunca** pisa las entradas de otra. La fecha es **local**: no usar `toISOString().slice(0,10)`, porque corre el día (bug que ya pasó).
- `entrenamiento_umbrales`: `{ritmoUmbralCarreraSegKm, pulsoUmbralCarrera, ftpBici, pulsoUmbralBici, pulsoUmbralKayak, historial}`. Se leen como respaldo cuando la app no tiene uno propio. Al escribir, leer el objeto entero y tocar solo lo propio.
- `entrenamiento_perfil`: `{pesoKg, fechaNacimiento, sexo, historialPeso…}`. Mismo criterio que umbrales.
- **Zonas de pulso** (Hugo, 6-dic: "consistente y adecuada para cada disciplina y que no genere confusiones en Garmin"): una tabla por disciplina, la de Friel sobre el pulso de umbral (LTHR), **igual en Correr, Bici, Kayak y Mi plan**. Cortes en % del umbral (cada zona es [desde, hasta)): carrera y kayak 85 / 90 / 95 / 100; ciclismo 81 / 90 / 94 / 100; en las dos, Z5a 100–103, Z5b 103–106, Z5c desde 106. Nombres en 5 zonas: Z1 Recuperación, Z2 Aeróbico, Z3 Tempo, **Z4 Subumbral**, **Z5 Umbral y superior**; en 7 zonas: Z5a Umbral, Z5b Capacidad aeróbica, Z5c Anaeróbico. "Umbral" nunca es el nombre de la Z4 (está por debajo del umbral) ni "Anaeróbico" el de toda la Z5. En pulsaciones: de `ceil(umbral·desde)` a `ceil(umbral·hasta)−1`. Si se cambia en una app, cambiarlo en las cuatro. Mi plan (Datos) muestra la tabla en bpm lista para cargar en el reloj Garmin. Las zonas de potencia (Coggan) y de ritmo son otra cosa y no se tocan.
- Resúmenes que lee Mi plan: `correr_sesiones`, `bici_sesiones`, `kayak_sesiones`, `fuerza_sesiones`, `rumbo_sesiones`. Lo pesado (muestras, tracks) va a IndexedDB, y en localStorage queda un resumen sin muestras (`_resumen:true`) con la misma clave.
- TSS:
  - Correr y Kayak: `100 × horas × (valor/umbral)²`.
  - Bici: potencia normalizada/FTP.
  - Fuerza: sRPE de Foster (`RPE × min / 6`).
  - Rumbo: NGP con pendiente para correr, potencia estimada/FTP para bici.
  - Una salida grabada por Rumbo **y** por la app dedicada cuenta una sola vez, la de la dedicada.
- Rumbo abre las otras apps con `#rumbo=` en el link:
  - Bici, Correr y Kayak: `z` + base64url de JSON comprimido con deflate-raw. Bici y Correr reciben el mismo paquete (gpx con la altura, escenas, horizonte, cerros, suelo y `land`: qué hay a cada costado cada 25 m: uso del suelo, casa más cercana con pisos y distancia, tipo de camino); Kayak recibe `app:'kayak'`, puntos, orillas y perfil, horizonte y cerros.
  - Mi plan: base64 de `{v,s:[sesiones]}`, sin comprimir.
- Hay una app de Backup (`profehugotdf.github.io`) que exporta y restaura localStorage e IndexedDB de todas.
