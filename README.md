# Vehicle Math

A learning game for ages 3 to 5 and up. Open `index.html` in a browser to play. Nothing to install.

## How it grows

| To add | Change |
|---|---|
| A harder level | Add a line to `levels` in `js/skills.js` |
| A new subject | Add a track in `js/skills.js` |
| A new kind of problem | Add its `op` to `makeProblem` in `js/skills.js`, and teach the games to show it |
| A new game | Add a file in `js/games/`, call `LK.registerGame`, and list it in `index.html` and `sw.js` |
| A new prize | Add to `VEHICLES` in `js/main.js` |

A game supplies `{ id, title, icon, track, play(problem, ctx) }`. `play` shows one problem in
`ctx.stage` and resolves to `true` if the first try was right. Rounds, levels, saving, voice and
prizes are handled in `js/core.js` and `js/main.js`.

Progress is saved in the browser, so each browser or device has its own.

## On a tablet, offline

Put this folder on any `https://` web host and open it once on the tablet while online. Then:

- iPad: in Safari, Share, then Add to Home Screen
- Android: in Chrome, menu, then Install app or Add to Home screen

Open it once from the new icon while still online, then test it in airplane mode before a trip.

## Tests

`node --test tests/`
