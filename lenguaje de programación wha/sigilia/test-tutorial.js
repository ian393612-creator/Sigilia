require('./web/tutorial.js');
module.exports = (S, check) => {
  LESSONS.forEach((l, i) => {
    const sol = l.check(S.analyze(l.solution())), start = l.check(S.analyze(l.start()));
    check('lección ' + (i + 1) + ' solución', sol === true, sol);
    check('lección ' + (i + 1) + ' no se cumple sola', start !== true);
  });
  console.log('tutorial:', LESSONS.length, 'lecciones comprobadas');
};
