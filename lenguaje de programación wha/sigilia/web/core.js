/* Núcleo del lenguaje Sigilia: runas, reconocimiento, compilación e intérprete. */
(function (root) {
'use strict';
const TAU = Math.PI * 2;

/* ---------- Runas (diseños propios). Caja [-1,1], y hacia abajo ---------- */
function curve(fn, n) { const p = []; for (let i = 0; i <= n; i++) p.push(fn(i / n)); return p; }

const SIGILS = {
  luz:        { nombre: 'Luz', verbo: 'mostrar', color: '#e8a917', strokes: [[[0,-1],[0,1]], [[-.87,-.5],[.87,.5]], [[-.87,.5],[.87,-.5]]] },
  agua:       { nombre: 'Agua', verbo: 'guardar', color: '#2f7fc1', strokes: [
      [[-1,-.15],[-.5,-.6],[0,-.15],[.5,-.6],[1,-.15]], [[-1,.55],[-.5,.1],[0,.55],[.5,.1],[1,.55]]] },
  fuego:      { nombre: 'Fuego', verbo: 'transformar', color: '#d2462a', strokes: [[[0,-1],[.95,.75],[-.95,.75],[0,-1]], [[0,-.35],[0,.75]]] },
  viento:     { nombre: 'Viento', verbo: 'preguntar', color: '#3f9d78', strokes: [curve(t => { const a = t * TAU * 1.9, r = .08 + .92 * t; return [r*Math.cos(a), r*Math.sin(a)]; }, 60)] },
  tierra:     { nombre: 'Tierra', verbo: 'definir hechizo', color: '#8a5a2b', strokes: [[[-.85,-.85],[.85,-.85],[.85,.85],[-.85,.85],[-.85,-.85]], [[-.85,.85],[.85,-.85]]] },
  ojo:        { nombre: 'Ojo', verbo: 'si', color: '#7b4fb0', strokes: [
      curve(t => [-1+2*t, -.62*Math.sin(Math.PI*t)], 24), curve(t => [-1+2*t, .62*Math.sin(Math.PI*t)], 24), [[0,-.3],[0,.3]]] },
  repeticion: { nombre: 'Repetición', verbo: 'repetir', color: '#b0437a', strokes: [curve(t => { const a = t*TAU; return [Math.sin(a), .55*Math.sin(2*a)]; }, 60)] },
  enlace:     { nombre: 'Enlace', verbo: 'invocar', color: '#3b56a8', strokes: [[[-.9,-.8],[-.1,0],[-.9,.8]], [[.05,-.8],[.85,0],[.05,.8]]] },
  latido:     { nombre: 'Latido', verbo: 'cada fotograma', color: '#c0392b', strokes: [[[-1,0],[-.55,0],[-.25,-.9],[.15,.9],[.45,0],[1,0]]] },
  cristal:    { nombre: 'Cristal', verbo: 'dibujar', color: '#1f9bb5', strokes: [[[0,-1],[.7,0],[0,1],[-.7,0],[0,-1]], [[-.7,0],[.7,0]]] },
  campana:    { nombre: 'Campana', verbo: 'sonar', color: '#c9791c', strokes: [[[-.75,-.25],[-.75,.8]], [[0,-1],[0,.8]], [[.75,-.6],[.75,.8]]] },
  luna:       { nombre: 'Luna', verbo: 'si no', color: '#5d6699', strokes: [curve(t => { const a = .3*Math.PI + t*1.4*Math.PI; return [Math.cos(a)*.95, Math.sin(a)*.95]; }, 30), curve(t => { const u = 1-t; return [u*u*.56 + 2*u*t*(-.55) + t*t*.56, u*u*(-.77) + t*t*.77]; }, 20)] },
  retorno:    { nombre: 'Retorno', verbo: 'devolver', color: '#2e8b57', strokes: [[[.75,.9],[.75,-.5],[.35,-.9],[-.25,-.9],[-.65,-.5],[-.65,.7]], [[-1,.25],[-.65,.75],[-.3,.25]]] },
  rayo:       { nombre: 'Rayo', verbo: 'romper bucle', color: '#d4b000', strokes: [[[.35,-1],[-.45,.15],[.35,-.1],[-.35,1]]] },
  ocaso:      { nombre: 'Ocaso', verbo: 'terminar', color: '#555064', strokes: [[[-.7,-.9],[.7,-.9],[-.7,.9],[.7,.9],[-.7,-.9]]] }
};
/* En los signos, "arriba" significa "hacia fuera del sello". */
const SIGNS = {
  columna:      { nombre: 'Columna', uso: '+  (invertido −)', strokes: [[[0,1],[0,-1]], [[-.6,-.35],[0,-1],[.6,-.35]]] },
  dispersion:   { nombre: 'Dispersión', uso: '×  (invertido ÷)', strokes: [[[0,1],[0,-1]], [[-.8,-.9],[-.8,-.2],[0,.15],[.8,-.2],[.8,-.9]]] },
  convergencia: { nombre: 'Convergencia', uso: 'resto  (invertido potencia)', strokes: [[[-.85,-.8],[.85,-.8]], [[0,-.8],[0,1]]] },
  region:       { nombre: 'Región', uso: 'invertido = negar', strokes: [[[-1,.55],[0,-.6],[1,.55]]] },
  recoleccion:  { nombre: 'Recolección', uso: 'reunir: añadir a lista / no saltar línea', strokes: [curve(t => { const a = Math.PI*t; return [-.85*Math.cos(a), -.7+1.45*Math.sin(a)]; }, 30)] }
};

/* ---------- Reconocedor por nube de puntos ($P) ---------- */
const N = 40;
const dist = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
function pathLen(s) { let l = 0; for (let i = 1; i < s.length; i++) l += dist(s[i-1], s[i]); return l; }
function resample(strokes, n) {
  const total = strokes.reduce((t, s) => t + pathLen(s), 0) || 1, step = total / (n - 1), out = [];
  let acc = 0;
  for (const s of strokes) {
    if (!s.length) continue;
    if (!out.length) out.push(s[0]);
    let prev = s[0];
    for (let i = 1; i < s.length; i++) {
      let d = dist(prev, s[i]);
      while (acc + d >= step && d > 0) {
        const t = (step - acc) / d;
        prev = [prev[0] + t*(s[i][0]-prev[0]), prev[1] + t*(s[i][1]-prev[1])];
        out.push(prev); d = dist(prev, s[i]); acc = 0;
      }
      acc += d; prev = s[i];
    }
  }
  while (out.length < n) out.push(out[out.length-1] || [0,0]);
  return out.slice(0, n);
}
function normalize(strokes) {
  const p = resample(strokes, N);
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  const size = Math.max(Math.max(...xs)-Math.min(...xs), Math.max(...ys)-Math.min(...ys)) || 1;
  const cx = xs.reduce((a,b)=>a+b,0)/N, cy = ys.reduce((a,b)=>a+b,0)/N;
  return p.map(q => [(q[0]-cx)/size, (q[1]-cy)/size]);
}
function cloud(a, b, start) {
  const used = new Array(N).fill(false); let sum = 0, i = start;
  do {
    let best = Infinity, j = -1;
    for (let k = 0; k < N; k++) if (!used[k]) { const d = dist(a[i], b[k]); if (d < best) { best = d; j = k; } }
    used[j] = true; sum += (1 - ((i - start + N) % N) / N) * best; i = (i + 1) % N;
  } while (i !== start);
  return sum;
}
function match(a, b) { let m = Infinity; for (let i = 0; i < N; i += 5) m = Math.min(m, cloud(a,b,i), cloud(b,a,i)); return m; }
const rot = (p, a, c) => { const s = Math.sin(a), k = Math.cos(a), x = p[0]-c[0], y = p[1]-c[1]; return [c[0]+x*k-y*s, c[1]+x*s+y*k]; };

const TEMPLATES = [];
for (const [id, g] of Object.entries(SIGILS)) TEMPLATES.push({ id, kind: 'sigil', inv: false, pts: normalize(g.strokes) });
for (const [id, g] of Object.entries(SIGNS)) {
  TEMPLATES.push({ id, kind: 'sign', inv: false, pts: normalize(g.strokes) });
  TEMPLATES.push({ id, kind: 'sign', inv: true, pts: normalize(g.strokes.map(s => s.map(p => [-p[0], -p[1]]))) });
}
const LIMIT = 3.2;
/* angle: rotación necesaria para que "hacia fuera" quede arriba */
const cache = new Map();
function recognize(strokes, angle) {
  const o = strokes[0][0];
  const key = Math.round(angle*40) + ';' + strokes.map(s => s.map(p => Math.round(p[0]-o[0]) + ',' + Math.round(p[1]-o[1])).join(' ')).join('|');
  let hit = cache.get(key);
  if (!hit) { if (cache.size > 3000) cache.clear(); cache.set(key, hit = classify(strokes, angle)); }
  return hit;
}
function classify(strokes, angle) {
  const up = normalize(strokes);
  const all = strokes.flat(), c = [all.reduce((t,p)=>t+p[0],0)/all.length, all.reduce((t,p)=>t+p[1],0)/all.length];
  const turned = normalize(strokes.map(s => s.map(p => rot(p, angle, c))));
  let sigil = null, sign = null;
  for (const t of TEMPLATES) {
    const score = match(t.kind === 'sigil' ? up : turned, t.pts);
    const r = { id: t.id, kind: t.kind, inv: t.inv, score };
    if (t.kind === 'sigil') { if (!sigil || score < sigil.score) sigil = r; }
    else if (!sign || score < sign.score) sign = r;
  }
  return { sigil, sign };
}

/* ---------- Geometría de la página ---------- */
function bbox(s) { let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity; for (const [x,y] of s) { x0=Math.min(x0,x); y0=Math.min(y0,y); x1=Math.max(x1,x); y1=Math.max(y1,y); } return {x0,y0,x1,y1}; }
const mid = s => { const b = bbox(s); return [(b.x0+b.x1)/2, (b.y0+b.y1)/2]; };
const MIN_R = 55;
function asRing(s) {
  const b = bbox(s), w = b.x1-b.x0, h = b.y1-b.y0;
  if (Math.min(w,h) < MIN_R*1.7 || Math.min(w,h)/Math.max(w,h) < .7) return null;
  const c = [(b.x0+b.x1)/2, (b.y0+b.y1)/2], pts = resample([s], 96);
  const rs = pts.map(p => dist(p,c)), r = rs.reduce((a,x)=>a+x,0)/rs.length;
  const dev = Math.sqrt(rs.reduce((a,x)=>a+(x-r)**2,0)/rs.length)/r;
  if (dev > .13) return null;
  const ang = pts.map(p => Math.atan2(p[1]-c[1], p[0]-c[0])).sort((a,b)=>a-b);
  let gap = ang[0]+TAU-ang[ang.length-1];
  for (let i = 1; i < ang.length; i++) gap = Math.max(gap, ang[i]-ang[i-1]);
  if (gap > TAU*.3) return null;
  const closed = gap < .22 || dist(s[0], s[s.length-1]) < r*.14;
  return { c, r, dev, closed, ends: [s[0], s[s.length-1]] };
}
function boxGap(a, b) { return Math.hypot(Math.max(0, a.x0-b.x1, b.x0-a.x1), Math.max(0, a.y0-b.y1, b.y0-a.y1)); }

/* ---------- Análisis: trazos + inscripciones -> sellos ---------- */
function analyze(page) {
  const seals = [], rest = [], links = [], loose = [];
  page.strokes.forEach((s, i) => {
    if (s.length < 2) return;
    const ring = asRing(s);
    if (ring) seals.push(Object.assign(ring, { stroke: i, strokes: [], closers: [], texts: [], children: [], next: [], prev: 0, parent: null, sigil: null, signs: [], errors: [], glyphs: [] }));
    else rest.push({ s, i });
  });
  for (const a of seals) {
    const around = seals.filter(b => b !== a && a.r < b.r*.85 && dist(a.c, b.c) < b.r - a.r*.5).sort((x,y)=>x.r-y.r);
    if (around.length) { a.parent = around[0]; around[0].children.push(a); }
  }
  const nearRing = p => seals.filter(a => { const d = dist(p,a.c); return d > a.r*.8 && d < a.r+26; }).sort((x,y)=>Math.abs(dist(p,x.c)-x.r)-Math.abs(dist(p,y.c)-y.r));
  const inner = p => seals.filter(a => dist(p,a.c) < a.r).sort((x,y)=>x.r-y.r)[0] || null;
  for (const { s, i } of rest) {
    const a = s[0], z = s[s.length-1];
    // trazo que cierra un anillo abierto
    const open = seals.find(q => !q.closed && ((dist(a,q.ends[0])<24 && dist(z,q.ends[1])<24) || (dist(a,q.ends[1])<24 && dist(z,q.ends[0])<24)));
    if (open) { open.closed = true; open.closers.push(i); continue; }
    // enlace entre sellos hermanos
    if (dist(a,z) > 20) {
      let done = false;
      for (const A of nearRing(a)) { for (const B of nearRing(z)) {
        if (A !== B && A.parent === B.parent) { A.next.push(B); B.prev++; links.push({ from: A, to: B, stroke: i }); done = true; break; }
      } if (done) break; }
      if (done) continue;
    }
    const q = inner(mid(s));
    if (q) q.strokes.push({ s, i }); else loose.push(i);
  }
  for (const t of page.texts) { const q = inner([t.x, t.y]); if (q) q.texts.push(t); }

  for (const q of seals) {
    q.texts.sort((a,b)=>a.y-b.y||a.x-b.x);
    q.text = q.texts.map(t=>t.t).join(' ; ').trim();
    const isCenter = o => dist(mid(o.s), q.c) < q.r*.27;
    const groups = [];
    for (const o of q.strokes) {
      const g = { items: [o], box: bbox(o.s), center: isCenter(o) };
      for (let k = groups.length-1; k >= 0; k--) {
        const h = groups[k];
        if ((g.center && h.center) || boxGap(g.box, h.box) < Math.min(16, Math.max(9, q.r*.1))) {
          g.items.push(...h.items); g.center = g.center || h.center;
          g.box = { x0: Math.min(g.box.x0,h.box.x0), y0: Math.min(g.box.y0,h.box.y0), x1: Math.max(g.box.x1,h.box.x1), y1: Math.max(g.box.y1,h.box.y1) };
          groups.splice(k,1); k = groups.length;
        }
      }
      groups.push(g);
    }
    const found = groups.map(g => {
      const strokes = g.items.map(o=>o.s), m = [(g.box.x0+g.box.x1)/2, (g.box.y0+g.box.y1)/2];
      const d = dist(m, q.c), angle = d < q.r*.27 ? 0 : -(Math.atan2(m[1]-q.c[1], m[0]-q.c[0]) + Math.PI/2);
      const r = recognize(strokes, angle);
      const clock = ((Math.atan2(m[1]-q.c[1], m[0]-q.c[0]) + Math.PI/2 + .35) % TAU + TAU) % TAU;
      return { box: g.box, r, clock, central: d < q.r*.27 };
    });
    // el sigilo: el grupo central; si no, el que más parezca un sigilo
    let cand = found.filter(f => f.central && f.r.sigil.score < LIMIT);
    if (!cand.length) cand = found.filter(f => f.r.sigil.score < LIMIT && f.r.sigil.score <= f.r.sign.score);
    cand.sort((a,b)=>a.r.sigil.score-b.r.sigil.score);
    const chosen = cand[0];
    if (chosen) { q.sigil = chosen.r.sigil.id; q.glyphs.push({ box: chosen.box, label: SIGILS[q.sigil].nombre, ok: true }); }
    for (const f of found.filter(f => f !== chosen).sort((a,b)=>a.clock-b.clock)) {
      const sg = f.r.sign;
      if (sg.score < LIMIT && !f.central) { q.signs.push({ id: sg.id, inv: sg.inv }); q.glyphs.push({ box: f.box, label: SIGNS[sg.id].nombre + (sg.inv ? ' ⟲' : ''), ok: true }); }
      else { q.glyphs.push({ box: f.box, label: '¿?', ok: false }); q.errors.push('Hay una runa que no se reconoce.'); }
    }
    if (!q.sigil) q.errors.push('Falta el sigilo central.');
  }
  return { seals, links, loose };
}

/* Orden: las cadenas enlazadas siguen la tinta; lo demás, de arriba abajo y de izquierda a derecha. */
function order(list) {
  const byPos = (a,b) => Math.abs(a.c[1]-b.c[1]) > 60 ? a.c[1]-b.c[1] : a.c[0]-b.c[0];
  const pending = new Map(list.map(q => [q, q.prev])), out = [];
  const ready = list.filter(q => !q.prev).sort(byPos);
  while (ready.length) {
    const q = ready.shift(); out.push(q);
    const freed = [];
    for (const n of q.next) { pending.set(n, pending.get(n)-1); if (pending.get(n) === 0) freed.push(n); }
    ready.unshift(...freed.sort(byPos));
  }
  return { out, cycle: out.length !== list.length };
}

/* ---------- Inscripciones: se compilan UNA vez a funciones de JavaScript ---------- */
function tokenize(src) {
  const re = /\s*(?:(\d+(?:\.\d+)?)|"([^"]*)"|“([^”]*)”|([A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][\wÁÉÍÓÚÜÑáéíóúüñ]*)|(==|!=|<=|>=|[-+*/%^()<>=,;:\[\]]))/y;
  const out = []; let i = 0; src = src.trim();
  while (i < src.length) {
    re.lastIndex = i; const m = re.exec(src);
    if (!m) throw new Error('No entiendo la inscripción «' + src + '»');
    i = re.lastIndex;
    if (m[1] !== undefined) out.push({ t: 'num', v: +m[1] });
    else if (m[2] !== undefined || m[3] !== undefined) out.push({ t: 'str', v: m[2] ?? m[3] });
    else if (m[4] !== undefined) out.push({ t: 'id', v: m[4] });
    else out.push({ t: 'op', v: m[5] });
  }
  return out;
}
const fmt = v => Array.isArray(v) ? '[' + v.map(fmt).join(', ') + ']' : typeof v === 'boolean' ? (v ? 'verdad' : 'falso') : typeof v === 'number' ? String(Math.round(v*1e10)/1e10) : String(v);
const copy = v => Array.isArray(v) ? v.slice() : v;
const equal = (a, b) => a === b || fmt(a) === fmt(b);
function arith(op, a, b) {
  if (typeof a === 'number' && typeof b === 'number') {
    if ((op === '/' || op === '%') && b === 0) throw new Error('Magia prohibida: dividir entre cero.');
    return op === '+' ? a+b : op === '-' ? a-b : op === '*' ? a*b : op === '/' ? a/b : op === '%' ? a%b : a**b;
  }
  if (op === '+') {
    if (typeof a === 'string' || typeof b === 'string') { const r = fmt(a) + fmt(b); if (r.length > 1e5) throw new Error('El texto ha crecido demasiado.'); return r; }
    if (Array.isArray(a)) { const r = a.concat(b); if (r.length > 10000) throw new Error('La lista ha crecido demasiado.'); return r; }
  }
  throw new Error('Esa operación (' + op + ') solo funciona con números.');
}
const num = v => { if (typeof v !== 'number' || !isFinite(v)) throw new Error('Se esperaba un número y llegó «' + fmt(v) + '».'); return v; };
const list = v => { if (!Array.isArray(v) && typeof v !== 'string') throw new Error('Se esperaba una lista.'); return v; };
function index(l, k) { list(l); if (!(Number.isInteger(k) && k >= 1 && k <= l.length)) throw new Error('No existe la posición ' + fmt(k) + '.'); return k-1; }

/* Funciones que cualquier inscripción puede usar: [mínimo, máximo de argumentos, función(rt, ...args)] */
const BUILTINS = {
  azar: [1, 2, (rt, a, b) => b === undefined ? 1 + Math.floor(rt.random()*num(a)) : num(a) + Math.floor(rt.random()*(num(b)-a+1))],
  largo: [1, 1, (rt, a) => list(a).length],
  abs: [1, 1, (rt, a) => Math.abs(num(a))],
  min: [2, 2, (rt, a, b) => Math.min(num(a), num(b))],
  max: [2, 2, (rt, a, b) => Math.max(num(a), num(b))],
  suelo: [1, 1, (rt, a) => Math.floor(num(a))],
  redondear: [1, 1, (rt, a) => Math.round(num(a))],
  raiz: [1, 1, (rt, a) => Math.sqrt(num(a))],
  seno: [1, 1, (rt, a) => Math.sin(num(a)*Math.PI/180)],
  coseno: [1, 1, (rt, a) => Math.cos(num(a)*Math.PI/180)],
  distancia: [4, 4, (rt, a, b, c, d) => Math.hypot(num(c)-num(a), num(d)-num(b))],
  choca: [8, 8, (rt, x, y, w, h, X, Y, W, H) => x < X+W && X < x+w && y < Y+H && Y < y+h],
  contiene: [2, 2, (rt, l, v) => list(l).length > 0 && (Array.isArray(l) ? l.some(e => equal(e, v)) : l.includes(v))],
  quitar: [2, 2, (rt, l, k) => { const r = list(l).slice(); r.splice(index(l, k), 1); return r; }],
  tecla: [1, 1, (rt, k) => !!(rt.io.key && rt.io.key(k))],
  pulsada: [1, 1, (rt, k) => !!(rt.io.pressed && rt.io.pressed(k))],
  raton_x: [0, 0, rt => rt.io.mouse ? rt.io.mouse().x : 0],
  raton_y: [0, 0, rt => rt.io.mouse ? rt.io.mouse().y : 0],
  clic: [0, 0, rt => !!(rt.io.mouse && rt.io.mouse().click)],
  fotograma: [0, 0, rt => rt.frames]
};
const DRAW = { fondo: [1,1], rect: [4,5], circulo: [3,4], linea: [4,6], texto: [3,5], chispas: [2,3] };
const BIN = {
  '+': (a,b) => typeof a === 'number' && typeof b === 'number' ? a+b : arith('+',a,b),
  '-': (a,b) => typeof a === 'number' && typeof b === 'number' ? a-b : arith('-',a,b),
  '*': (a,b) => typeof a === 'number' && typeof b === 'number' ? a*b : arith('*',a,b),
  '/': (a,b) => arith('/',a,b), '%': (a,b) => arith('%',a,b), '^': (a,b) => arith('^',a,b),
  '<': (a,b) => a < b, '>': (a,b) => a > b, '<=': (a,b) => a <= b, '>=': (a,b) => a >= b,
  '==': equal, '=': equal, '!=': (a,b) => !equal(a,b)
};
const LV = [['o'], ['y'], ['==','!=','<','>','<=','>=','='], ['+','-'], ['*','/','%'], ['^']];

/* Lector de una inscripción. scope = {cell(nombre), local(nombre), call(nombre,args), rt} */
function reader(src, scope) {
  const tk = tokenize(src); let i = 0;
  const peek = v => i < tk.length && tk[i].t === 'op' && tk[i].v === v;
  const take = v => peek(v) ? (i++, true) : false;
  const need = v => { if (!take(v)) throw new Error('Falta «' + v + '» en la inscripción «' + src + '».'); };
  function bin(l) {
    if (l === LV.length) return unary();
    let a = bin(l+1);
    // «y» y «o» solo son operadores entre dos valores; en cualquier otro sitio son variables
    while (i < tk.length && (tk[i].t === 'op' || tk[i].v === 'y' || tk[i].v === 'o') && tk[i].t !== 'str' && LV[l].includes(tk[i].v)) {
      const op = tk[i++].v, x = a, b = bin(l+1);
      if (op === 'o') a = f => !!x(f) || !!b(f);
      else if (op === 'y') a = f => !!x(f) && !!b(f);
      else { const g = BIN[op]; a = f => g(x(f), b(f)); }
    }
    return a;
  }
  function unary() {
    if (take('-')) { const a = unary(); return f => -num(a(f)); }
    if (i < tk.length && tk[i].t === 'id' && tk[i].v === 'no' && i+1 < tk.length && !(tk[i+1].t === 'op' && tk[i+1].v !== '(' && tk[i+1].v !== '-')) { i++; const a = unary(); return f => !a(f); }
    let v = atom();
    while (take('[')) { const l = v, k = bin(0); need(']'); v = f => { const x = l(f); return x[index(x, k(f))]; }; }
    return v;
  }
  function args(close) { const a = []; if (!take(close)) { do a.push(bin(0)); while (take(',')); need(close); } return a; }
  function atom() {
    const t = tk[i++];
    if (!t) throw new Error('La inscripción «' + src + '» está incompleta.');
    if (t.t === 'num' || t.t === 'str') { const v = t.v; return () => v; }
    if (t.t === 'id') {
      if (t.v === 'verdad') return () => true; if (t.v === 'falso') return () => false;
      if (take('(')) return scope.call(t.v, args(')'));
      const slot = scope.local(t.v);
      if (slot >= 0) return f => f[slot];
      const c = scope.cell(t.v), name = t.v;
      return () => { if (c.v === undefined) throw new Error('La variable «' + name + '» todavía no existe.'); return c.v; };
    }
    if (t.v === '(') { const v = bin(0); need(')'); return v; }
    if (t.v === '[') { const a = args(']'); return f => a.map(e => e(f)); }
    throw new Error('Símbolo inesperado «' + t.v + '» en «' + src + '».');
  }
  const R = {
    expr: () => bin(0), take, need,
    name() { const t = tk[i++]; if (!t || t.t !== 'id') throw new Error('Se esperaba un nombre en «' + src + '».'); return t.v; },
    done: () => i >= tk.length,
    end() { if (i < tk.length) throw new Error('Sobra algo en la inscripción «' + src + '».'); },
    each(fn) { const out = []; do { if (R.done()) break; out.push(fn()); } while (take(';')); R.end(); return out; }
  };
  return R;
}
const emptyScope = vars => ({ local: () => -1, cell: n => ({ v: vars.get(n) }), call: () => { throw new Error('Aquí no se pueden invocar funciones.'); } });
const evaluate = (src, vars) => { const r = reader(src, emptyScope(vars)), e = r.expr(); r.end(); return e([]); };

/* ---------- Compilador ---------- */
const OPS = { columna: ['+','-'], dispersion: ['*','/'], convergencia: ['%','^'] };
const BLOCK = ['ojo','repeticion','tierra','latido','luna'];
const BREAK = 1, RETURN = 2, STOP = 3;

function prepare(model) {
  const errors = [], fail = (seal, msg) => errors.push({ seal, msg });
  const cells = new Map(), spells = new Map();
  const rt = { io: {}, random: Math.random, frames: 0, steps: 0, max: 0, depth: 0, ret: 0, current: null, trace: [], stopped: false };
  const cell = n => { let c = cells.get(n); if (!c) cells.set(n, c = { v: undefined }); return c; };
  const tick = q => { if (++rt.steps > rt.max) throw new Error('Magia prohibida: el hechizo no termina. Los Caballeros Morales lo han detenido.'); if (q) { rt.current = q; if (rt.trace.length < 400) rt.trace.push(q); } };
  const tops = model.seals.filter(q => !q.parent);

  for (const q of model.seals) {
    if (!q.closed) continue;
    for (const e of q.errors) fail(q, e);
    if (q.sigil && q.children.length && !BLOCK.includes(q.sigil)) fail(q, SIGILS[q.sigil].nombre + ' no puede contener otros sellos.');
    if (order(q.children).cycle) fail(q, 'Los enlaces forman un círculo sin principio.');
    if ((q.sigil === 'latido' || q.sigil === 'tierra') && q.parent) fail(q, SIGILS[q.sigil].nombre + ' no puede estar dentro de otro sello.');
  }
  const top = order(tops);
  if (top.cycle) fail(null, 'Los enlaces forman un círculo sin principio.');

  // 1) cabeceras de los hechizos, para poder invocarlos desde cualquier sitio
  for (const q of tops) if (q.closed && q.sigil === 'tierra') {
    try {
      const r = reader(q.text, emptyScope(new Map())), name = r.name(), params = [];
      if (r.take('(') && !r.take(')')) { do params.push(r.name()); while (r.take(',')); r.need(')'); }
      r.end();
      if (spells.has(name) || BUILTINS[name] || DRAW[name]) throw new Error('El nombre «' + name + '» ya está en uso.');
      spells.set(name, { q, params, body: null });
    } catch (e) { fail(q, e.message); }
  }
  function invoke(name, args) {
    const s = spells.get(name);
    if (!s) throw new Error('No hay ningún hechizo ni función llamado «' + name + '».');
    if (args.length !== s.params.length) throw new Error('«' + name + '» necesita ' + s.params.length + ' dato(s).');
    return f => {
      const frame = args.map(a => copy(a(f)));
      if (++rt.depth > 200) throw new Error('Magia prohibida: demasiadas invocaciones anidadas.');
      tick(null); rt.ret = 0;
      const sig = s.body(frame); rt.depth--;
      if (sig === STOP) rt.stopped = true;
      const v = sig === RETURN ? rt.ret : 0; rt.ret = 0; return v;
    };
  }
  const scopeFor = params => ({
    cell, local: n => params.indexOf(n),
    call(name, args) {
      const b = BUILTINS[name];
      if (!b) return invoke(name, args);
      if (args.length < b[0] || args.length > b[1]) throw new Error('Datos de más o de menos en «' + name + '».');
      const fn = b[2];
      return args.length === 0 ? () => fn(rt) : args.length === 1 ? f => fn(rt, args[0](f)) : args.length === 2 ? f => fn(rt, args[0](f), args[1](f)) : f => fn(rt, ...args.map(a => a(f)));
    }
  });

  function block(seals, ctx) {
    const code = [];
    let condition = false;                       // ¿hay un Ojo al que una Luna pueda responder?
    for (const q of order(seals).out) {
      if (!q.closed || !q.sigil) continue;       // anillo abierto: el hechizo duerme
      if (q.sigil === 'latido' || q.sigil === 'tierra') continue;
      try {
        if (q.sigil === 'luna' && !condition) throw new Error('Luna debe ir justo después de un Ojo.');
        code.push({ q, fn: statement(q, ctx), kind: q.sigil });
        condition = q.sigil === 'ojo' || (q.sigil === 'luna' && !!q.text);
      } catch (e) { fail(q, e.message); }
    }
    const n = code.length;
    return f => {
      let taken = false;                          // ¿ya se cumplió alguna rama?
      for (let k = 0; k < n; k++) {
        const c = code[k];
        if (c.kind === 'luna') { if (taken) continue; }
        else taken = false;
        tick(c.q);
        const sig = c.fn(f);
        if (c.kind === 'ojo' || c.kind === 'luna') { if (sig & 8) taken = true; if (sig & 7) return sig & 7; }
        else if (sig) return sig;
        if (rt.stopped) return STOP;
      }
      return 0;
    };
  }

  function statement(q, ctx) {
    const scope = scopeFor(ctx.params), has = id => q.signs.find(s => s.id === id);
    const neg = !!(has('region') && has('region').inv);
    const ops = q.signs.filter(s => OPS[s.id]).map(s => OPS[s.id][+s.inv]);
    const text = () => { if (!q.text) throw new Error('El sello de ' + SIGILS[q.sigil].nombre + ' necesita una inscripción.'); return reader(q.text, scope); };
    const single = () => { const r = text(), e = r.expr(); r.end(); return e; };
    /* destino asignable: nombre, nombre[i] o parámetro */
    function target(r) {
      const name = r.name(); let key = null;
      if (r.take('[')) { key = r.expr(); r.need(']'); }
      const slot = ctx.params.indexOf(name), c = slot < 0 ? cell(name) : null;
      const get = slot < 0 ? () => { if (c.v === undefined) throw new Error('La variable «' + name + '» todavía no existe.'); return c.v; } : f => f[slot];
      const set = slot < 0 ? (f, v) => { c.v = v; } : (f, v) => { f[slot] = v; };
      if (!key) return { get, set };
      return { get: f => { const l = get(f); return l[index(l, key(f))]; }, set: (f, v) => { const l = get(f); if (!Array.isArray(l)) throw new Error('«' + name + '» no es una lista.'); l[index(l, key(f))] = v; } };
    }
    const sequence = fns => fns.length === 1 ? fns[0] : f => { for (let k = 0; k < fns.length; k++) fns[k](f); return 0; };

    switch (q.sigil) {
      case 'luz': {
        const e = single(), nl = !has('recoleccion');
        return f => { let v = e(f); for (const o of ops) v = arith(o, v, v); rt.io.print(fmt(v), nl); return 0; };
      }
      case 'agua': {
        const r = text();
        return sequence(r.each(() => { const t = target(r); if (!r.take('=')) throw new Error('Agua necesita un valor: «nombre = 0».'); const e = r.expr(); return f => { t.set(f, copy(e(f))); return 0; }; }));
      }
      case 'fuego': {
        const r = text(), add = !!has('recoleccion');
        if (!add && !ops.length) throw new Error('Fuego necesita un signo de operación.');
        return sequence(r.each(() => {
          const t = target(r), e = r.take(',') || r.take(':') || r.take('=') ? r.expr() : () => 1;
          if (add) return f => { const l = t.get(f); if (!Array.isArray(l)) throw new Error('Recolección solo añade a listas.'); if (l.length >= 10000) throw new Error('La lista ha crecido demasiado.'); l.push(copy(e(f))); return 0; };
          return f => { let v = t.get(f); const x = e(f); for (let k = 0; k < ops.length; k++) v = BIN[ops[k]](v, x); t.set(f, v); return 0; };
        }));
      }
      case 'viento': {
        if (ctx.frame) throw new Error('Viento detendría el juego: usa tecla() o el ratón dentro de Latido.');
        const r = text(), t = target(r), e = r.take(',') || r.take(':') ? r.expr() : null; r.end();
        return f => {
          const a = rt.io.input(e ? fmt(e(f)) : '?');
          if (a === null || a === undefined) throw new Error('El hechizo se ha cancelado.');
          t.set(f, a.trim() !== '' && !isNaN(+a) ? +a : a); return 0;
        };
      }
      case 'ojo': case 'luna': {
        const cond = q.sigil === 'luna' && !q.text ? () => true : single(), body = block(q.children, ctx);
        return f => !!cond(f) !== neg ? 8 | body(f) : 0;   // 8 = la rama se ha cumplido
      }
      case 'repeticion': {
        const r = text(); let e = r.expr(), name = null, to = null;
        if (r.take(':')) { to = r.expr(); name = q.text.trim().split(/[\s:]/)[0]; }
        r.end();
        const body = block(q.children, Object.assign({}, ctx, { loop: true }));
        if (to) {                                 // «i : 10» cuenta i = 1..10
          if (ctx.params.includes(name)) throw new Error('El contador no puede llamarse como un dato del hechizo.');
          const c = cell(name);
          return f => { const n = num(to(f)); for (let k = 1; k <= n; k++) { tick(null); c.v = k; const s = body(f); if (s === BREAK) break; if (s) return s; } return 0; };
        }
        return f => {
          let v = e(f);
          if (typeof v === 'number') { for (let k = 0; k < Math.floor(v); k++) { tick(null); const s = body(f); if (s === BREAK) break; if (s) return s; } return 0; }
          while (!!v !== neg) { tick(null); const s = body(f); if (s === BREAK) break; if (s) return s; v = e(f); }
          return 0;
        };
      }
      case 'enlace': {
        const r = text();
        return sequence(r.each(() => { const name = r.name(); const args = []; if (r.take('(') && !r.take(')')) { do args.push(r.expr()); while (r.take(',')); r.need(')'); } const call = invoke(name, args); return f => { call(f); return 0; }; }));
      }
      case 'cristal': {
        const r = text();
        return sequence(r.each(() => {
          const name = r.name(), spec = DRAW[name];
          if (!spec) throw new Error('Cristal dibuja: fondo, rect, circulo, linea, texto o chispas.');
          r.need('('); const args = []; if (!r.take(')')) { do args.push(r.expr()); while (r.take(',')); r.need(')'); }
          if (args.length < spec[0] || args.length > spec[1]) throw new Error('Datos de más o de menos en «' + name + '».');
          return f => { if (rt.io.draw) rt.io.draw(name, args.map(a => a(f))); return 0; };
        }));
      }
      case 'campana': {
        const r = text();
        return sequence(r.each(() => { const hz = r.expr(), ms = r.take(',') ? r.expr() : () => 120; return f => { if (rt.io.sound) rt.io.sound(num(hz(f)), num(ms(f))); return 0; }; }));
      }
      case 'retorno': {
        if (!ctx.spell) throw new Error('Retorno solo funciona dentro de un hechizo (Tierra).');
        const e = q.text ? single() : () => 0;
        return f => { rt.ret = e(f); return RETURN; };
      }
      case 'rayo': if (!ctx.loop) throw new Error('Rayo solo funciona dentro de una Repetición.'); return () => BREAK;
      case 'ocaso': return () => { rt.stopped = true; return STOP; };
      default: throw new Error('Runa desconocida.');
    }
  }

  // 2) cuerpos
  for (const s of spells.values()) s.body = block(s.q.children, { params: s.params, spell: true });
  const main = block(tops, { params: [] });
  const beats = top.out.filter(q => q.closed && q.sigil === 'latido').map(q => ({ q, body: block(q.children, { params: [], frame: true }) }));

  const guard = (fn, max) => {
    rt.steps = 0; rt.max = max; rt.depth = 0;
    try { fn(); return null; }
    catch (e) { return { seal: rt.current, msg: e instanceof RangeError ? 'El hechizo es demasiado profundo.' : e.message }; }
  };
  return {
    errors, isGame: beats.length > 0, rt,
    start(io, opts) {
      rt.io = io; rt.stopped = false; rt.frames = 0; rt.trace = [];
      for (const c of cells.values()) c.v = undefined;
      if (opts && opts.random) rt.random = opts.random;
      return guard(() => main([]), (opts && opts.maxSteps) || 3000000);
    },
    frame() {
      rt.frames++; rt.trace.length = 400;          // en los fotogramas no se anota el recorrido
      return guard(() => { for (const b of beats) { if (rt.stopped) break; rt.current = b.q; b.body([]); } }, 300000);
    },
    get vars() { return new Map([...cells].filter(([, c]) => c.v !== undefined).map(([n, c]) => [n, c.v])); }
  };
}
const compile = model => ({ errors: prepare(model).errors });
function run(model, io, opts) {
  const p = prepare(model);
  if (p.errors.length) return { ok: false, errors: p.errors, trace: [] };
  let err = p.start(io, opts);
  for (let k = 0; !err && p.isGame && k < ((opts && opts.frames) || 0) && !p.rt.stopped; k++) err = p.frame();
  return { ok: !err, errors: err ? [err] : [], trace: p.rt.trace, vars: p.vars };
}

/* Transcripción legible del dibujo */
function transcribe(model) {
  const lines = [];
  const walk = (list, ind) => { for (const q of order(list).out) {
    const sg = q.signs.map(s => OPS[s.id] ? OPS[s.id][+s.inv] : s.id === 'region' ? (s.inv ? 'NO' : '') : 'reunir').join(' ').trim();
    lines.push({ seal: q, text: '  '.repeat(ind) + (q.closed ? '' : '(dormido) ') + (q.sigil ? SIGILS[q.sigil].verbo : '???') + (sg ? ' [' + sg + ']' : '') + ' ' + q.text });
    walk(q.children, ind+1);
  } };
  walk(model.seals.filter(q => !q.parent), 0);
  return lines;
}

/* ---------- Construcción de trazos (sellos de ayuda y ejemplos) ---------- */
function glyphStrokes(id, x, y, size, angle, inv) {
  const g = SIGILS[id] || SIGNS[id], a = (angle || 0) + (inv ? Math.PI : 0);
  return g.strokes.map(s => resample([s.map(p => [x+p[0]*size, y+p[1]*size])], Math.max(8, s.length)).map(p => rot(p, a, [x,y])))
    .map((r, k) => (g.strokes[k].length <= 6 ? g.strokes[k].map(p => rot([x+p[0]*size, y+p[1]*size], a, [x,y])) : r));
}
function ringStroke(x, y, r, gap) { const g = gap || 0; return curve(t => { const a = -Math.PI/2 + g/2 + t*(TAU-g); return [x+r*Math.cos(a), y+r*Math.sin(a)]; }, 90); }
const signSize = r => Math.max(12, Math.min(17, r*.14));
const sigilSize = r => Math.max(20, Math.min(30, r*.24));

/* spec: {s:sigilo, t:texto, signs:[[id,inv]], x, y, r, open} */
function makeSeal(page, o) {
  const block = BLOCK.includes(o.s), r = o.r || 100;
  page.strokes.push(ringStroke(o.x, o.y, r, o.open ? .6 : 0));
  const sy = o.sy !== undefined ? o.sy : block ? o.y - r*.68 : o.y - 4;
  if (o.s) page.strokes.push(...glyphStrokes(o.s, o.x, sy, block ? 20 : sigilSize(r), 0));
  (o.signs || []).forEach(([id, inv], k) => {
    let x, y, a;
    if (block) { x = o.x + [-58, 58, -100, 100][k]; y = sy; a = Math.atan2(x-o.x, o.y-y); }
    else { a = [0, 90, -90, 45][k]*Math.PI/180; x = o.x + r*.72*Math.sin(a); y = o.y - r*.72*Math.cos(a); }
    page.strokes.push(...glyphStrokes(id, x, y, signSize(r), a, inv));
  });
  if (o.t) page.texts.push({ x: o.x, y: o.ty !== undefined ? o.ty : block ? sy + 38 : o.y + r*.55, t: o.t });
}
/* Coloca solo un árbol de sellos {s,t,signs,k:[hijos]} sin que se pisen. */
const lines = t => (t || '').split(/;\s*/);
function measure(n) {
  const widest = Math.max(0, ...lines(n.t).map(l => l.length)) * 7.6;
  if (!BLOCK.includes(n.s)) { n.r = Math.round(Math.max(68, Math.min(190, widest/1.6 + 8), lines(n.t).length*13 + 45)); return n; }
  n.k = n.k || []; n.k.forEach(measure);
  const area = n.k.reduce((a, c) => a + (2*c.r)**2, 0), limit = Math.max(Math.sqrt(area)*1.25, ...n.k.map(c => 2*c.r), 0);
  n.rows = []; let row = null;
  for (const c of n.k) {
    if (!row || row.w + 20 + 2*c.r > limit) n.rows.push(row = { items: [], w: -20, h: 0 });
    row.items.push(c); row.w += 20 + 2*c.r; row.h = Math.max(row.h, 2*c.r);
  }
  n.head = 62 + lines(n.t).length*20;
  const room = n.room || [0, 0];              // hueco libre para que el usuario añada sellos
  n.bh = n.head + n.rows.reduce((a, w) => a + w.h + 16, 0) + room[1];
  const bw = Math.max(widest, (n.signs || []).length ? 240 : 80, room[0], ...n.rows.map(w => w.w));
  n.r = Math.round(Math.max(90, Math.hypot(bw, n.bh)/2 + 12));
  return n;
}
function place(page, n, x, y) {
  if (!BLOCK.includes(n.s)) {                       // con varias líneas, la runa sube para dejar sitio
    const many = lines(n.t).length > 2;
    return makeSeal(page, Object.assign({}, n, { x, y }, many ? { sy: y - n.r*.52, ty: y - n.r*.14 } : {}));
  }
  let top = y - n.bh/2;
  makeSeal(page, Object.assign({}, n, { x, y, sy: top + 28, ty: top + 66 }));
  top += n.head + (n.room || [0, 0])[1];
  for (const row of n.rows) {
    let left = x - row.w/2;
    for (const c of row.items) { place(page, c, left + c.r, top + row.h/2); left += 2*c.r + 20; }
    top += row.h + 16;
  }
}
/* Los sellos principales se reparten en filas de la página. */
function layout(nodes, width) {
  const page = { strokes: [], texts: [] }, rows = []; let row = null;
  nodes.map(measure).forEach(n => {
    if (!row || row.w + 28 + 2*n.r > (width || 1300)) rows.push(row = { items: [], w: -28, h: 0 });
    row.items.push(n); row.w += 28 + 2*n.r; row.h = Math.max(row.h, 2*n.r);
  });
  let y = 30;
  for (const w of rows) { let x = 30; for (const n of w.items) { place(page, n, x + n.r, y + w.h/2); x += 2*n.r + 28; } y += w.h + 30; }
  return page;
}
function linkStroke(a, b) {
  const ar = a.r || 100, br = b.r || 100, d = Math.hypot(b.x-a.x, b.y-a.y), u = [(b.x-a.x)/d, (b.y-a.y)/d];
  const p = [a.x+u[0]*ar, a.y+u[1]*ar], q = [b.x-u[0]*br, b.y-u[1]*br];
  return curve(t => [p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t], 12);
}

root.Sigilia = { SIGILS, SIGNS, BLOCK, prepare, layout, analyze, compile, run, transcribe, recognize, evaluate, asRing, glyphStrokes, ringStroke, makeSeal, linkStroke, signSize, sigilSize, fmt, bbox, resample };
if (typeof module !== 'undefined') module.exports = root.Sigilia;
})(typeof window !== 'undefined' ? window : globalThis);
