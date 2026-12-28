# Starmoot

A turn-based space strategy game for one player against computer empires. Settle worlds, research, negotiate, and command fleets on a 3D grid.

**Play: https://ubercooper.github.io/starmoot/**

It runs in the browser, can be installed to a phone's Home Screen or a computer, and plays offline after the first visit. Games are saved in the browser you play in. Use *Save to a file* in the menu to keep a copy or move a game to another device.

## Working on it

Plain HTML, CSS and JavaScript with no build step. Serve the folder with any web server, for example `python3 -m http.server`.

- After any change to the game, run `node tools/stamp.js`. It updates the file list in `sw.js`, and without that, people who already have the game keep the old version.
- The encyclopedia is in `encyclopedia.js`. Most names and figures come from `data.js`, but the rules are described in words, so update the entry when a rule changes. `node tools/check-encyclopedia.js` finds missing entries and dead links.
- `node sim.js 100 260` plays computer-only games to check balance. `node tacsim.js 150` compares tactical battles with automatic ones.
- Icons are drawn from `tools/icon.svg`. The music is made by `tools/compose.py`.

## Other people's work included here

- [three.js](https://threejs.org) r128, MIT License (`three.min.js`)
- [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk), SIL Open Font License 1.1 (`fonts/`)
