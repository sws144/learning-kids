// Home screen, garage, end of round, and grown-ups' settings.
(function () {
  const LK = globalThis.LK;
  const { el } = LK;
  const app = document.getElementById('app');

  // One is won per round, in this order.
  const VEHICLES = [
    ['🚗', 'red car'], ['🚌', 'bus'], ['🚒', 'fire truck'], ['🚜', 'tractor'], ['🚓', 'police car'],
    ['🚁', 'helicopter'], ['🚑', 'ambulance'], ['🏎️', 'race car'], ['🚚', 'delivery truck'],
    ['⛵', 'sailboat'], ['🛵', 'scooter'], ['✈️', 'airplane'], ['🚕', 'taxi'], ['🚛', 'big truck'],
    ['🚤', 'speedboat'], ['🏍️', 'motorcycle'], ['🚐', 'van'], ['🚲', 'bicycle'], ['🚢', 'ship'],
    ['🚀', 'rocket'],
  ];

  function home() {
    LK.leaveRound();
    const screen = el('section', 'home');
    const top = el('header', 'bar');
    const settings = el('button', 'plain', 'Grown-ups');
    settings.onclick = openSettings;
    top.append(el('h1', '', 'Vehicle Math'), settings);

    const games = el('div', 'games');
    for (const game of LK.games) {
      const card = el('button', 'game-card');
      card.append(el('span', 'big-icon', game.icon), el('span', '', game.title));
      card.onclick = () => start(game);
      games.append(card);
    }

    const garage = el('div', 'garage');
    VEHICLES.forEach(([icon, name], i) => {
      const won = i < LK.save.vehicles;
      const bay = el('button', won ? 'bay' : 'bay empty', won ? icon : '');
      bay.disabled = !won;
      bay.setAttribute('aria-label', won ? name : 'Empty parking spot');
      bay.onclick = () => LK.speak(name);
      garage.append(bay);
    });
    screen.append(top, games, el('h2', '', 'My garage'), garage);
    app.replaceChildren(screen);
  }

  function start(game) {
    LK.playRound(game, {
      onHome: home,
      onFinish: ({ leveledUp }) => finish(game, leveledUp),
    });
  }

  function finish(game, leveledUp) {
    const vehicle = VEHICLES[LK.save.vehicles - 1];
    const [icon, name] = vehicle || ['⭐', ''];
    const message = vehicle ? `You won ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}!` : 'You did it!';
    const screen = el('section', 'finish');
    const buttons = el('div', 'finish-buttons');
    const more = el('button', 'primary', 'Play again');
    more.onclick = () => start(game);
    const back = el('button', 'plain', 'My garage');
    back.onclick = home;
    buttons.append(more, back);
    screen.append(el('div', 'prize', icon), el('h1', '', message));
    if (leveledUp) screen.append(el('p', 'level-up', 'Next time: a new challenge!'));
    screen.append(buttons);
    app.replaceChildren(screen);
    LK.sound.yay();
    LK.speak(message + (leveledUp ? ' Next time, a new challenge!' : ''));
  }

  // ---------- settings ----------
  const dialog = document.getElementById('settings');
  const voice = document.getElementById('voice');
  function openSettings() {
    LK.hush();
    voice.checked = LK.save.voice;
    const box = document.getElementById('level-settings');
    box.replaceChildren(...Object.entries(LK.skills.tracks).map(([id, track]) => {
      const label = el('label', 'level', track.title);
      const select = el('select');
      track.levels.forEach((level, i) => select.add(new Option(`${i + 1}. ${level.name}`, i)));
      select.value = LK.levelIndex(id);
      select.onchange = () => { LK.save.levels[id] = Number(select.value); LK.store(); };
      label.append(select);
      return label;
    }));
    dialog.showModal();
  }
  voice.onchange = () => { LK.save.voice = voice.checked; LK.store(); };
  document.getElementById('reset').onclick = () => {
    if (!confirm('Erase all levels and garage vehicles?')) return;
    LK.resetSave();
    dialog.close();
    home();
  };

  // Offline copy, for when the app is opened from a website rather than as a file.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  home();
})();
