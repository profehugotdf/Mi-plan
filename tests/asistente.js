// Prueba del asistente de entrenamiento (bloque ASIS de index.html): node tests/asistente.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const i = html.indexOf('/*ASIS-INI*/'), j = html.indexOf('/*ASIS-FIN*/');
assert(i > 0 && j > i, 'no encuentro el bloque ASIS');
const A = new Function(html.slice(i, j) + '; return { asisPlan, asisSesionesSemana, asisSesionesDia, asisValidar, asisZonaTxt, asisSumar, asisConfigCiclo, zpTablaReloj, asisBaseReal, asisMinCarrera };')();
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

const inicio = '2026-11-23';
const tri = { objetivo: 'olimpico', nivel: 'medio', horas: 8, dias: [1, 2, 3, 4, 6, 0], diaLargo: 6, deportes: ['natacion', 'bici', 'carrera', 'fuerza'], inicio, eventoFecha: A.asisSumar(inicio, 104) };
const ctxSin = { u: {}, edad: 45 };
const P = A.asisPlan(tri, ctxSin);
ok(A.asisValidar(tri).length === 0, 'perfil válido');
ok(P.fases.reduce((a, f) => a + f.semanas, 0) === P.n, 'las fases suman todas las semanas');
ok(P.modelo === 'tradicional', 'carrera corta → lineal');
const ult = P.semanas[P.n - 1];
ok(ult.tipo === 'evento' && ult.hasta === tri.eventoFecha, 'la última semana termina el día de la carrera');
const sesUlt = A.asisSesionesSemana(P, ult, ctxSin);
ok(sesUlt.some((s) => s.tipo === 'evento' && s.fecha === tri.eventoFecha), 'la carrera está el día de la carrera');
ok(sesUlt.every((s) => s.fecha <= tri.eventoFecha), 'nada después de la carrera');
ok(sesUlt.filter((s) => s.fecha === A.asisSumar(tri.eventoFecha, -1)).every((s) => s.tipo === 'activacion'), 'el día antes, solo activación');
// descarga más liviana que la carga anterior
P.semanas.forEach((w, k) => { if (w.tipo === 'descarga') ok(w.horas < P.semanas[k - 1].horas, 'descarga S' + w.n + ' más liviana'); });
// test de umbral en la semana 1 si falta, y no si está
const s1 = A.asisSesionesSemana(P, P.semanas[0], ctxSin);
ok(s1.filter((s) => s.tipo === 'test').length === 2, 'semana 1 con test de carrera y de bici sin umbrales');
const P2 = A.asisPlan(tri, { u: { pulsoUmbralCarrera: 160, pulsoUmbralBici: 150 }, edad: 45 });
ok(!A.asisSesionesSemana(P2, P2.semanas[0], { u: { pulsoUmbralCarrera: 160, pulsoUmbralBici: 150 }, edad: 45 }).some((s) => s.tipo === 'test'), 'con umbrales no hay test');
// ninguna sesión de calidad pasa su tope y siempre hay una larga mayor que las demás del deporte
P.semanas.forEach((w) => {
  const ss = A.asisSesionesSemana(P, w, ctxSin);
  ss.filter((s) => /umbral|vo2|ritmo|tempo/.test(s.tipo)).forEach((s) => ok(s.min <= ({ natacion: 60, bici: 90, carrera: 60, kayak: 75 })[s.dep], 'tope de calidad S' + w.n));
  ['bici', 'carrera'].forEach((d) => { const l = ss.find((s) => s.dep === d && s.larga); if (l) ok(ss.filter((s) => s.dep === d && !s.larga && !s.extra).every((s) => s.min <= l.min), 'la larga es la más larga (' + d + ' S' + w.n + ')'); });
});
// larga distancia y no principiante → inversa; principiante → lineal y 2:1
ok(A.asisPlan(Object.assign({}, tri, { objetivo: 'medio', eventoFecha: A.asisSumar(inicio, 140) }), ctxSin).modelo === 'inversa', '70.3 → inversa');
const Pi = A.asisPlan(Object.assign({}, tri, { objetivo: 'medio', nivel: 'inicio', eventoFecha: A.asisSumar(inicio, 140) }), ctxSin);
ok(Pi.modelo === 'tradicional' && Pi.ciclo === 2, 'principiante → lineal 2:1');
ok(A.asisPlan(tri, { u: {}, edad: 58 }).ciclo === 2, '50 años o más → 2:1');
// zonas: pulso del umbral, ritmo y RPE; sin umbral, estimado con ≈
const z = A.asisZonaTxt('carrera', 4, { u: { pulsoUmbralCarrera: 160, ritmoUmbralCarreraSegKm: 300 } });
ok(/152–159 lpm/.test(z) && /5:00–5:18\/km/.test(z) && /RPE 7–8/.test(z), 'zona 4 de carrera: ' + z);
ok(/≈/.test(A.asisZonaTxt('bici', 2, { u: {}, edad: 40 })), 'sin umbral, pulso estimado');
// Friel de carrera (Correr y Kayak): con umbral 150, Z2 128–134, Z3 135–142, Z4 143–149, Z5 desde 150
['128–134', '135–142', '143–149'].forEach((r, i) => ok(new RegExp(r + ' lpm').test(A.asisZonaTxt('carrera', i + 2, { u: { pulsoUmbralCarrera: 150 } })), 'Z' + (i + 2) + ' como en Correr: ' + r));
ok(/150–158 lpm/.test(A.asisZonaTxt('carrera', 5, { u: { pulsoUmbralCarrera: 150 } })), 'Z5 desde 150 (el umbral) como en Correr');
ok(/143–149 lpm/.test(A.asisZonaTxt('kayak', 4, { u: { pulsoUmbralKayak: 150 } })), 'kayak con la tabla de carrera');
// bici: Friel de ciclismo, como Bici Indoor (HRZ): con umbral 150, Z2 122–134, Z3 135–140, Z4 141–149
['122–134', '135–140', '141–149'].forEach((r, i) => ok(new RegExp(r + ' lpm').test(A.asisZonaTxt('bici', i + 2, { u: { pulsoUmbralBici: 150 } })), 'bici Z' + (i + 2) + ' como en Bici: ' + r));
// tabla para el reloj: la misma regla, con subzonas de la Z5
const T = A.zpTablaReloj({ pulsoUmbralCarrera: 150, pulsoUmbralBici: 137, pulsoUmbralKayak: 112 });
ok(T.length === 3 && T.map((x) => x.deporte).join() === 'Correr,Bici,Kayak', 'una tabla por deporte con umbral');
const rr = (x) => x.filas.map((f) => f.lo + '-' + f.hi).join(' ');
ok(rr(T[0]) === '0-127 128-134 135-142 143-149 150-null', 'Correr 150: ' + rr(T[0]));
ok(T[0].sub.map((f) => f.lo + '-' + f.hi).join(' ') === '150-154 155-158 159-null', 'Z5a/5b/5c de Correr: ' + T[0].sub.map((f) => f.lo + '-' + f.hi));
ok(rr(T[1]) === '0-110 111-123 124-128 129-136 137-null', 'Bici 137 (ciclismo): ' + rr(T[1]));
ok(rr(T[2]) === '0-95 96-100 101-106 107-111 112-null', 'Kayak 112 (carrera): ' + rr(T[2]));
ok(A.zpTablaReloj({}).length === 0, 'sin umbrales no hay tablas');
ok(!/lpm/.test(A.asisZonaTxt('natacion', 2, { u: {}, edad: 40 })), 'natación solo con RPE');
// sesiones con bloques
const dia = A.asisSesionesDia(P, s1[0].fecha, ctxSin);
ok(dia.length && dia.every((s) => s.bloques.length >= 2 && s.porque), 'sesiones con bloques y por qué');
// validar
ok(A.asisValidar(Object.assign({}, tri, { eventoFecha: A.asisSumar(inicio, 5) })).length > 0, 'carrera demasiado cerca');
ok(A.asisValidar(Object.assign({}, tri, { dias: [1] })).length > 0, 'un solo día no alcanza');
// sin carrera: 12 semanas, sin afinación
const Pb = A.asisPlan({ objetivo: 'base', nivel: 'medio', horas: 5, dias: [1, 3, 5, 6], diaLargo: 6, deportes: ['bici', 'carrera'], inicio }, ctxSin);
ok(Pb.n === 12 && !Pb.semanas.some((w) => w.tipo === 'afinacion' || w.tipo === 'evento'), 'base: 12 semanas sin afinación');
// el ciclo con el formato de siempre
const base = { disciplinas: { natacion: {}, bici: {}, carrera: {}, fuerza: {}, kayak: {} } };
const cfg = A.asisConfigCiclo(P, base);
ok(cfg.totalDias === 105 && cfg.fechaInicio === inicio && cfg.asistente.perfil.objetivo === 'olimpico', 'config del ciclo');
ok(Math.abs(Object.values(cfg.disciplinas).reduce((a, d) => a + d.pctInicio, 0) - 100) <= 2, 'los % suman ~100');

// ---- carga real de partida y topes de subida (7-dic) ----
// base real: promedio semanal de las últimas 4 semanas hasta ayer
const hoyT = '2026-11-30', ses = [];
for (let k = 0; k < 4; k++) { ses.push({ deporte: 'carrera', fecha: A.asisSumar(hoyT, -2 - 7 * k), duracionSeg: 3600 }); ses.push({ deporte: 'bici', fecha: A.asisSumar(hoyT, -4 - 7 * k), duracionSeg: 7200 }); }
ses.push({ deporte: 'carrera', fecha: hoyT, duracionSeg: 3600 }, { deporte: 'carrera', fecha: A.asisSumar(hoyT, -40), duracionSeg: 3600 }, { deporte: 'Natación', fecha: A.asisSumar(hoyT, -3), duracionSeg: 1800 });
const B = A.asisBaseReal(ses, hoyT);
ok(B.min.carrera === 60 && B.min.bici === 120 && B.min.natacion === 8 && B.semanas === 4, 'base: ' + JSON.stringify(B));   // hoy y lo anterior a 28 días no cuentan; "Natación" con tilde se reconoce
ok(Math.abs(B.horas - 3.1) < 0.06, 'horas semanales de la base: ' + B.horas);
ok(A.asisBaseReal([], hoyT).semanas === 0, 'sin sesiones, sin base');
// plan con topes: parte de lo que venía haciendo y nunca sube más del tope entre semanas de carga
const nuevoP = Object.assign({}, tri, { topes: 1, base: { v: 1, horas: 5, semanas: 4, min: { carrera: 90, bici: 120, natacion: 60, kayak: 0, fuerza: 30 } } });
const PN = A.asisPlan(nuevoP, ctxSin), PV = A.asisPlan(tri, ctxSin);
ok(Math.abs(PN.semanas[0].horas - 5.25) < 0.01, 'primera semana = base + 5 %: ' + PN.semanas[0].horas);
ok(PV.semanas[0].horas === Math.round(8 * 0.7 * 4) / 4, 'sin topes (planes viejos) todo igual que antes: ' + PV.semanas[0].horas);
const cargas = PN.semanas.filter((w) => w.tipo === 'carga');
cargas.forEach((w, i) => { if (i) ok(w.factor <= cargas[i - 1].factor * 1.15 + 1e-9, 'sube ≤ 15 % entre semanas de carga: sem ' + w.n); });
ok(PN.porque.some((x) => /últimas 4 semanas/.test(x)) && PN.porque.some((x) => /tendones/.test(x)), 'explica la partida y los tendones');
// quien venía entrenando muy poco (1 h/semana) no arranca en 4 h: la primera semana es de 2 h (el mínimo) y sube con el tope
const PB = A.asisPlan(Object.assign({}, nuevoP, { base: { v: 1, horas: 1, semanas: 4, min: { carrera: 60, bici: 0, natacion: 0, kayak: 0, fuerza: 0 } } }), ctxSin);
ok(PB.semanas[0].horas === 2, 'base de 1 h → primera semana de 2 h: ' + PB.semanas[0].horas);
ok(PB.semanas[PB.semanas.length - 1].horas < 8 || PB.semanas.some((w) => w.tipo === 'carga' && w.horas <= 8), 'la rampa llega a lo que puede');
// 50 años o más: tope de 10 %
const PM = A.asisPlan(nuevoP, { u: {}, edad: 58 }), cm = PM.semanas.filter((w) => w.tipo === 'carga');
cm.forEach((w, i) => { if (i) ok(w.factor <= cm[i - 1].factor * 1.10 + 1e-9, '≤ 10 % con 50+: sem ' + w.n); });
// carrera: nunca más de +10 % sobre la semana de carga anterior (y la primera, sobre lo que corría)
// (con umbrales cargados: sin umbral, la semana 1 reemplaza una sesión por un test de 55 min, que es otra regla)
const ctxU = { u: { pulsoUmbralCarrera: 150, pulsoUmbralBici: 137 }, edad: 45 }, PU = A.asisPlan(nuevoP, ctxU);
let prevC = nuevoP.base.min.carrera;
PU.semanas.filter((w) => w.tipo === 'carga').forEach((w) => {
  const m = A.asisMinCarrera(A.asisSesionesSemana(PU, w, ctxU));
  ok(m <= Math.max(prevC * 1.10, 25 * 3) + 5, 'carrera sem ' + w.n + ': ' + m + ' min vs ' + prevC + ' antes');
  prevC = m;
});
// quien no corre y empieza: la carrera arranca baja (referencia de 45 min) aunque pida muchas horas
const Pn = Object.assign({}, tri, { nivel: 'inicio', horas: 10, deportes: ['carrera'], topes: 1, base: { v: 1, horas: 0, semanas: 0, min: { carrera: 0, bici: 0, natacion: 0, kayak: 0, fuerza: 0 } } });
const PP = A.asisPlan(Pn, ctxSin);
ok(A.asisMinCarrera(A.asisSesionesSemana(PP, PP.semanas[0], ctxSin)) <= 75, 'principiante sin base: poca carrera la primera semana');
ok(PP.porque.some((x) => /prudente/.test(x)), 'avisa que empieza prudente');
console.log('asistente: ' + n + ' pruebas OK');
