// Prueba de "CMJ contra tu promedio" (Node). Correr con: node tests/saltos.js
const fs = require('fs'), assert = require('assert');
const s = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const a = s.indexOf('// ===== INICIO SALTOS PURO ====='), b = s.indexOf('// ===== FIN SALTOS PURO =====');
assert(a >= 0 && b > a);
const S = new Function(s.slice(a, b) + '; return {saltosNormalizar, saltosMejorPorDia, saltosAnalizar};')();
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const cm = (fecha, alturaCm, tipo) => ({ fecha, alturaCm, tipo: tipo || 'cmj', fpsCaptura: 240 });
ok(S.saltosAnalizar([], '2026-12-08') === null, 'sin saltos');
ok(S.saltosAnalizar('basura', '2026-12-08') === null && S.saltosAnalizar(null, '2026-12-08') === null, 'formato raro');
ok(S.saltosNormalizar([cm('2026-12-01', 20, 'sj'), cm('2026-12-01', 20, 'dj'), cm('2026-12-01', -3), cm('2026-12-01', 'x'), { fecha: 'ayer', alturaCm: 20, tipo: 'cmj' }, null]).length === 0, 'descarta SJ, DJ y datos inválidos');
ok(S.saltosNormalizar([cm('2026-12-01', 20, 'CMJ')]).length === 1, 'tipo en mayúsculas');
// mejor del día
ok(S.saltosMejorPorDia([cm('2026-12-05', 19), cm('2026-12-05', 20.4), cm('2026-12-05', 19.6)]).length === 1 && S.saltosMejorPorDia([cm('2026-12-05', 19), cm('2026-12-05', 20.4)])[0].alturaCm === 20.4, 'mejor CMJ del día');
// pocos días de base
let r = S.saltosAnalizar([cm('2026-12-01', 20), cm('2026-12-08', 20)], '2026-12-08');
ok(r.prom === null && r.nivel === 'gris' && r.n === 1 && r.hace === 0, 'sin base suficiente: sin porcentaje');
// base de 4 días
const base = [cm('2026-11-20', 20), cm('2026-11-24', 20.4), cm('2026-11-28', 19.6), cm('2026-12-02', 20)];
r = S.saltosAnalizar(base.concat([cm('2026-12-08', 20)]), '2026-12-08');
ok(Math.abs(r.prom - 20) < 1e-9 && Math.abs(r.pct) < 1e-9 && r.nivel === 'verde' && r.n === 4, 'igual al promedio → verde');
r = S.saltosAnalizar(base.concat([cm('2026-12-08', 18.6)]), '2026-12-08');
ok(r.nivel === 'amarillo' && r.pct < -5 && r.pct > -10, 'baja de 7 % → amarillo: ' + r.pct);
r = S.saltosAnalizar(base.concat([cm('2026-12-08', 17.5)]), '2026-12-08');
ok(r.nivel === 'rojo', 'baja de 12 % → rojo');
r = S.saltosAnalizar(base.concat([cm('2026-12-08', 22)]), '2026-12-08');
ok(r.nivel === 'verde' && r.pct > 0, 'subir no alarma');
// solo cuentan los 28 días anteriores al último salto
r = S.saltosAnalizar([cm('2026-09-01', 30), cm('2026-10-01', 30)].concat(base, [cm('2026-12-08', 20)]), '2026-12-08');
ok(Math.abs(r.prom - 20) < 1e-9 && r.n === 4, 'ignora saltos de más de 28 días');
// el último salto es viejo
r = S.saltosAnalizar(base, '2026-12-08');
ok(r.fecha === '2026-12-02' && r.hace === 6, 'último salto de hace 6 días');
// fechas futuras no cuentan
r = S.saltosAnalizar(base.concat([cm('2026-12-20', 10)]), '2026-12-08');
ok(r.fecha === '2026-12-02', 'ignora fechas futuras');
console.log('saltos: ' + n + ' pruebas OK');
