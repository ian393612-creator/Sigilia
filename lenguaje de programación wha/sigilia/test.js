const S = require('./web/core.js'); require('./web/examples.js');
let fail = 0;
const check = (name, cond, extra) => { if (!cond) { fail++; console.log('FALLO', name, extra === undefined ? '' : extra); } };
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const [name, f] of Object.entries(EXAMPLES)) {
  const t0 = Date.now(), m = S.analyze(f()), ms = Date.now() - t0;
  const out = []; let lo = 1, hi = 20, last, draws = 0;
  const p = S.prepare(m);
  const r = S.run(m, { print: s => { out.push(s); if (s === 'más') lo = last + 1; if (s === 'menos') hi = last - 1; }, input: () => String(last = (lo + hi) >> 1),
    draw: () => draws++, key: () => rand() < .1 }, { frames: 600, random: rand });
  console.log(name, '| sellos', m.seals.length, '| análisis', ms, 'ms | dibujos', draws, '|', JSON.stringify(out.slice(0, 6)), r.errors.map(e => e.msg));
  check(name, r.ok && !p.errors.length);
  check(name + ' sin fantasmas', m.seals.every(s => s.sigil && s.closed && !s.errors.length), m.seals.filter(s => !s.sigil || s.errors.length).map(s => s.text));
}
// reconocimiento con temblor
const ids = [...Object.keys(S.SIGILS), ...Object.keys(S.SIGNS)];
const rnd = () => rand() - .5; const miss = {}; let total = 0, good = 0;
for (const id of ids) for (let k = 0; k < 60; k++) {
  const sign = !!S.SIGNS[id], inv = sign && k % 2 === 1, a = sign ? (k % 8) * Math.PI / 4 : 0;
  const size = sign ? 13 + (k % 5) * 3 : 20 + (k % 5) * 5, wob = size * .16, sx = 1 + rnd() * .25, tilt = rnd() * .25;
  const st = S.glyphStrokes(id, 0, 0, size, 0, inv).map(s => S.resample([s], 24).map(p => [p[0] * sx + rnd() * wob, p[1] + rnd() * wob]))
    .map(s => s.map(([x, y]) => [x * Math.cos(a + tilt) - y * Math.sin(a + tilt), x * Math.sin(a + tilt) + y * Math.cos(a + tilt)]));
  const res = S.recognize(st, -a), got = sign ? res.sign : res.sigil;
  total++; if (got.id === id && got.score < 3.2 && (!sign || got.inv === inv)) good++; else (miss[id] ||= []).push(got.id);
}
console.log('reconocimiento', good + '/' + total, Object.fromEntries(Object.entries(miss).map(([k, v]) => [k, v.length + ' ' + v[0]])));
check('precisión', good / total > .95);
for (const id of ids) check('fallos ' + id, (miss[id] || []).length <= 6);
// reglas del lenguaje
const n = SEAL;
const go = (nodes, opts) => { const out = [], r = S.run(S.analyze(S.layout(nodes)), { print: s => out.push(s), input: () => '1' }, opts); return { out: out.join('|'), err: r.errors.map(e => e.msg).join() }; };
const eq = (name, got, want) => check(name, got.out === want && !got.err, got);
eq('si/sino', go([n('agua', 'x = 2'), n('ojo', 'x == 1', [n('luz', '"a"')]), n('luna', 'x == 2', [n('luz', '"b"')]), n('luna', '', [n('luz', '"c"')]), n('luz', '"d"')]), 'b|d');
eq('romper', go([n('repeticion', 'i : 9', [n('ojo', 'i == 3', [n('rayo')]), n('luz', 'i')])]), '1|2');
eq('recursión', go([n('tierra', 'fact(k)', [n('ojo', 'k <= 1', [n('retorno', '1')]), n('retorno', 'k * fact(k - 1)')]), n('luz', 'fact(6)')]), '720');
eq('listas', go([n('agua', 'a = [1]; b = a; a[1] = 9'), n('fuego', 'a, 4', null, [['recoleccion', false]]), n('luz', 'a'), n('luz', 'b')]), '[9, 4]|[1]');
eq('terminar', go([n('luz', '1'), n('ocaso'), n('luz', '2')]), '1');
check('infinito', /prohibida/.test(go([n('repeticion', 'verdad', [])]).err));
check('luna suelta', /Luna/.test(go([n('luna', '', [])]).err));
check('expr', S.evaluate('2+3*4 == 14 y no falso', new Map()) === true);
const pg = { strokes: [], texts: [] }; S.makeSeal(pg, { s: 'luz', t: '1', x: 200, y: 200, open: true });
let o = []; S.run(S.analyze(pg), { print: s => o.push(s) }); check('dormido', !o.length);
const g = pg.strokes[0]; pg.strokes.push([g[g.length - 1], g[0]]); S.run(S.analyze(pg), { print: s => o.push(s) }); check('cerrar activa', o[0] === '1');
if (require('fs').existsSync('web/tutorial.js')) require('./test-tutorial.js')(S, check);
process.exit(fail ? 1 : 0);
