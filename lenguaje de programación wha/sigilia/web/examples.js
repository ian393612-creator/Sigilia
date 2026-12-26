(function (root) {
'use strict';
const S = root.Sigilia;
const n = (s, t, k, signs) => ({ s, t, k, signs });
const L = nodes => () => S.layout(JSON.parse(JSON.stringify(nodes)));
root.SEAL = n;
root.EXAMPLES = {
  'Hola, atelier': L([n('luz', '"¡Hola, atelier!"')]),
  'Variables y enlaces': () => {
    const page = { strokes: [], texts: [] };
    const a = { s: 'agua', t: 'gotas = 7', x: 150, y: 220 }, b = { s: 'fuego', t: 'gotas, 6', signs: [['dispersion', false]], x: 420, y: 220 }, c = { s: 'luz', t: '"Gotas: " + gotas', x: 690, y: 220 };
    [a, b, c].forEach(o => S.makeSeal(page, o));
    page.strokes.push(S.linkStroke(a, b), S.linkStroke(b, c));
    return page;
  },
  'Cuenta atrás': L([n('agua', 'n = 5'), n('repeticion', 'n > 0', [n('luz', 'n'), n('fuego', 'n', null, [['columna', true]])]), n('luz', '"¡Magia!"')]),
  'Adivina el número': L([n('agua', 'secreto = azar(20); n = 0'), n('repeticion', 'n != secreto', [
    n('viento', 'n, "Número del 1 al 20"'), n('ojo', 'n < secreto', [n('luz', '"más"')]), n('ojo', 'n > secreto', [n('luz', '"menos"')])]), n('luz', '"¡Acertaste!"')]),
  'Hechizo con datos': L([n('tierra', 'doble(x)', [n('retorno', 'x * 2')]), n('repeticion', 'i : 5', [n('luz', '"doble de " + i + " = " + doble(i)')])]),
  'Juego: atrapa las gotas': L([
    n('agua', 'x = 280; gx = 100; gy = 0; puntos = 0; vidas = 3'),
    n('latido', '', [
      n('ojo', 'tecla("izquierda")', [n('fuego', 'x, 7', null, [['columna', true]])]),
      n('ojo', 'tecla("derecha")', [n('fuego', 'x, 7', null, [['columna', false]])]),
      n('agua', 'x = max(0, min(560, x)); gy = gy + 4 + puntos / 5'),
      n('ojo', 'choca(x, 430, 80, 20, gx, gy, 16, 16)', [n('fuego', 'puntos', null, [['columna', false]]), n('campana', '660, 90'), n('cristal', 'chispas(gx, gy, "agua")'), n('agua', 'gy = 0; gx = azar(20, 600)')]),
      n('ojo', 'gy > 480', [n('fuego', 'vidas', null, [['columna', true]]), n('campana', '150, 200'), n('agua', 'gy = 0; gx = azar(20, 600)')]),
      n('cristal', 'rect(x, 430, 80, 20, "oro"); circulo(gx + 8, gy + 8, 9, "azul")'),
      n('cristal', 'texto("Gotas: " + puntos + "   Vidas: " + vidas, 16, 30)'),
      n('ojo', 'vidas <= 0', [n('cristal', 'texto("Fin de la tinta", 200, 240, 34, "rojo")'), n('ocaso')])])]),
  'Juego: duelo de luces': L([
    n('agua', 'a = 200; b = 200; x = 320; y = 240; dx = 5; dy = 3; pa = 0; pb = 0'),
    n('latido', '', [
      n('ojo', 'tecla("w")', [n('agua', 'a = a - 6')]), n('ojo', 'tecla("s")', [n('agua', 'a = a + 6')]),
      n('ojo', 'tecla("arriba")', [n('agua', 'b = b - 6')]), n('ojo', 'tecla("abajo")', [n('agua', 'b = b + 6')]),
      n('agua', 'a = max(0, min(400, a)); b = max(0, min(400, b)); x = x + dx; y = y + dy'),
      n('ojo', 'y < 8 o y > 472', [n('agua', 'dy = -dy')]),
      n('ojo', '(dx < 0 y choca(x-8, y-8, 16, 16, 20, a, 14, 80)) o (dx > 0 y choca(x-8, y-8, 16, 16, 606, b, 14, 80))', [n('agua', 'dx = -dx * 1.05'), n('campana', '520, 60')]),
      n('ojo', 'x < 0', [n('fuego', 'pb', null, [['columna', false]]), n('agua', 'x = 320; dx = 5')]),
      n('ojo', 'x > 640', [n('fuego', 'pa', null, [['columna', false]]), n('agua', 'x = 320; dx = -5')]),
      n('cristal', 'rect(20, a, 14, 80, "rojo"); rect(606, b, 14, 80, "azul"); circulo(x, y, 8, "oro")'),
      n('cristal', 'texto(pa + "  :  " + pb, 285, 40, 28)')])]),
  'Juego: la serpiente de tinta': L([
    n('agua', 'xs = [8, 7, 6]; ys = [8, 8, 8]; dx = 1; dy = 0; fx = 20; fy = 8; t = 0'),
    n('latido', '', [
      n('ojo', 'tecla("arriba") y dy == 0', [n('agua', 'dx = 0; dy = -1')]), n('ojo', 'tecla("abajo") y dy == 0', [n('agua', 'dx = 0; dy = 1')]),
      n('ojo', 'tecla("izquierda") y dx == 0', [n('agua', 'dx = -1; dy = 0')]), n('ojo', 'tecla("derecha") y dx == 0', [n('agua', 'dx = 1; dy = 0')]),
      n('fuego', 't', null, [['columna', false]]),
      n('ojo', 't % 7 == 0', [n('enlace', 'avanzar()')]),
      n('cristal', 'circulo(fx*20+10, fy*20+10, 9, "rojo")'),
      n('repeticion', 'i : largo(xs)', [n('cristal', 'rect(xs[i]*20+1, ys[i]*20+1, 18, 18, "verde")')]),
      n('cristal', 'texto("Longitud: " + largo(xs), 12, 24)')]),
    n('tierra', 'avanzar()', [
      n('agua', 'x = xs[1] + dx; y = ys[1] + dy'),
      n('ojo', 'x < 0 o x > 31 o y < 0 o y > 23 o mordida(x, y)', [n('campana', '120, 400'), n('luz', '"La tinta se derramó. Longitud: " + largo(xs)'), n('ocaso')]),
      n('agua', 'xs = [x] + xs; ys = [y] + ys'),
      n('ojo', 'x == fx y y == fy', [n('campana', '700, 80'), n('agua', 'fx = azar(0, 31); fy = azar(0, 23)')]),
      n('luna', '', [n('agua', 'xs = quitar(xs, largo(xs)); ys = quitar(ys, largo(ys))')])]),
    n('tierra', 'mordida(x, y)', [
      n('repeticion', 'k : largo(xs)', [n('ojo', 'xs[k] == x y ys[k] == y', [n('retorno', 'verdad')])]),
      n('retorno', 'falso')])])
};
})(typeof window !== 'undefined' ? window : globalThis);
