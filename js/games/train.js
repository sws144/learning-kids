// Train Builder: hook train cars together to add, unhook them to take away.
(function () {
  const LK = globalThis.LK;
  const { el } = LK;
  const cars = (n) => `${n} ${n === 1 ? 'car' : 'cars'}`;

  const ENGINE = `<svg viewBox="0 0 150 110" aria-hidden="true">
    <rect x="8" y="12" width="58" height="12" rx="5" fill="#1f3a5f"/>
    <rect x="14" y="20" width="46" height="62" fill="#2f9e5b"/>
    <rect x="23" y="30" width="28" height="24" rx="4" fill="#d9f1ff"/>
    <rect x="56" y="42" width="78" height="40" rx="14" fill="#37b96c"/>
    <path d="M104 44V20h-7V12h28v8h-7v24z" fill="#1f3a5f"/>
    <circle cx="134" cy="58" r="7" fill="#ffd84d"/>
    <path d="M126 82h12l10 16h-22z" fill="#1f3a5f"/>
    <rect x="8" y="78" width="122" height="9" fill="#1f3a5f"/>
    <g fill="#33415c" stroke="#aab6c8" stroke-width="5">
      <circle cx="32" cy="92" r="14"/><circle cx="74" cy="95" r="11"/><circle cx="106" cy="95" r="11"/></g></svg>`;

  const carArt = (main, dark) => `<svg viewBox="0 0 100 110" aria-hidden="true">
    <rect x="0" y="78" width="100" height="7" fill="#33415c"/>
    <rect x="7" y="34" width="86" height="48" rx="7" fill="${main}"/>
    <path d="M28 40v36M50 40v36M72 40v36" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>
    <rect x="4" y="30" width="92" height="9" rx="4" fill="${dark}"/>
    <g fill="#33415c" stroke="#aab6c8" stroke-width="5">
      <circle cx="27" cy="95" r="11"/><circle cx="73" cy="95" r="11"/></g></svg>`;
  const ART = { first: carArt('#ff8a3d', '#c9540c'), second: carArt('#4d8dff', '#1c55bd') };

  function makeCar(group) {
    const car = el('button', `car ${group}`);
    car.innerHTML = ART[group];
    car.setAttribute('aria-label', 'Train car');
    return car;
  }

  // Tap, keyboard, or drag onto the target all do the same thing.
  function movable(car, target, action) {
    let start = null;
    let dragged = false;
    const settle = () => {
      start = null;
      car.style.transform = '';
      car.classList.remove('dragging');
    };
    car.onpointerdown = (e) => {
      if (car.disabled) return;
      start = { x: e.clientX, y: e.clientY };
      dragged = false;
      car.setPointerCapture(e.pointerId);
    };
    car.onpointermove = (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!dragged && Math.hypot(dx, dy) < 12) return;
      dragged = true;
      car.classList.add('dragging');
      car.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    car.onpointerup = (e) => {
      if (!start) return;
      settle();
      if (!dragged) return; // the click event handles plain taps
      setTimeout(() => { dragged = false; }, 0);
      const box = target.getBoundingClientRect();
      if (e.clientY > box.top - 40 && e.clientY < box.bottom + 40) action(car);
    };
    car.onpointercancel = settle;
    car.onclick = () => { if (!dragged) action(car); };
  }

  async function play(p, ctx) {
    // ---------- scene ----------
    const sum = el('div', 'sum');
    const scene = el('div', 'scene');
    const yard = el('div', 'yard');
    const track = el('div', 'track');
    const train = el('div', 'train');
    const answers = el('div', 'answers');
    const engine = el('div', 'engine');
    engine.innerHTML = ENGINE;
    train.append(engine);
    track.append(train);
    scene.append(yard, track);
    ctx.stage.append(sum, scene, answers);
    scene.style.setProperty('--slots', p.total + 1.5);

    const showSum = (solved) => {
      const part = (n, cls) => el('span', cls, n);
      const unknown = part(solved ? p.answer : '?', solved ? 'found' : 'unknown');
      const rows = {
        add: [part(p.a, 'first'), '+', part(p.b, 'second'), '=', unknown],
        missing: [part(p.a, 'first'), '+', unknown, '=', part(p.total)],
        subtract: [part(p.total), '−', part(p.b, 'second'), '=', unknown],
      };
      sum.replaceChildren(...rows[p.op]);
    };
    showSum(false);

    // The engine faces right, so each new car joins at the left end.
    const attach = (car) => { car.disabled = true; train.prepend(car); };
    const attachAll = (group, n) => { for (let i = 0; i < n; i++) attach(makeCar(group)); };
    const onTrain = (selector) => [...train.querySelectorAll(selector)].reverse();

    async function countAloud(items) {
      for (let i = 0; i < items.length; i++) {
        const tag = el('span', 'count', i + 1);
        items[i].append(tag);
        items[i].classList.add('counted');
        await ctx.say(String(i + 1));
      }
      await ctx.wait(500);
      for (const item of items) {
        item.classList.remove('counted');
        item.querySelector('.count').remove();
      }
    }

    // Move n cars one tap at a time, counting each one.
    const moveCars = (items, target, onMove) => new Promise((done) => {
      let moved = 0;
      for (const car of items) {
        movable(car, target, () => {
          if (car.disabled) return;
          car.disabled = true;
          moved++;
          onMove(car);
          LK.sound.clunk();
          const spoken = ctx.say(String(moved));
          // Leaving mid-count rejects; the unfinished promise is simply dropped.
          spoken.then(() => { if (moved === items.length && car === last) done(); }, () => {});
          last = car;
        });
      }
      let last;
    });

    // ---------- set up each kind of problem ----------
    let question;
    let showHint; // puts countable things on screen and returns them

    if (p.op === 'add') {
      const groupA = Array.from({ length: p.a }, () => makeCar('first'));
      const groupB = Array.from({ length: p.b }, () => makeCar('second'));
      showHint = () => onTrain('.car');
      if (p.pictures) {
        const boxA = el('div', 'group');
        const boxB = el('div', 'group');
        boxA.append(...groupA);
        boxB.append(...groupB);
        yard.append(boxA, boxB);
        const allMoved = moveCars([...groupA, ...groupB], track, (car) => {
          attach(car);
          // Keep the two colors together whatever order they were tapped in.
          train.prepend(...onTrain('.car.second').reverse());
        });
        ctx.ask(`${cars(p.a)}, and ${p.b} more. Hook them all to the train!`).catch(() => {});
        await allMoved;
        question = 'How many cars altogether?';
      } else {
        question = `What is ${p.a} plus ${p.b}?`;
        showHint = () => {
          if (!onTrain('.car').length) {
            attachAll('first', p.a);
            attachAll('second', p.b);
          }
          return onTrain('.car');
        };
      }
    } else if (p.op === 'missing') {
      attachAll('first', p.a);
      for (let i = 0; i < p.b; i++) train.prepend(el('div', 'car slot'));
      question = `This train needs ${cars(p.total)}. It has ${p.a}. How many more does it need?`;
      showHint = () => onTrain('.slot');
    } else {
      attachAll('first', p.a);
      const leaving = Array.from({ length: p.b }, () => makeCar('second'));
      train.prepend(...leaving);
      const allMoved = moveCars(leaving, yard, (car) => yard.append(car));
      ctx.ask(`The train has ${cars(p.total)}. Take away the ${p.b} blue ${p.b === 1 ? 'one' : 'ones'}!`)
        .catch(() => {});
      await allMoved;
      question = 'How many cars are left on the train?';
      showHint = () => onTrain('.car');
    }

    // ---------- answer ----------
    let firstTry = true;
    const solved = new Promise((done) => {
      let busy = false;
      const guard = (work) => async (...args) => {
        if (busy) return;
        busy = true;
        answers.classList.add('busy');
        try { await work(...args); } catch { return; /* went home */ }
        busy = false;
        answers.classList.remove('busy');
      };
      const help = async () => {
        await ctx.say("Let's count together!");
        await countAloud(showHint());
        await ctx.say('So, how many?');
      };
      LK.showChoices(answers, LK.skills.makeChoices(p.answer), guard(async (n, button) => {
        if (n === p.answer) {
          button.classList.add('right');
          done();
          await new Promise(() => {}); // stay busy: this question is over
        }
        firstTry = false;
        button.disabled = true;
        await help();
      }));
      const hint = el('button', 'hint', '💡');
      hint.setAttribute('aria-label', 'Help me count');
      hint.onclick = guard(help);
      answers.append(hint);
    });
    ctx.ask(question).catch(() => {});
    await solved;

    // ---------- celebrate ----------
    showSum(true);
    if (p.op === 'missing') {
      train.querySelectorAll('.slot').forEach((slot) => slot.remove());
      attachAll('second', p.b);
    } else {
      showHint();
    }
    LK.sound.yay();
    await ctx.say({
      add: `Yes! ${p.a} and ${p.b} makes ${p.total}!`,
      missing: `Yes! ${p.a} and ${p.b} makes ${p.total}!`,
      subtract: `Yes! ${p.total} take away ${p.b} leaves ${p.a}!`,
    }[p.op]);
    LK.sound.whistle();
    train.classList.add('depart');
    await ctx.wait(1700);
    return firstTry;
  }

  LK.registerGame({ id: 'train', title: 'Train Builder', icon: '🚂', track: 'addition', play });
})();
