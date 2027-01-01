// What is taught. No screen code here, so lessons can change without touching games.
(function () {
  const LK = (globalThis.LK = globalThis.LK || {});

  // op:       'add' (a + b = ?), 'missing' (a + ? = total), 'subtract' (total - b = ?)
  // pictures: true = handle the objects first; false = numbers first, objects as a hint
  const tracks = {
    addition: {
      title: 'Adding and taking away',
      levels: [
        { name: 'Add to 5 with train cars', op: 'add', min: 2, max: 5, pictures: true },
        { name: 'Add to 10 with train cars', op: 'add', min: 5, max: 10, pictures: true },
        { name: 'Add to 10 with numbers', op: 'add', min: 3, max: 10, pictures: false },
        { name: 'Find the missing number, to 10', op: 'missing', min: 3, max: 10, pictures: true },
        { name: 'Take away, to 10', op: 'subtract', min: 3, max: 10, pictures: true },
        { name: 'Add to 20 with numbers', op: 'add', min: 11, max: 20, pictures: false },
      ],
    },
  };

  const randInt = (lo, hi, rng) => lo + Math.floor(rng() * (hi - lo + 1));

  // Every problem is two parts (a, b, each at least 1) and a total.
  function makeProblem(level, previous, rng = Math.random) {
    let p;
    do {
      const total = randInt(level.min, level.max, rng);
      const a = randInt(1, total - 1, rng);
      p = { op: level.op, pictures: level.pictures, a, b: total - a, total };
    } while (previous && previous.a === p.a && previous.b === p.b);
    p.answer = { add: p.total, missing: p.b, subtract: p.a }[p.op];
    return p;
  }

  // The answer plus two near misses, in order like a number line.
  function makeChoices(answer, rng = Math.random) {
    const first = Math.max(0, answer - randInt(0, 2, rng));
    return [first, first + 1, first + 2];
  }

  function nextLevel(index, firstTries, levelCount) {
    if (firstTries >= 4) return Math.min(index + 1, levelCount - 1);
    if (firstTries <= 1) return Math.max(index - 1, 0);
    return index;
  }

  LK.skills = { tracks, makeProblem, makeChoices, nextLevel };
})();
