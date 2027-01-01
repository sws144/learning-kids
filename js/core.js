// Shared by every game: saving, voice, sounds, and the 5-question round.
(function () {
  const LK = globalThis.LK;
  const ROUND_LENGTH = 5;
  const SAVE_KEY = 'learning-kids-v1';

  LK.games = [];
  LK.registerGame = (game) => LK.games.push(game);

  // ---------- small DOM helper ----------
  const el = (LK.el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    if (tag === 'button') node.type = 'button';
    return node;
  });
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  // ---------- saved progress ----------
  const blank = () => ({ voice: true, levels: {}, vehicles: 0 });
  LK.save = blank();
  try {
    Object.assign(LK.save, JSON.parse(localStorage.getItem(SAVE_KEY)) || {});
  } catch { /* storage blocked or damaged: start fresh */ }
  LK.store = () => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(LK.save)); } catch { /* play on unsaved */ }
  };
  LK.resetSave = () => { LK.save = blank(); LK.store(); };
  LK.levelIndex = (track) =>
    Math.min(LK.save.levels[track] || 0, LK.skills.tracks[track].levels.length - 1);

  // ---------- voice ----------
  const synth = globalThis.speechSynthesis;
  function pickVoice() {
    const english = synth.getVoices().filter((v) => v.lang.startsWith('en'));
    return english.find((v) => /natural/i.test(v.name) && v.localService)
      || english.find((v) => v.localService) || english[0];
  }
  LK.hush = () => synth && synth.cancel();
  // Resolves when finished. Always resolves, even if the browser has no voice.
  LK.speak = (text) => {
    if (!synth || !LK.save.voice) return wait(350 + text.length * 25);
    synth.cancel();
    return new Promise((done) => {
      const words = (LK.currentWords = new SpeechSynthesisUtterance(text));
      const voice = pickVoice();
      if (voice) words.voice = voice;
      words.lang = 'en-US';
      words.rate = 0.9;
      words.pitch = 1.1;
      words.onend = words.onerror = done;
      setTimeout(done, 1500 + text.length * 110);
      synth.speak(words);
    });
  };

  // ---------- sounds, made on the fly so there are no audio files ----------
  let audio;
  function tone(freq, start, length, type = 'sine', volume = 0.12) {
    try {
      audio = audio || new AudioContext();
      if (audio.state === 'suspended') audio.resume();
      const t = audio.currentTime + start;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(volume, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + length);
    } catch { /* sound is optional */ }
  }
  LK.sound = {
    clunk() { tone(180, 0, 0.12, 'triangle', 0.25); tone(120, 0.05, 0.12, 'triangle', 0.25); },
    yay() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.3)); },
    whistle() {
      for (const [start, length] of [[0, 0.25], [0.35, 0.7]])
        [440, 554, 659].forEach((f) => tone(f, start, length, 'triangle', 0.08));
    },
  };

  // ---------- answer buttons ----------
  // Calls onPick(number, button) for each tap. Number keys work too.
  LK.showChoices = (box, numbers, onPick) => {
    box.replaceChildren(...numbers.map((n) => {
      const button = el('button', 'choice', n);
      button.onclick = () => onPick(n, button);
      return button;
    }));
  };
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || !/^\d$/.test(e.key)) return;
    const match = [...document.querySelectorAll('.choice')].find((b) => b.textContent === e.key);
    if (match) match.click();
  });

  // ---------- running a round ----------
  let session = 0;
  class Left extends Error {}
  LK.leaveRound = () => { session++; LK.hush(); };

  // A game supplies play(problem, ctx), which resolves to true if the first try was right.
  LK.playRound = async (game, { onHome, onFinish }) => {
    LK.leaveRound();
    const mine = session;
    const check = () => { if (mine !== session) throw new Left(); };

    const screen = el('section', 'game');
    const bar = el('header', 'bar');
    const home = el('button', 'round', '🏠');
    home.setAttribute('aria-label', 'Home');
    home.onclick = onHome;
    const dots = el('div', 'dots');
    for (let i = 0; i < ROUND_LENGTH; i++) dots.append(el('span', 'dot'));
    const again = el('button', 'round', '🔊');
    again.setAttribute('aria-label', 'Say it again');
    const stage = el('div', 'stage');
    bar.append(home, dots, again);
    screen.append(bar, stage);
    document.getElementById('app').replaceChildren(screen);

    let prompt = '';
    again.onclick = () => LK.speak(prompt);
    const ctx = {
      stage,
      // These stop the game quietly if the child has gone back home.
      say: async (text) => { check(); await LK.speak(text); check(); },
      ask: (text) => { check(); prompt = text; return ctx.say(text); },
      wait: async (ms) => { await wait(ms); check(); },
    };

    const trackId = game.track;
    const levels = LK.skills.tracks[trackId].levels;
    const index = LK.levelIndex(trackId);
    try {
      let firstTries = 0;
      let problem;
      for (let i = 0; i < ROUND_LENGTH; i++) {
        problem = LK.skills.makeProblem(levels[index], problem);
        dots.children[i].classList.add('now');
        stage.replaceChildren();
        if (await game.play(problem, ctx)) firstTries++;
        check();
        dots.children[i].className = 'dot done';
      }
      const next = LK.skills.nextLevel(index, firstTries, levels.length);
      LK.save.levels[trackId] = next;
      LK.save.vehicles++;
      LK.store();
      onFinish({ leveledUp: next > index });
    } catch (error) {
      if (!(error instanceof Left)) throw error;
    }
  };
})();
