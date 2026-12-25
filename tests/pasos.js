// Prueba de pasos mínimos (Node). Correr con: node tests/pasos.js
const fs = require('fs'), assert = require('assert');
const s = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const a = s.indexOf('// ===== INICIO PASOS PURO ====='), b = s.indexOf('// ===== FIN PASOS PURO =====');
assert(a >= 0 && b > a);
const P = new Function(s.slice(a, b) + '; return {pasosMinimos, pasosDeficitObjetivo};')();
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const hoy = '2026-12-25';
const dia = (k) => { const d = new Date('2026-12-25T00:00:00'); d.setDate(d.getDate() - k); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
ok(P.pasosDeficitObjetivo({ ritmoSemanal: 0.5 }) === 550, 'déficit de 0,5 kg/sem = 550 kcal');
ok(P.pasosDeficitObjetivo(null) === null && P.pasosDeficitObjetivo({ ritmoSemanal: 0 }) === null, 'sin objetivo');
ok(P.pasosMinimos({}, {}, null, 90, hoy).estado === 'sinObjetivo', 'sin objetivo');
ok(P.pasosMinimos({}, {}, 500, 0, hoy).estado === 'sinPeso', 'sin peso');
const res = {}, pas = {};
for (let k = 1; k <= 7; k++) { res[dia(k)] = { consumido: 2200, gastoTotal: 2400, balance: 200 }; pas[dia(k)] = 6000; }
// peso 100 kg -> 0,04 kcal/paso neta. Faltan 550-200=350 kcal -> 8750 pasos más -> 14750
let r = P.pasosMinimos(res, pas, 550, 100, hoy);
ok(r.estado === 'ok' && r.nDias === 7 && r.balanceProm === 200 && r.pasosProm === 6000, 'promedios');
ok(r.falta === 350 && r.extra === 8750 && r.minimo === 14800 && !r.cumple, 'cuenta: ' + JSON.stringify(r));
// ya cumple: balance 700 con objetivo 550 -> sobran 150 kcal = 3750 pasos -> 6000-3750 = 2250 -> 2300
for (let k = 1; k <= 7; k++) res[dia(k)].balance = 700;
r = P.pasosMinimos(res, pas, 550, 100, hoy);
ok(r.cumple && r.minimo === 2300 && r.extra < 0, 'cumple: ' + JSON.stringify(r));
// hoy no cuenta
res[hoy] = { consumido: 500, gastoTotal: 2000, balance: 1500 };
ok(P.pasosMinimos(res, pas, 550, 100, hoy).nDias === 7, 'hoy no entra');
// días sin comida cargada no cuentan
const res2 = {}; for (let k = 1; k <= 7; k++) res2[dia(k)] = { consumido: k <= 3 ? 2000 : 0, gastoTotal: 2400, balance: k <= 3 ? 400 : 2400 };
r = P.pasosMinimos(res2, pas, 550, 100, hoy);
ok(r.estado === 'pocos' && r.nDias === 3, 'pocos días');
// sin pasos cargados: se avisa cuántos días tienen pasos
r = P.pasosMinimos(res, {}, 550, 100, hoy);
ok(r.estado === 'ok' && r.diasConPasos === 0 && r.pasosProm === 0, 'sin pasos');
// formato raro del resumen no rompe
ok(P.pasosMinimos([], null, 550, 100, hoy).estado === 'pocos', 'array vacío');
// tope irreal
const res3 = {}; for (let k = 1; k <= 7; k++) res3[dia(k)] = { consumido: 3500, gastoTotal: 2400, balance: -1100 };
r = P.pasosMinimos(res3, pas, 550, 80, hoy);
ok(r.alto && r.minimo > 20000, 'alto: ' + JSON.stringify(r));
console.log('pasos: ' + n + ' pruebas OK');
