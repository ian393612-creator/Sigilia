/* Lecciones: cada una tiene una página de partida, una solución y una comprobación automática. */
(function (root) {
'use strict';
const S = root.Sigilia, n = root.SEAL;
const nr = (room, s, t, k) => ({ room, s, t, k });
const L = nodes => () => S.layout(JSON.parse(JSON.stringify(nodes)));
const ring = () => ({ strokes: [S.ringStroke(320, 240, 130)], texts: [] });
const empty = () => ({ strokes: [], texts: [] });

/* Ejecuta la página a escondidas; keys = teclas que se mantienen pulsadas */
function probe(model, keys, frames, answer) {
  const out = [], draws = [], sounds = []; let frame = [];
  const io = { print: s => out.push(s), input: () => answer || '5', draw: (k, a) => frame.push([k, a]), sound: f => sounds.push(f), key: k => (keys || []).includes(k) };
  const p = S.prepare(model);
  if (p.errors.length) return { error: p.errors[0].msg, out, draws, sounds };
  let err = p.start(io);
  for (let i = 0; !err && p.isGame && i < (frames || 0) && !p.rt.stopped; i++) { frame = []; err = p.frame(); draws.push(frame); }
  if (!p.isGame) draws.push(frame);
  return { error: err && err.msg, out, draws, sounds, isGame: p.isGame, vars: p.vars };
}
const used = (m, id) => m.seals.some(q => q.closed && q.sigil === id);
const circleX = d => { const c = (d || []).find(x => x[0] === 'circulo'); return c && c[1][0]; };

const LESSONS = [
{ title: 'El anillo', start: empty, solution: ring,
  text: '<p>Todo hechizo vive dentro de un <b>anillo</b>. Sin él, la tinta no hace nada.</p><p>Elige <b>✒ Pluma</b> y dibuja un círculo grande de un solo trazo, cerrándolo. (La herramienta <b>◯ Anillo</b> lo hace perfecto.)</p>',
  check: m => m.seals.some(q => q.closed) || 'Todavía no veo un anillo cerrado.' },
{ title: 'Tu primera Luz', start: ring, solution: L([n('luz', '"hola"')]),
  text: '<p>El <b>sigilo</b> del centro dice qué hace el sello. <b>Luz</b> muestra algo.</p><ol><li>Pulsa la runa <b>Luz</b> y estámpala en el centro del anillo.</li><li>Con <b>✎ Inscribir</b>, pulsa dentro y escribe <code>"hola"</code> (con comillas). Pulsa Intro.</li><li>Lanza el hechizo (F5).</li></ol>',
  check: m => { const r = probe(m); return r.error || r.out.join() === 'hola' || 'El hechizo debe mostrar exactamente: hola'; } },
{ title: 'A mano alzada', start: ring, solution: L([n('luz', '7 * 6')]),
  text: '<p>Ahora dibuja tú el sigilo de <b>Luz</b> con la pluma: tres rayas que se cruzan en el centro, como un asterisco. Bajo la runa debe aparecer la palabra <i>Luz</i>.</p><p>Inscribe <code>7 * 6</code> y lánzalo.</p>',
  check: m => { const r = probe(m); return r.error || r.out.join() === '42' || 'El sello debe mostrar 42.'; } },
{ title: 'Guardar agua', start: L([n('agua', 'gotas = 10')]), solution: L([n('agua', 'gotas = 10'), n('luz', 'gotas * 2')]),
  text: '<p><b>Agua</b> retiene un valor con un nombre (una variable). Ya tienes uno que guarda <code>gotas = 10</code>.</p><p>Añade a su derecha un anillo con <b>Luz</b> que muestre <code>gotas * 2</code>. Los sellos se leen de arriba abajo y de izquierda a derecha.</p>',
  check: m => { const r = probe(m); return r.error || (used(m, 'agua') && r.out.join() === '20') || 'Debe mostrarse 20 usando la variable.'; } },
{ title: 'Signos que transforman', start: L([n('agua', 'poder = 5'), n('fuego', 'poder, 3'), n('luz', 'poder')]), solution: L([n('agua', 'poder = 5'), n('fuego', 'poder, 3', null, [['dispersion', false]]), n('luz', 'poder')]),
  text: '<p>Los <b>signos</b> van alrededor del sigilo y lo modifican. <b>Fuego</b> cambia una variable según su signo.</p><p>Estampa el signo <b>Dispersión</b> (multiplicar) arriba, dentro del anillo de Fuego, para que se muestre <code>15</code>.</p><p>Si marcas <i>Estampar invertido</i>, el signo hace lo contrario: divide.</p>',
  check: m => { const r = probe(m); return r.error || r.out.join() === '15' || 'Aún no muestra 15.'; } },
{ title: 'El Ojo y la Luna', start: L([n('agua', 'edad = 12'), n('ojo', 'edad >= 14', [n('luz', '"aprendiz"')])]), solution: L([n('agua', 'edad = 12'), n('ojo', 'edad >= 14', [n('luz', '"aprendiz"')]), n('luna', '', [n('luz', '"todavía no"')])]),
  text: '<p><b>Ojo</b> ejecuta los sellos de su interior solo si la condición se cumple. <b>Luna</b> es el «si no».</p><p>Dibuja, a la derecha y a la misma altura, un anillo grande con <b>Luna</b> arriba y, dentro, otro anillo con <b>Luz</b> que muestre <code>"todavía no"</code>.</p>',
  check: m => { const r = probe(m); return r.error || (used(m, 'luna') && r.out.join() === 'todavía no') || 'Debe mostrarse «todavía no» mediante una Luna.'; } },
{ title: 'Repetición', start: L([n('repeticion', 'i : 3', [n('luz', 'i')])]), solution: L([n('repeticion', 'i : 5', [n('luz', 'i * i')])]),
  text: '<p><b>Repetición</b> admite un número (<code>5</code>), una condición (<code>x &lt; 10</code>) o un contador (<code>i : 5</code>).</p><p>Cambia las inscripciones para mostrar los cuadrados del 1 al 5: <code>1 4 9 16 25</code>.</p>',
  check: m => { const r = probe(m); return r.error || r.out.join() === '1,4,9,16,25' || 'Debe mostrar 1, 4, 9, 16 y 25.'; } },
{ title: 'Tus propios hechizos', start: L([n('tierra', 'area(w, h)', [n('retorno', '0')]), n('luz', 'area(4, 5)')]), solution: L([n('tierra', 'area(w, h)', [n('retorno', 'w * h')]), n('luz', 'area(4, 5)')]),
  text: '<p><b>Tierra</b> crea un hechizo con nombre y datos. <b>Retorno</b> devuelve el resultado. <b>Enlace</b> lo invoca sin usar el resultado, o puedes llamarlo dentro de una inscripción.</p><p>Arregla el Retorno para que <code>area(4, 5)</code> dé <code>20</code>.</p>',
  check: m => { const r = probe(m); return r.error || (used(m, 'tierra') && r.out.join() === '20') || 'Debe mostrar 20.'; } },
{ title: 'El Latido del juego', start: L([n('agua', 'x = 0'), nr([520, 0], 'latido', '', [n('cristal', 'circulo(x, 240, 30, "oro")')])]), solution: L([n('agua', 'x = 0'), n('latido', '', [n('agua', 'x = x + 3'), n('cristal', 'circulo(x, 240, 30, "oro")')])]),
  text: '<p>Lo que está dentro de <b>Latido</b> se repite 60 veces por segundo, y la pantalla se limpia cada vez. <b>Cristal</b> dibuja en una pantalla de 640 × 480.</p><p>Lánzalo: verás un círculo quieto. Añade dentro del Latido un sello <b>Agua</b> con <code>x = x + 3</code> (a la izquierda del Cristal) para que se mueva.</p>',
  check: m => { const r = probe(m, [], 20); return r.error || (r.isGame && circleX(r.draws[19]) > circleX(r.draws[0])) || 'El círculo todavía no avanza hacia la derecha.'; } },
{ title: 'El teclado', start: L([n('agua', 'x = 320'), nr([560, 250], 'latido', '', [n('cristal', 'circulo(x, 240, 30, "azul")')])]),
  solution: L([n('agua', 'x = 320'), n('latido', '', [n('ojo', 'tecla("derecha")', [n('agua', 'x = x + 5')]), n('ojo', 'tecla("izquierda")', [n('agua', 'x = x - 5')]), n('cristal', 'circulo(x, 240, 30, "azul")')])]),
  text: '<p><code>tecla("derecha")</code> es verdad mientras la flecha está pulsada; <code>pulsada("espacio")</code>, solo en el instante de pulsarla.</p><p>Dentro del Latido, añade dos <b>Ojos</b> para mover el círculo con las flechas izquierda y derecha.</p>',
  check: m => { const a = probe(m, ['derecha'], 10), b = probe(m, ['izquierda'], 10), c = probe(m, [], 10);
    return a.error || b.error || (circleX(a.draws[9]) > 320 && circleX(b.draws[9]) < 320 && circleX(c.draws[9]) === 320) || 'El círculo debe moverse a ambos lados, y quedarse quieto sin teclas.'; } },
{ title: 'Tu primer juego', start: L([n('agua', 'x = 40; puntos = 0'), nr([420, 330], 'latido', '', [n('ojo', 'tecla("derecha")', [n('agua', 'x = x + 6')]), n('cristal', 'circulo(x, 240, 20, "azul"); circulo(500, 240, 14, "oro"); texto("Puntos: " + puntos, 16, 30)')])]),
  solution: L([n('agua', 'x = 40; puntos = 0'), n('latido', '', [n('ojo', 'tecla("derecha")', [n('agua', 'x = x + 6')]), n('ojo', 'distancia(x, 240, 500, 240) < 34', [n('fuego', 'puntos', null, [['columna', false]]), n('campana', '660, 90'), n('agua', 'x = 40')]), n('cristal', 'circulo(x, 240, 20, "azul"); circulo(500, 240, 14, "oro"); texto("Puntos: " + puntos, 16, 30)')])]),
  text: '<p>Falta la colisión. Dentro del Latido añade un <b>Ojo</b> con <code>distancia(x, 240, 500, 240) &lt; 34</code> y, dentro de él:</p><ul><li><b>Fuego</b> con <b>Columna</b> e inscripción <code>puntos</code> (suma 1).</li><li><b>Campana</b> con <code>660, 90</code> (tono y milisegundos).</li><li><b>Agua</b> con <code>x = 40</code>.</li></ul>',
  check: m => { const r = probe(m, ['derecha'], 200); return r.error || (r.vars.get('puntos') >= 2 && r.sounds.length >= 2) || 'Al tocar la moneda hay que sumar un punto, sonar y volver al inicio.'; } }
];
root.LESSONS = LESSONS;
})(typeof window !== 'undefined' ? window : globalThis);
