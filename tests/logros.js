// Prueba de Logros (Node). Correr con: node tests/logros.js
const fs = require('fs'), assert = require('assert');
const s = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const a = s.indexOf('// ===== INICIO LOGROS PURO ====='), b = s.indexOf('// ===== FIN LOGROS PURO =====');
assert(a >= 0 && b > a);
const L = new Function(s.slice(a, b) + '; return {lgEFSesion, lgTendenciaEF, lgDesacople, lgMejorTramoDist, lgMejorPotencia, lgMarcas, lgRecords, lgNivelRacha, lgDias, lgSumar};')();
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const aprox = (x, y, t, m) => ok(Math.abs(x - y) <= t, (m || '') + ' esperaba ' + y + ' y salió ' + x);

// ---- eficiencia de una salida ----
const u = { pulsoUmbralCarrera: 150, pulsoUmbralBici: 160 };
aprox(L.lgEFSesion({ deporte: 'carrera', duracionSeg: 1800, pulso: 130, ritmoSegKm: 360 }, u), (60000 / 360) / 130, 1e-9, 'EF carrera');
aprox(L.lgEFSesion({ deporte: 'carrera', duracionSeg: 1800, pulso: 130, distanciaM: 5000 }, u), (60000 / 360) / 130, 1e-9, 'EF carrera sin ritmo: sale de distancia/duración');
ok(L.lgEFSesion({ deporte: 'carrera', duracionSeg: 1800, pulso: 150, ritmoSegKm: 300 }, u) === null, 'salida a más del 95 % del umbral: no es aeróbica, no compara');
ok(L.lgEFSesion({ deporte: 'carrera', duracionSeg: 600, pulso: 130, ritmoSegKm: 360 }, u) === null, 'menos de 20 min: no compara');
ok(L.lgEFSesion({ deporte: 'carrera', duracionSeg: 1800, pulso: null, ritmoSegKm: 360 }, u) === null, 'sin pulso');
ok(L.lgEFSesion({ deporte: 'carrera', duracionSeg: 1800, pulso: 130, ritmoSegKm: 360 }, {}) !== null, 'sin umbral conocido: igual compara');
aprox(L.lgEFSesion({ deporte: 'bici', duracionSeg: 3600, pulso: 140, watts: 196 }, u), 1.4, 1e-9, 'EF bici');
ok(L.lgEFSesion({ deporte: 'kayak', duracionSeg: 3600, pulso: 140, watts: 196 }, u) === null, 'kayak: no hay medida común todavía');

// ---- tendencia ----
const hoy = '2026-12-19';
const mk = (dep, dias, hr, ritmo, w) => ({ deporte: dep, fecha: L.lgSumar(hoy, -dias), duracionSeg: 2400, pulso: hr, ritmoSegKm: ritmo, watts: w });
let ses = [mk('carrera', 2, 134, 380), mk('carrera', 9, 135, 380), mk('carrera', 16, 134, 382), mk('carrera', 30, 140, 380), mk('carrera', 40, 141, 382), mk('carrera', 50, 140, 381)];
let t = L.lgTendenciaEF(ses, hoy, u);
ok(t.carrera.nRec === 3 && t.carrera.nPre === 3, 'ventanas de 28 días: ' + t.carrera.nRec + '/' + t.carrera.nPre);
ok(t.carrera.nivel === 'sube' && t.carrera.pct > 3, 'misma velocidad con menos pulso: sube (' + t.carrera.pct + ')');
ok(t.bici.nivel === 'sin', 'sin salidas de bici: sin dato');
ses = [mk('carrera', 2, 140, 380), mk('carrera', 9, 140, 380), mk('carrera', 16, 140, 380), mk('carrera', 30, 140, 380), mk('carrera', 40, 140, 380), mk('carrera', 50, 140, 380)];
ok(L.lgTendenciaEF(ses, hoy, u).carrera.nivel === 'estable', 'igual: estable');
ses = [mk('carrera', 2, 140, 380), mk('carrera', 9, 140, 380), mk('carrera', 30, 140, 380), mk('carrera', 40, 140, 380), mk('carrera', 50, 140, 380)];
ok(L.lgTendenciaEF(ses, hoy, u).carrera.nivel === 'sin', 'con solo 2 salidas en la ventana no se juzga');
ses = [mk('carrera', 2, 141, 380), mk('carrera', 9, 141, 380), mk('carrera', 16, 141, 380), mk('carrera', 30, 134, 380), mk('carrera', 40, 134, 380), mk('carrera', 50, 134, 380)];
ok(L.lgTendenciaEF(ses, hoy, u).carrera.nivel === 'baja', 'más pulso a igual ritmo: baja');
ok(L.lgTendenciaEF([mk('bici', 2, 140, null, 200), mk('bici', 9, 140, null, 200), mk('bici', 16, 140, null, 200), mk('bici', 30, 140, null, 190), mk('bici', 40, 140, null, 190), mk('bici', 50, 140, null, 190)], hoy, u).bici.nivel === 'sube', 'bici: más vatios con el mismo pulso: sube');

// ---- desacople ----
function curva(seg, hrFn, velFn) { const m = { t: [], hr: [], vel: [], pot: [], dist: [] }; let d = 0; for (let i = 0; i <= seg; i++) { m.t.push(i); m.hr.push(hrFn(i)); const v = velFn(i); m.vel.push(v); m.pot.push(v * 80); d += v; m.dist.push(d); } return m; }
let m = curva(3600, () => 140, () => 3);
aprox(L.lgDesacople(m, 'carrera'), 0, 0.05, 'velocidad y pulso constantes: 0 %');
m = curva(3600, (i) => (i < 2070 ? 140 : 147), () => 3);
aprox(L.lgDesacople(m, 'carrera'), 4.8, 0.3, 'pulso +5 % en la segunda mitad: ≈ 4,8 %');
m = curva(3600, () => 140, (i) => (i < 2070 ? 3 : 2.85));
aprox(L.lgDesacople(m, 'carrera'), 5, 0.1, 'ritmo −5 % a igual pulso: 5 %');
m = curva(3600, (i) => 140 + (i < 2070 ? 0 : 7), () => 3); m.pot = m.vel.map(() => 200);
aprox(L.lgDesacople(m, 'bici'), 4.8, 0.3, 'bici usa potencia');
ok(L.lgDesacople(curva(1500, () => 140, () => 3), 'carrera') === null, 'menos de 30 min: no se calcula');
ok(L.lgDesacople(curva(3600, () => null, () => 3), 'carrera') === null, 'sin pulso');
ok(L.lgDesacople(curva(3600, () => 140, (i) => (i % 2 ? 0 : 3)), 'carrera') !== null, 'con paradas intercaladas: usa solo los instantes en movimiento');
m = curva(3600, () => 140, (i) => (i > 700 ? 0 : 3));
ok(L.lgDesacople(m, 'carrera') === null, 'una mitad casi sin movimiento: no se calcula');

// ---- mejores tramos ----
m = curva(3000, () => 140, () => 3);        // 3 m/s → 1 km en 333,3 s
aprox(L.lgMejorTramoDist(m, 1000), 334, 1, 'km a 3 m/s');
m = curva(3000, () => 140, (i) => (i >= 1000 && i < 1400 ? 4 : 3));   // 400 s a 4 m/s
aprox(L.lgMejorTramoDist(m, 1000), 250, 1, 'el km rápido sale del tramo a 4 m/s');
ok(L.lgMejorTramoDist(curva(200, () => 140, () => 3), 1000) === null, 'no alcanza la distancia');
ok(L.lgMejorTramoDist({ t: [0, 1], hr: [1, 1] }, 1000) === null, 'sin distancia');
const p = { t: [], pot: [] }; for (let i = 0; i <= 3600; i++) { p.t.push(i); p.pot.push(i >= 1200 && i < 2400 ? 250 : 150); }
aprox(L.lgMejorPotencia(p, 1200), 250, 1, 'potencia 20 min');
aprox(L.lgMejorPotencia(p, 300), 250, 1, 'potencia 5 min');
ok(L.lgMejorPotencia({ t: [0, 100], pot: [100, 100] }, 1200) === null, 'curva más corta que la ventana');
let mm = L.lgMarcas(curva(1200, () => 140, () => 3), 'carrera');
ok(mm.km1 > 0 && !('km5' in mm) && !('p5' in mm), 'marcas de carrera: solo lo medible (' + JSON.stringify(mm) + ')');
mm = L.lgMarcas(p, 'bici'); ok(mm.p5 === 250 && mm.p20 === 250, 'marcas de bici');

// ---- récords ----
const R = L.lgRecords([
  { deporte: 'carrera', fecha: '2026-11-01', distanciaM: 5000, elevM: 20, marcas: { km1: 340 } },
  { deporte: 'carrera', fecha: '2026-12-15', distanciaM: 7000, elevM: 10, marcas: { km1: 320 } },
  { deporte: 'carrera', fecha: '2026-12-17', distanciaM: 4000, elevM: 5 },
  { deporte: 'bici', fecha: '2026-12-10', distanciaM: 30000 },
], hoy);
const g = (dep, c) => R.find((x) => x.deporte === dep && x.clave === c);
ok(g('carrera', 'larga').valor === 7000 && g('carrera', 'larga').fecha === '2026-12-15' && g('carrera', 'larga').reciente, 'récord de salida más larga, batido hace 4 días');
ok(g('carrera', 'km1').valor === 320 && g('carrera', 'km1').reciente, 'el mejor km es el menor tiempo');
ok(g('carrera', 'desnivel').valor === 20 && !g('carrera', 'desnivel').reciente, 'desnivel: el récord es el viejo');
ok(g('bici', 'larga').valor === 30000 && !g('bici', 'larga').reciente, 'la primera marca no cuenta como récord batido');
ok(!g('carrera', 'km5') && !g('bici', 'p20'), 'sin datos no hay récord');
ok(L.lgRecords([{ deporte: 'carrera', fecha: '2026-01-01', distanciaM: 9000 }, { deporte: 'carrera', fecha: '2026-05-01', distanciaM: 10000 }], hoy)[0].reciente === false, 'un récord viejo no es reciente');

// ---- niveles ----
ok(L.lgNivelRacha(0).nivel === 0 && L.lgNivelRacha(0).siguiente === 2, 'racha 0');
ok(L.lgNivelRacha(4).nivel === 2 && L.lgNivelRacha(4).siguiente === 8, 'racha 4');
ok(L.lgNivelRacha(60).nivel === 6 && L.lgNivelRacha(60).siguiente === null, 'racha 60');
console.log('logros: ' + n + ' pruebas OK');
