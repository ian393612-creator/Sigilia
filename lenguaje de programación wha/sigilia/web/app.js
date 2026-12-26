(function () {
'use strict';
const S = Sigilia, $ = id => document.getElementById(id);
const W = 2800, H = 2200;
const board = $('board'), ctx = board.getContext('2d');
let page = { strokes: [], texts: [] }, model = S.analyze(page), past = [], future = [];
let lesson = -1, backup = null, game = null, tool = 'pen', stamp = null, zoom = 1, cur = null, drag = null, particles = [], glow = new Map(), errorSeals = new Set(), playing = null, animating = false;

const HINTS = {
  pen: 'Dibuja con el ratón, el lápiz o el dedo. Un círculo grande es un anillo.',
  ring: 'Pulsa en el centro y arrastra para trazar un anillo perfecto.',
  text: 'Pulsa dentro de un anillo para escribir su inscripción.',
  move: 'Arrastra un anillo (se lleva todo su contenido) o una inscripción.',
  erase: 'Pulsa o arrastra sobre un trazo para borrarlo.',
  stamp: 'Pulsa dentro de un anillo para estampar la runa. Los signos se orientan solos.'
};
const snapshot = () => JSON.stringify(page);
function commit(before) { if (before === snapshot()) return; past.push(before); if (past.length > 200) past.shift(); future = []; changed(); }
function changed() {
  stopPlay(); errorSeals.clear(); model = S.analyze(page);
  const lines = S.transcribe(model), errs = S.compile(model).errors;
  $('code').textContent = lines.length ? lines.map(l => l.text).join('\n') : 'Dibuja un anillo, o elige un ejemplo arriba.';
  errs.forEach(e => e.seal && errorSeals.add(e.seal));
  if (errs.length) { const s = document.createElement('span'); s.className = 'err'; s.textContent = '\n\n' + [...new Set(errs.map(e => e.msg))].join('\n'); $('code').append(s); }
  if (lesson < 0) try { localStorage.setItem('sigilia', snapshot()); } catch (e) {}
  draw();
}

function resize() { const d = Math.min(window.devicePixelRatio || 1, Math.sqrt(16e6/(W*H))/zoom); board.width = W*zoom*d; board.height = H*zoom*d; board.style.width = W*zoom+'px'; board.style.height = H*zoom+'px'; ctx.setTransform(d*zoom,0,0,d*zoom,0,0); draw(); }
function fit() {
  const pts = page.strokes.flat(), w = $('wrap');
  zoom = 1;
  if (pts.length) zoom = Math.max(.4, Math.min(1, (w.clientWidth-10)/(Math.max(...pts.map(p => p[0]))+30), (w.clientHeight-10)/(Math.max(...pts.map(p => p[1]))+30)));
  resize(); w.scrollTo(0, 0);
}
function line(c, pts, color, width) {
  if (!pts.length) return; c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts) c.lineTo(p[0], p[1]); c.stroke();
}
function draw() {
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle = 'rgba(120,90,50,.13)'; for (let x = 30; x < W; x += 30) for (let y = 30; y < H; y += 30) ctx.fillRect(x, y, 1.5, 1.5);
  const colors = new Map();
  for (const q of model.seals) {
    const col = q.sigil ? S.SIGILS[q.sigil].color : '#666';
    [q.stroke, ...q.closers, ...q.strokes.map(o => o.i)].forEach(i => colors.set(i, q.closed ? '#2a1f1a' : '#a59a86'));
    const g = glow.get(q) || 0;
    if (g > 0) { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 35*g; ctx.globalAlpha = g; line(ctx, S.ringStroke(q.c[0], q.c[1], q.r), col, 9); ctx.restore(); }
    if (q.sigil && q.closed) { ctx.fillStyle = col + '17'; ctx.beginPath(); ctx.arc(q.c[0], q.c[1], q.r, 0, 7); ctx.fill(); }
  }
  page.strokes.forEach((s, i) => line(ctx, s, colors.get(i) || '#2a1f1a', 2.6));
  for (const l of model.links) { const s = page.strokes[l.stroke], a = s[s.length-4] || s[0], b = s[s.length-1], t = Math.atan2(b[1]-a[1], b[0]-a[0]);
    line(ctx, [[b[0]-12*Math.cos(t-.45), b[1]-12*Math.sin(t-.45)], b, [b[0]-12*Math.cos(t+.45), b[1]-12*Math.sin(t+.45)]], '#2a1f1a', 2.6); }
  ctx.textAlign = 'center';
  for (const q of model.seals) {
    ctx.font = '11px Segoe UI, sans-serif';
    for (const g of q.glyphs) { ctx.fillStyle = g.ok ? '#8a6d3b' : '#c22b1a'; ctx.fillText(g.label, (g.box.x0+g.box.x1)/2, g.box.y1+11); }
    if (errorSeals.has(q)) { ctx.setLineDash([6,6]); line(ctx, S.ringStroke(q.c[0], q.c[1], q.r+7), '#c22b1a', 2); ctx.setLineDash([]); }
    if (!q.closed) { ctx.fillStyle = '#8a7f6a'; ctx.fillText('anillo abierto · dormido', q.c[0], q.c[1]-q.r-8); }
  }
  ctx.font = 'italic 17px Georgia, serif';
  for (const t of page.texts) { ctx.lineWidth = 4; ctx.strokeStyle = '#f1e6cb'; t.t.split(/;\s*/).forEach((part, k) => { const y = t.y + k*20; ctx.strokeText(part, t.x, y); ctx.fillStyle = '#4a2f6b'; ctx.fillText(part, t.x, y); }); }
  if (cur) line(ctx, cur, '#2a1f1a', 2.6);
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = ctx.strokeStyle = p.color;
    if (p.kind === 'viento') { ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, p.size*2.5, p.spin, p.spin+2.4); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size*(p.kind === 'fuego' ? p.life+.3 : 1), 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

/* ---------- Animación de la magia ---------- */
function burst(q) {
  const k = q.sigil, color = S.SIGILS[k].color;
  for (let i = 0; i < 34; i++) {
    const a = Math.random()*7, r = Math.random()*q.r*.9;
    const up = k === 'agua' ? -2.6 : k === 'tierra' ? -.3 : -1.3;
    particles.push({ x: q.c[0]+r*Math.cos(a), y: q.c[1]+r*Math.sin(a), vx: (Math.random()-.5)*(k === 'viento' || k === 'repeticion' ? 3 : 1), vy: up*(.4+Math.random()), g: k === 'agua' ? .08 : 0, life: 1, size: 2+Math.random()*3, color, kind: k, spin: a });
  }
}
function animate() {
  if (animating) return; animating = true;
  const step = () => {
    for (const p of particles) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.spin += .2; p.life -= .016; }
    particles = particles.filter(p => p.life > 0);
    for (const [q, g] of glow) g > .03 ? glow.set(q, g-.025) : glow.delete(q);
    draw();
    if (particles.length || glow.size || playing) requestAnimationFrame(step); else animating = false;
  };
  requestAnimationFrame(step);
}
function stopPlay() { clearInterval(playing); playing = null; particles = []; glow.clear(); }
function print(text, cls) { const s = document.createElement('span'); if (cls) s.className = cls; s.textContent = text; $('out').append(s); $('out').scrollTop = 1e9; }
/* ---------- Ejecución ---------- */
const COLORS = { rojo:'#e5533c', azul:'#4aa3e8', verde:'#5cc46e', oro:'#f0b93a', amarillo:'#f7e14a', blanco:'#f7f1e3', negro:'#000000', morado:'#9d6ad6', rosa:'#ee7fb0', naranja:'#f08a2c', gris:'#8d8a9c', cian:'#45d0d6', 'marrón':'#9b6b3f', marron:'#9b6b3f' };
const col = c => COLORS[c] || (typeof c === 'string' ? c : '#f7f1e3');
const KEYS = { arrowup:'arriba', arrowdown:'abajo', arrowleft:'izquierda', arrowright:'derecha', ' ':'espacio', enter:'intro' };
const screenEl = $('screen'), g = screenEl.getContext('2d');
let audio = null, voices = 0;
function sound(hz, ms) {
  if (voices >= 8) return;
  try {
    audio = audio || new AudioContext(); audio.resume();
    const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime, len = Math.max(.02, Math.min(2, ms/1000));
    o.type = 'triangle'; o.frequency.value = Math.max(30, Math.min(8000, hz));
    v.gain.setValueAtTime(.18, t); v.gain.exponentialRampToValueAtTime(.001, t+len);
    o.connect(v).connect(audio.destination); voices++; o.onended = () => voices--; o.start(t); o.stop(t+len);
  } catch (e) {}
}
function drawGame(kind, a) {
  if (!game) return;
  if (++game.ops > 5000) throw new Error('Demasiados dibujos en un solo fotograma.');
  switch (kind) {
    case 'fondo': g.fillStyle = col(a[0]); g.fillRect(0,0,640,480); break;
    case 'rect': g.fillStyle = col(a[4]); g.fillRect(a[0], a[1], a[2], a[3]); break;
    case 'circulo': g.fillStyle = col(a[3]); g.beginPath(); g.arc(a[0], a[1], Math.max(0, a[2]), 0, 7); g.fill(); break;
    case 'linea': line(g, [[a[0],a[1]], [a[2],a[3]]], col(a[4]), a[5] || 2); break;
    case 'texto': g.fillStyle = col(a[4]); g.font = (a[3] || 20) + 'px Georgia, serif'; g.textAlign = 'left'; g.fillText(S.fmt(a[0]), a[1], a[2]); break;
    case 'chispas': {
      const c = { fuego:'#ff7a3c', agua:'#5cc0ff', viento:'#7ee0b0', luz:'#ffe27a' }[a[2]] || col(a[2]);
      for (let i = 0; i < 16 && game.sparks.length < 500; i++) { const t = i/16*6.28, v = 1+Math.random()*3; game.sparks.push({ x: a[0], y: a[1], vx: v*Math.cos(t), vy: v*Math.sin(t), life: 1, color: c }); }
    }
  }
}
const gameIO = {
  print: (s, nl) => { if (game && ++game.printed <= 500) { print(s + (nl ? '\n' : ' ')); $('gmsg').textContent = s; } },
  input: msg => window.prompt(msg),
  draw: drawGame, sound,
  key: k => game && game.held.has(String(k).toLowerCase()),
  pressed: k => game && game.fresh.has(String(k).toLowerCase()),
  mouse: () => game ? game.mouse : { x: 0, y: 0, click: false }
};
function gameKey(e, down) {
  if (e.key === 'Escape') { if (down) closeGame(); return; }
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  e.preventDefault();
  const k = e.key.toLowerCase(), name = KEYS[k] || k;
  if (down) { if (!game.held.has(name)) game.fresh.add(name); game.held.add(name); } else game.held.delete(name);
}
addEventListener('keyup', e => { if (game) gameKey(e, false); });
addEventListener('blur', () => { if (game) game.held.clear(); });
const mouseAt = e => { const r = screenEl.getBoundingClientRect(); game.mouse.x = Math.round((e.clientX-r.left)*640/r.width); game.mouse.y = Math.round((e.clientY-r.top)*480/r.height); };
screenEl.onpointermove = e => { if (game) mouseAt(e); };
screenEl.onpointerdown = e => { if (game) { mouseAt(e); game.mouse.click = true; } };

function clearScreen() { g.fillStyle = '#14112a'; g.fillRect(0,0,640,480); }
function report(err) { print('\n✖ ' + err.msg, 'err'); if (err.seal) errorSeals.add(err.seal); draw(); }
function closeGame() { if (game) cancelAnimationFrame(game.raf); game = null; $('game').hidden = true; }
function playGame(program) {
  game = { held: new Set(), fresh: new Set(), mouse: { x: 320, y: 240, click: false }, sparks: [], ops: 0, printed: 0, raf: 0, last: 0, pending: 0 };
  $('game').hidden = false; $('gmsg').textContent = ''; document.activeElement.blur(); screenEl.focus(); clearScreen();
  let err = program.start(gameIO);
  if (err) { closeGame(); return report(err); }
  const me = game;
  const loop = now => {
    if (game !== me) return;
    // paso de tiempo fijo: el juego va igual de rápido en cualquier pantalla
    me.pending = Math.min(me.pending + (me.last ? now - me.last : 1000/60), 100); me.last = now;
    while (me.pending >= 1000/60 - .5 && !program.rt.stopped) {
      me.pending -= 1000/60; me.ops = 0; clearScreen();
      err = program.frame();
      me.fresh.clear(); me.mouse.click = false;
      for (const s of me.sparks) { s.x += s.vx; s.y += s.vy; s.life -= .035; }
      me.sparks = me.sparks.filter(s => s.life > 0);
      if (err) { closeGame(); return report(err); }
    }
    for (const s of me.sparks) { g.globalAlpha = Math.max(0, s.life); g.fillStyle = s.color; g.fillRect(s.x-2, s.y-2, 4, 4); }
    g.globalAlpha = 1;
    if (program.rt.stopped) { $('gmsg').textContent = 'Partida terminada. ' + $('gmsg').textContent; return; }
    me.raf = requestAnimationFrame(loop);
  };
  me.raf = requestAnimationFrame(loop);
}
function cast() {
  closeInk(true); closeGame(); stopPlay(); errorSeals.clear(); $('out').textContent = '';
  if (!model.seals.length) return print('No hay ningún sello en la página.', 'err');
  const program = S.prepare(model);
  if (program.errors.length) { program.errors.forEach(report); return; }
  checkLesson(true);
  if (program.isGame) return playGame(program);
  let count = 0, chars = 0, drawn = false;
  const err = program.start({
    print: (s, nl) => { if (++count > 2000 || (chars += s.length) > 200000) throw new Error('La magia se desborda: demasiadas salidas.'); print(s + (nl ? '\n' : ' ')); },
    input: msg => window.prompt(msg), sound,
    draw: (kind, a) => {   // dibujo sin Latido: una lámina fija
      if (!drawn) { drawn = true; game = { held: new Set(), fresh: new Set(), mouse: { x: 0, y: 0 }, sparks: [], ops: 0 }; $('game').hidden = false; $('gmsg').textContent = ''; clearScreen(); }
      drawGame(kind, a);
    }
  });
  if (err) report(err); else if (!count && !drawn) print('El hechizo se ha cumplido en silencio. (Usa Luz para mostrar algo.)');
  const trace = program.rt.trace; let i = 0; const gap = Math.max(30, Math.min(260, 4000/(trace.length || 1)));
  playing = setInterval(() => { const q = trace[i++]; if (!q) { clearInterval(playing); playing = null; return; } glow.set(q, 1); if (q.sigil) burst(q); }, gap);
  animate();
}
$('gstop').onclick = closeGame;
$('grestart').onclick = cast;

/* ---------- Tutorial ---------- */
function openLesson(i) {
  if (lesson < 0) backup = { page: snapshot(), past, future };
  lesson = Math.max(0, Math.min(LESSONS.length-1, i));
  const l = LESSONS[lesson];
  page = l.start(); past = []; future = [];
  $('lesson').hidden = false; $('ltitle').textContent = 'Lección ' + (lesson+1) + ' de ' + LESSONS.length + ': ' + l.title;
  $('ltext').innerHTML = l.text; $('lmsg').textContent = ''; $('out').textContent = '';
  $('lprev').disabled = !lesson; $('lnext').disabled = lesson === LESSONS.length-1;
  $('right').scrollTo(0,0); changed(); fit();
}
function checkLesson(quiet) {
  if (lesson < 0) return;
  const res = LESSONS[lesson].check(model);
  if (res === true) { $('lmsg').className = ''; $('lmsg').textContent = lesson === LESSONS.length-1 ? '✔ ¡Has completado el aprendizaje!' : '✔ ¡Conseguido! Pasa a la siguiente con ▶.'; }
  else if (!quiet) { $('lmsg').className = 'err'; $('lmsg').textContent = res; }
}
$('tut').onclick = () => { if (lesson < 0) openLesson(0); };
$('lprev').onclick = () => openLesson(lesson-1);
$('lnext').onclick = () => openLesson(lesson+1);
$('lcheck').onclick = () => checkLesson(false);
$('lsol').onclick = () => { const before = snapshot(); page = LESSONS[lesson].solution(); commit(before); checkLesson(true); };
$('lexit').onclick = () => { lesson = -1; $('lesson').hidden = true; page = JSON.parse(backup.page); past = backup.past; future = backup.future; changed(); fit(); };

/* ---------- Entrada ---------- */
const pos = e => { const r = board.getBoundingClientRect(); return [(e.clientX-r.left)/zoom, (e.clientY-r.top)/zoom]; };
const sealAt = p => model.seals.filter(q => Math.hypot(p[0]-q.c[0], p[1]-q.c[1]) < q.r+8).sort((a,b) => a.r-b.r)[0];
const textAt = p => page.texts.find(t => { const l = t.t.split(/;\s*/); return p[1] > t.y-19 && p[1] < t.y+7+20*(l.length-1) && Math.abs(t.x-p[0]) < Math.max(20, Math.max(...l.map(s => s.length))*4.2); });
function segDist(p, a, b) { const dx = b[0]-a[0], dy = b[1]-a[1], t = Math.max(0, Math.min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy || 1))); return Math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy); }
function eraseAt(p) {
  const before = page.strokes.length + page.texts.length, t = textAt(p);
  if (t) page.texts.splice(page.texts.indexOf(t), 1);
  page.strokes = page.strokes.filter(s => !s.some((q,i) => i && segDist(p, s[i-1], q) < 7));
  if (before !== page.strokes.length + page.texts.length) changed();
}
let inkState = null;
function openInk(p) {
  const q = sealAt(p); let t = textAt(p);
  if (!t && q) t = page.texts.find(t => q.texts.includes(t));
  const at = t ? [t.x, t.y] : q ? [q.c[0], S.BLOCK.includes(q.sigil) ? q.c[1]-q.r*.68+36 : q.c[1]+q.r*.55] : p;
  const r = board.getBoundingClientRect(), el = $('ink');
  inkState = { t, at, before: snapshot() };
  el.style.display = 'block'; el.value = t ? t.t : '';
  el.style.left = Math.max(5, Math.min(innerWidth-250, r.left+at[0]*zoom-120))+'px';
  el.style.top = Math.max(5, r.top+at[1]*zoom-22)+'px';
  el.focus();
}
function closeInk(keep) {
  if (!inkState) return;
  const { t, at, before } = inkState, v = $('ink').value.trim(); inkState = null; $('ink').blur(); $('ink').style.display = 'none';
  if (!keep) return;
  if (t) { if (v) t.t = v; else page.texts.splice(page.texts.indexOf(t), 1); }
  else if (v) page.texts.push({ x: at[0], y: at[1], t: v });
  commit(before);
}
$('ink').addEventListener('keydown', e => { if (e.key === 'Enter') closeInk(true); if (e.key === 'Escape') closeInk(false); e.stopPropagation(); });
$('ink').addEventListener('blur', () => closeInk(true));

board.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  e.preventDefault(); closeInk(true);
  const p = pos(e); stopPlay();
  if (tool === 'text') return openInk(p);
  board.setPointerCapture(e.pointerId);
  const before = snapshot();
  if (tool === 'stamp') {
    const q = sealAt(p), r = q ? q.r : 100;
    if (S.SIGILS[stamp]) page.strokes.push(...S.glyphStrokes(stamp, p[0], p[1], q && S.BLOCK.includes(stamp) ? 20 : S.sigilSize(r), 0));
    else {
      const a = q ? Math.atan2(p[0]-q.c[0], q.c[1]-p[1]) : 0;
      page.strokes.push(...S.glyphStrokes(stamp, p[0], p[1], S.signSize(r), a, $('inv').checked));
    }
    return commit(before);
  }
  drag = { before, start: p };
  if (tool === 'pen') cur = [p];
  if (tool === 'erase') eraseAt(p);
  if (tool === 'move') {
    const t = textAt(p), q = !t && sealAt(p);
    if (t) drag.items = [t]; else if (q) {
      const inside = a => Math.hypot(a[0]-q.c[0], a[1]-q.c[1]) < q.r+4;
      const mine = new Set([q.stroke]);
      page.strokes.forEach((s,i) => { if (s.every(inside)) mine.add(i); });
      drag.strokes = [...mine]; drag.items = page.texts.filter(t => inside([t.x,t.y]));
      // los enlaces estiran el extremo unido a este anillo
      drag.links = model.links.filter(l => (l.from === q) !== (l.to === q) && !mine.has(l.stroke)).map(l => ({ i: l.stroke, end: l.from === q ? 0 : 1 }));
    }
    drag.orig = JSON.parse(before);
  }
});
board.addEventListener('pointermove', e => {
  if (!drag) return; const p = pos(e);
  if (tool === 'pen') { for (const ev of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) cur.push(pos(ev)); draw(); }
  if (tool === 'ring') { const r = Math.hypot(p[0]-drag.start[0], p[1]-drag.start[1]); cur = r > 8 ? S.ringStroke(drag.start[0], drag.start[1], Math.max(56, r)) : null; draw(); }
  if (tool === 'erase') eraseAt(p);
  if (tool === 'move') {
    const dx = p[0]-drag.start[0], dy = p[1]-drag.start[1], o = drag.orig;
    for (const i of drag.strokes || []) page.strokes[i] = o.strokes[i].map(a => [a[0]+dx, a[1]+dy]);
    for (const l of drag.links || []) { const s = o.strokes[l.i], n = s.length-1; page.strokes[l.i] = s.map((a,k) => { const w = l.end ? k/n : 1-k/n; return [a[0]+dx*w, a[1]+dy*w]; }); }
    for (const t of drag.items || []) { const k = page.texts.indexOf(t); t.x = o.texts[k].x+dx; t.y = o.texts[k].y+dy; }
    model = S.analyze(page); draw();
  }
});
function finish() {
  if (!drag) return;
  if ((tool === 'pen' || tool === 'ring') && cur && cur.length > 2) page.strokes.push(cur.map(p => [Math.round(p[0]*10)/10, Math.round(p[1]*10)/10]));
  const b = drag.before; drag = null; cur = null; commit(b); draw();
}
board.addEventListener('pointerup', finish); board.addEventListener('pointercancel', finish);

function setTool(t, rune) {
  tool = t; stamp = rune || null;
  document.querySelectorAll('[data-tool],[data-rune]').forEach(b => b.classList.toggle('on', t === 'stamp' ? b.dataset.rune === rune : b.dataset.tool === t));
  $('hint').textContent = HINTS[t];
}
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));

function icon(id) {
  const c = document.createElement('canvas'); c.width = c.height = 88; const x = c.getContext('2d');
  S.glyphStrokes(id, 44, 44, 24, 0).forEach(s => line(x, s, '#2a1f1a', 5)); return c;
}
for (const [set, box] of [[S.SIGILS, 'sigils'], [S.SIGNS, 'signs']]) for (const [id, g] of Object.entries(set)) {
  const b = document.createElement('button'); b.className = 'rune'; b.dataset.rune = id; b.title = g.verbo || g.uso;
  const l = document.createElement('span'); l.textContent = g.nombre; const sm = document.createElement('small'); sm.textContent = g.verbo || g.uso.split(':')[0]; sm.style.opacity = .7;
  b.append(icon(id), l, sm); b.onclick = () => setTool('stamp', id); $(box).append(b);
}
const REF = [
  ['luz','Muestra el valor de la inscripción. Con Recolección, no salta de línea.'],
  ['agua','Guarda: <code>nombre = valor</code>.'],
  ['fuego','Transforma una variable: <code>x, 3</code> con un signo de operación (sin número: 1). Con Recolección añade a una lista.'],
  ['viento','Pregunta al usuario: <code>nombre, "pregunta"</code>.'],
  ['ojo','Ejecuta los sellos de dentro si la condición se cumple. Región invertida: si no se cumple.'],
  ['repeticion','Con <code>i : 10</code> cuenta de 1 a 10; con un número repite esas veces; con una condición repite mientras se cumpla (Región invertida: hasta que se cumpla).'],
  ['tierra','Define un hechizo: <code>nombre(a, b)</code>, con sus sellos dentro.'],
  ['enlace','Invoca un hechizo: <code>nombre(datos)</code>.'],
  ['latido','Bucle del juego: se ejecuta 60 veces por segundo.'],
  ['cristal','Dibuja en la pantalla de juego.'],
  ['campana','Suena una nota: <code>frecuencia, milisegundos</code>.'],
  ['luna','«Si no»: va justo después de un Ojo. Con inscripción, es «si no, si…».'],
  ['retorno','Devuelve un valor desde un hechizo.'],
  ['rayo','Rompe la Repetición.'],
  ['ocaso','Termina el programa o la partida.']];
for (const [id, text] of REF) { const tr = $('ref').insertRow(); tr.insertCell().append(icon(id)); tr.cells[0].firstChild.style.cssText = 'width:40px;background:var(--papel);border-radius:50%'; tr.insertCell().textContent = S.SIGILS[id].nombre; tr.insertCell().innerHTML = text; }
for (const [id, g] of Object.entries(S.SIGNS)) { const tr = $('ref').insertRow(); tr.insertCell().append(icon(id)); tr.cells[0].firstChild.style.cssText = 'width:40px;background:var(--papel);border-radius:50%'; tr.insertCell().textContent = g.nombre; tr.insertCell().textContent = g.uso; }

function load(data) {
  const ok = data && Array.isArray(data.strokes) && Array.isArray(data.texts)
    && data.strokes.every(s => Array.isArray(s) && s.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])))
    && data.texts.every(t => t && typeof t.t === 'string' && Number.isFinite(t.x) && Number.isFinite(t.y));
  if (!ok) throw new Error('No es una página de sellos.');
  if (lesson >= 0) $('lexit').onclick();
  const before = snapshot(); page = { strokes: data.strokes, texts: data.texts }; commit(before); $('out').textContent = ''; fit();
}
async function saveBlob(blob, name, ext, type) {
  if (window.showSaveFilePicker) {
    try { const h = await showSaveFilePicker({ suggestedName: name, types: [{ accept: { [type]: [ext] } }] }); const w = await h.createWritable(); await w.write(blob); await w.close(); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function undo(from, to) { closeInk(false); if (!from.length) return; to.push(snapshot()); page = JSON.parse(from.pop()); changed(); }
$('run').onclick = cast;
$('undo').onclick = () => undo(past, future);
$('redo').onclick = () => undo(future, past);
$('clear').onclick = () => { load({ strokes: [], texts: [] }); };
$('save').onclick = () => saveBlob(new Blob([snapshot()], { type: 'application/json' }), 'hechizo.sello', '.sello', 'application/json');
$('png').onclick = () => { stopPlay(); draw(); const c = document.createElement('canvas'); c.width = board.width; c.height = board.height; const x = c.getContext('2d'); x.fillStyle = '#f1e6cb'; x.fillRect(0,0,c.width,c.height); x.drawImage(board,0,0); c.toBlob(b => saveBlob(b, 'hechizo.png', '.png', 'image/png')); };
$('open').onclick = () => $('file').click();
$('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { load(JSON.parse(await f.text())); } catch (err) { alert('No se pudo abrir: ' + err.message); } };
for (const n of Object.keys(EXAMPLES)) $('examples').add(new Option(n, n));
$('examples').onchange = e => { if (e.target.value) load(EXAMPLES[e.target.value]()); e.target.value = ''; };
$('zin').onclick = () => { zoom = Math.min(2, zoom*1.2); resize(); };
$('zout').onclick = () => { zoom = Math.max(.4, zoom/1.2); resize(); };
$('help').onclick = () => $('book').showModal();
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (game) return gameKey(e, true);
  if ($('book').open || e.target.id === 'ink') return;
  if (e.key === 'F5') { e.preventDefault(); cast(); }
  else if (e.ctrlKey && k === 'z') { e.preventDefault(); undo(past, future); }
  else if (e.ctrlKey && k === 'y') { e.preventDefault(); undo(future, past); }
  else if (e.ctrlKey && k === 's') { e.preventDefault(); $('save').click(); }
  else if (!e.ctrlKey && !e.altKey) { const t = { p: 'pen', a: 'ring', t: 'text', m: 'move', b: 'erase' }[k]; if (t) setTool(t); }
});

// Mantiene viva la aplicación mientras la ventana esté abierta
if (location.protocol.startsWith('http') && window.EventSource) new EventSource('/vivo');

try { const saved = JSON.parse(localStorage.getItem('sigilia')); if (saved && saved.strokes.length) page = saved; else page = EXAMPLES['Variables y enlaces'](); }
catch (e) { page = EXAMPLES['Variables y enlaces'](); }
setTool('pen'); changed(); fit();
let first = false; try { first = !localStorage.getItem('sigilia-visto'); localStorage.setItem('sigilia-visto', '1'); } catch (e) {}
if (first) openLesson(0);
})();
