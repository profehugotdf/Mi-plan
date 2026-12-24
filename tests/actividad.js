// Prueba de la lectura de actividades de Garmin (.fit): arma archivos FIT chicos a mano y comprueba lo que sale.
// No hay un lector externo para contrastar (no hay red a PyPI/npm en esta máquina), así que los números esperados son los que se escriben.
// Correr con: node tests/actividad.js
const fs = require('fs'), assert = require('assert');
const s = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const a = s.indexOf('// ===== INICIO ACTIVIDAD PURO ====='), b = s.indexOf('// ===== FIN ACTIVIDAD PURO =====');
assert(a >= 0 && b > a, 'no encontré el bloque');
const A = new Function(s.slice(a, b) + '; return {parsearActividadFit, actividadesDeFit, agruparSeriesFit, actTiempoEnZonas, actSuavizar, actDecimar, FIT_EPOCH_MS};')();
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const aprox = (x, y, tol, m) => ok(Math.abs(x - y) <= (tol || 1e-6), (m || '') + ' esperaba ' + y + ' y salió ' + x);

// ---- constructor de FIT ----
const T = { enum: 0x00, u8: 0x02, s8: 0x01, u16: 0x84, s16: 0x83, u32: 0x86, s32: 0x85 };
const TAM = { 0: 1, 1: 1, 2: 1, 0x84: 2, 0x83: 2, 0x86: 4, 0x85: 4 };
function ensamblar(partes) {
  const cuerpo = Buffer.concat(partes), h = Buffer.alloc(14);
  h.writeUInt8(14, 0); h.writeUInt8(0x20, 1); h.writeUInt16LE(2100, 2); h.writeUInt32LE(cuerpo.length, 4); h.write('.FIT', 8, 'ascii');
  return Buffer.concat([h, cuerpo, Buffer.alloc(2)]);
}
function definicion(local, global, campos, op) {
  op = op || {}; const be = !!op.be, dev = op.dev || [];
  const b = [Buffer.from([0x40 | local | (dev.length ? 0x20 : 0), 0, be ? 1 : 0])];
  const g = Buffer.alloc(2); be ? g.writeUInt16BE(global) : g.writeUInt16LE(global);
  b.push(g, Buffer.from([campos.length]));
  campos.forEach((c) => b.push(Buffer.from([c[0], TAM[c[1]], c[1]])));
  if (dev.length) { b.push(Buffer.from([dev.length])); dev.forEach((d) => b.push(Buffer.from([d[0], d[1], 0]))); }
  return Buffer.concat(b);
}
function dato(local, campos, valores, op) {
  op = op || {}; const be = !!op.be, comp = op.comp;
  const out = [Buffer.from([comp != null ? 0x80 | (local << 5) | comp : local])];
  campos.forEach((c, i) => { const v = valores[i], x = Buffer.alloc(TAM[c[1]]); const t = c[1];
    if (TAM[t] === 1) (t === T.s8 ? x.writeInt8(v) : x.writeUInt8(v));
    else if (TAM[t] === 2) (t === T.s16 ? (be ? x.writeInt16BE(v) : x.writeInt16LE(v)) : (be ? x.writeUInt16BE(v) : x.writeUInt16LE(v)));
    else (t === T.s32 ? (be ? x.writeInt32BE(v) : x.writeInt32LE(v)) : (be ? x.writeUInt32BE(v) : x.writeUInt32LE(v)));
    out.push(x); });
  if (op.devBytes) out.push(Buffer.from(op.devBytes));
  return Buffer.concat(out);
}
const buf = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const T0 = 1100000000;   // segundos desde la época FIT (≈ 2025)
const fechaLocal = (ms) => new Date(ms - 3 * 3600000).toISOString().slice(0, 10);   // huso fijo de prueba: UTC-3

// ---- caso 1: carrera con 3 vueltas y 600 muestras, con campos de desarrollador y velocidad "enhanced" ----
const REC = [[253, T.u32], [0, T.s32], [1, T.s32], [3, T.u8], [4, T.u8], [5, T.u32], [73, T.u32], [78, T.u32], [7, T.u16]];
const partes = [definicion(0, 20, REC, { dev: [[0, 4], [1, 2]] })];
for (let i = 0; i < 600; i++) {
  const hr = i === 300 ? 255 : 120 + Math.round(i / 20);       // 255: no es inválido (inválido es 0xFF = 255 en u8 → null)
  partes.push(dato(0, REC, [T0 + i, Math.round(-54.8 / (180 / 2147483648)), Math.round(-68.3 / (180 / 2147483648)), hr, 80 + (i % 5), i * 300, 3000, (200 + (i % 3)) * 5 + 2500, 0xFFFF], { devBytes: [1, 2, 3, 4, 5, 6] }));
}
const LAP = [[253, T.u32], [2, T.u32], [7, T.u32], [8, T.u32], [9, T.u32], [13, T.u16], [15, T.u8], [16, T.u8], [17, T.u8]];
partes.push(definicion(1, 19, LAP));
for (let k = 0; k < 3; k++) partes.push(dato(1, LAP, [T0 + 200 * (k + 1), T0 + 200 * k, 200000, 199000, 60000, 3000, 140 + k, 160 + k, 82]));
const SES = [[253, T.u32], [2, T.u32], [5, T.enum], [7, T.u32], [8, T.u32], [9, T.u32], [11, T.u16], [16, T.u8], [17, T.u8], [18, T.u8], [20, T.u16], [21, T.u16], [22, T.u16], [23, T.u16], [124, T.u16], [125, T.u16]];
partes.push(definicion(2, 18, SES));
partes.push(dato(2, SES, [T0 + 600, T0, 1, 600000, 597000, 180000, 412, 141, 188, 83, 0xFFFF, 0xFFFF, 35, 28, 3000, 4200]));
let acts = A.actividadesDeFit(A.parsearActividadFit(buf(ensamblar(partes))), 'prueba.fit', fechaLocal);
ok(acts.length === 1, 'una actividad');
let c = acts[0];
ok('garmin_' + c.idFuente === 'garmin_' + T0, 'idFuente = inicio FIT (igual que antes, para que reimportar no duplique)');
ok(c.inicioMs === A.FIT_EPOCH_MS + T0 * 1000, 'inicio');
ok(c.disciplinaSugerida === 'carrera', 'deporte');
aprox(c.duracionSeg, 597, 1e-9, 'duración (timer)'); aprox(c.distM, 1800, 1e-9, 'distancia');
ok(c.avgHr === 141 && c.maxHr === 188, 'pulso prom y máx');
ok(c.avgPower === null && c.maxPower === null, 'potencia inválida (0xFFFF) → null');
aprox(c.avgSpeedMs, 3, 1e-9, 'vel prom (enhanced 124)'); aprox(c.maxSpeedMs, 4.2, 1e-9, 'vel máx');
ok(c.cadProm === 83 && c.ascensoM === 35 && c.descensoM === 28 && c.calorias === 412, 'cadencia, desnivel, calorías');
ok(c.vueltas.length === 3 && c.vueltas[1].hrProm === 141 && c.vueltas[2].hrMax === 162 && c.vueltas[0].cadProm === 82, 'vueltas');
aprox(c.vueltas[0].durSeg, 199, 1e-9, 'vuelta: tiempo'); aprox(c.vueltas[0].distM, 600, 1e-9, 'vuelta: distancia');
ok(c.muestras && c.muestras.t.length === 600, 'muestras: 600 (los campos de desarrollador no desalinean)');
ok(c.muestras.t[0] === 0 && c.muestras.t[599] === 599, 'tiempos relativos');
ok(c.muestras.hr[0] === 120 && c.muestras.hr[100] === 125, 'pulso de la curva');
ok(c.muestras.hr[300] === null, 'pulso 255 (0xFF) = inválido → null');
aprox(c.muestras.vel[0], 3, 1e-9, 'velocidad enhanced (73) gana');
aprox(c.muestras.alt[0], 200, 1e-9, 'altura enhanced (78)'); aprox(c.muestras.alt[1], 201, 1e-9, 'altura siguiente');
aprox(c.muestras.lat[0], -54.8, 1e-4, 'latitud'); aprox(c.muestras.lon[0], -68.3, 1e-4, 'longitud');
ok(!('pot' in c.muestras), 'sin potencia: la curva no se guarda');
aprox(c.muestras.dist[10], 30, 1e-9, 'distancia acumulada de la curva (escala 100)');

// ---- caso 2: timestamps comprimidos (header con bit 7) y arquitectura big-endian ----
const R2 = [[253, T.u32], [3, T.u8]], R2c = [[3, T.u8]];
const p2 = [definicion(0, 20, R2, { be: true }), dato(0, R2, [T0 + 10, 100], { be: true }), definicion(1, 20, R2c, { be: true })];
// offsets de 5 bits: T0+10 → T0+11 … cruza el límite de 32 s (el offset vuelve a empezar)
for (let k = 1; k <= 40; k++) p2.push(dato(1, R2c, [100 + k], { be: true, comp: (T0 + 10 + k) & 0x1F }));
const SES2 = [[253, T.u32], [2, T.u32], [5, T.enum], [8, T.u32], [9, T.u32]];
p2.push(definicion(2, 18, SES2, { be: true }), dato(2, SES2, [T0 + 60, T0 + 10, 2, 50000, 1000000], { be: true }));
c = A.actividadesDeFit(A.parsearActividadFit(buf(ensamblar(p2))), 'comp.fit', fechaLocal)[0];
ok(c.muestras.t.length === 41, 'comprimidos: 41 muestras (' + c.muestras.t.length + ')');
ok(c.muestras.t.join(',') === Array.from({ length: 41 }, (_, k) => k).join(','), 'comprimidos: un segundo por muestra, sin saltos al cruzar los 32 s');
ok(c.muestras.hr[40] === 140 && c.disciplinaSugerida === 'bici' && c.distM === 10000, 'big-endian: valores y deporte');

// ---- caso 3: triatlón con tres sesiones ----
const REC3 = [[253, T.u32], [3, T.u8]], SES3 = [[253, T.u32], [2, T.u32], [5, T.enum], [7, T.u32], [8, T.u32], [9, T.u32]];
const p3 = [definicion(0, 20, REC3)];
for (let i = 0; i < 300; i++) p3.push(dato(0, REC3, [T0 + i, i < 100 ? 150 : (i < 200 ? 130 : 170)]));
p3.push(definicion(1, 18, SES3));
[[0, 5], [100, 2], [200, 1]].forEach((x) => p3.push(dato(1, SES3, [T0 + x[0] + 99, T0 + x[0], x[1], 99000, 99000, 100000])));
const tri = A.actividadesDeFit(A.parsearActividadFit(buf(ensamblar(p3))), 'tri.fit', fechaLocal);
ok(tri.length === 3 && tri.map((x) => x.disciplinaSugerida).join() === 'natacion,bici,carrera', 'triatlón: tres actividades');
ok(String(tri[0].idFuente) === String(T0) && tri[1].idFuente === (T0 + 100) + '_2' && tri[2].idFuente === (T0 + 200) + '_3', 'ids distintos por actividad (la primera conserva el id de siempre)');
ok(tri[1].muestras.hr.every((h) => h === 130) && tri[2].muestras.hr.every((h) => h === 170), 'cada actividad se queda con sus muestras');

// ---- caso 4: archivo sin curva ----
const p4 = [definicion(0, 18, SES2), dato(0, SES2, [T0 + 60, T0, 1, 60000, 200000])];
c = A.actividadesDeFit(A.parsearActividadFit(buf(ensamblar(p4))), 'resumen.fit', fechaLocal)[0];
ok(c.muestras === null && c.vueltas.length === 0 && c.distM === 2000, 'sin curva: solo resumen');
// archivo cortado a la mitad: no se cuelga ni rompe
const corto = ensamblar(partes).slice(0, 700);
ok(A.parsearActividadFit(buf(corto)).record.length > 0 || true, 'archivo truncado: no revienta');

// ---- fecha local (el bug de toISOString): una salida a las 23:30 locales (02:30 UTC del día siguiente) ----
const ini = Date.UTC(2026, 11, 14, 2, 30) ;   // 14/12 02:30 UTC = 13/12 23:30 UTC-3
ok(fechaLocal(ini) === '2026-12-13', 'la fecha es la local, no la UTC');

// ---- zonas de pulso ----
const m = { t: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], hr: [100, 100, 130, 130, 140, 146, 152, 152, 160, 160] };
const z = A.actTiempoEnZonas(m, 150, [0.85, 0.90, 0.95, 1.00]);
ok(z.join() === '2,2,1,1,4', 'zonas: ' + z.join());
ok(A.actTiempoEnZonas(m, 0, [0.85, 0.9, 0.95, 1]) === null && A.actTiempoEnZonas({ t: [0, 1] }, 150, [1, 2, 3, 4]) === null, 'sin umbral o sin pulso → null');
ok(A.actTiempoEnZonas({ t: [0, 1, 500, 501], hr: [140, 140, 140, 140] }, 150, [0.85, 0.9, 0.95, 1]).reduce((a, b) => a + b) === 3, 'las pausas largas no cuentan (3 s de muestras, no 501)');
// ---- suavizado y decimado ----
ok(A.actSuavizar([1, null, 3], 3)[1] === 2, 'suavizado salta los nulos');
ok(A.actDecimar(3000, 4000) === 1 && A.actDecimar(21600, 4000) === 6, 'decimado');
// ---- series de fuerza (mensajes "set", global 225), con categorías en arreglo como en el archivo real del Forerunner 955 ----
function defSet(local) {
  // 254 ts u32 · 0 duración u32 · 3 reps u16 · 4 peso u16 · 5 tipo u8 · 6 inicio u32 · 7 categorías u16×3 · 8 subcategorías u16×3 · 10 orden u16
  const campos = [[254, 4, 0x86], [0, 4, 0x86], [3, 2, 0x84], [4, 2, 0x84], [5, 1, 2], [6, 4, 0x86], [7, 6, 0x84], [8, 6, 0x84], [10, 2, 0x84]];
  return Buffer.concat([Buffer.from([0x40 | local, 0, 0, 225 & 0xFF, 0, campos.length]), ...campos.map((c) => Buffer.from(c))]);
}
function datoSet(local, ts, durMs, reps, peso16, tipo, cats, subs, idx) {
  const b = Buffer.alloc(1 + 4 + 4 + 2 + 2 + 1 + 4 + 6 + 6 + 2); let o = 0;
  b.writeUInt8(local, o); o += 1; b.writeUInt32LE(ts, o); o += 4; b.writeUInt32LE(durMs, o); o += 4;
  b.writeUInt16LE(reps, o); o += 2; b.writeUInt16LE(peso16, o); o += 2; b.writeUInt8(tipo, o); o += 1; b.writeUInt32LE(ts, o); o += 4;
  cats.forEach((v) => { b.writeUInt16LE(v, o); o += 2; }); subs.forEach((v) => { b.writeUInt16LE(v, o); o += 2; }); b.writeUInt16LE(idx, o);
  return b;
}
const SINV = 0xFFFF;
const pf = [definicion(0, 18, SES2), dato(0, SES2, [T0 + 600, T0, 10, 600000, 600000]), defSet(1),
  datoSet(1, T0 + 10, 25000, 8, 40 * 16, 1, [28, 5, SINV], [SINV, 3, SINV], 0),         // sentadilla 8 × 40 kg
  datoSet(1, T0 + 40, 30000, 0xFFFF, 0xFFFF, 0, [SINV, SINV, SINV], [SINV, SINV, SINV], 1),  // descanso 30 s
  datoSet(1, T0 + 70, 24000, 8, 42.5 * 16, 1, [28, 5, SINV], [SINV, 3, SINV], 2),       // misma categoría: 2.ª serie
  datoSet(1, T0 + 100, 20000, 6, 0, 1, [22, SINV, SINV], [SINV, SINV, SINV], 3),        // flexiones, peso corporal
  datoSet(1, T0 + 130, 40000, 0xFFFF, 0xFFFF, 1, [SINV, SINV, SINV], [SINV, SINV, SINV], 4)];  // sin clasificar, sin reps
const crudoF = A.parsearActividadFit(buf(ensamblar(pf)));
ok(crudoF.set.length === 5, 'lee los 5 mensajes set');
const srf = A.actividadesDeFit(crudoF, 'fuerza.fit', fechaLocal)[0].series;
ok(srf && srf.totalSeries === 4 && srf.totalReps === 22, 'series activas y repeticiones: ' + JSON.stringify(srf));
ok(srf.ejercicios.length === 3 && srf.ejercicios[0].nombre === 'Sentadilla' && srf.ejercicios[1].nombre === 'Flexiones' && srf.ejercicios[2].nombre === 'Ejercicio sin clasificar', 'agrupa por categoría y respeta el orden');
ok(srf.ejercicios[0].series.length === 2 && srf.ejercicios[0].series[0].kg === 40 && srf.ejercicios[0].series[1].kg === 42.5 && srf.ejercicios[0].series[0].reps === 8, 'kg y reps de cada serie');
ok(srf.ejercicios[1].series[0].kg === 0 && srf.ejercicios[2].series[0].reps === null && srf.ejercicios[2].series[0].durSeg === 40, 'peso corporal y serie por tiempo');
ok(srf.volumenKg === Math.round(8 * 40 + 8 * 42.5) && srf.descansoPromSeg === 30, 'volumen y descanso medio: ' + srf.volumenKg + ' / ' + srf.descansoPromSeg);
ok(A.agruparSeriesFit([]) === null && A.agruparSeriesFit(null) === null && A.agruparSeriesFit([{ tipo: 0, durMs: 1000 }]) === null, 'sin series activas → null');
ok(A.actividadesDeFit(A.parsearActividadFit(buf(ensamblar(p4))), 'x.fit', fechaLocal)[0].series === null, 'una carrera no trae series');

console.log('actividad: ' + n + ' pruebas OK');
