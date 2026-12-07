# G1308: Galleon Pantograph

A complete, dependency-free HTML5 Canvas action-puzzle set in the flooded hold of a sunken galleon.

You are the salvage crew's last steady hand. A brass pantograph links your tiny tracing table to a giant engraving wall, scaling every movement. Rotate the mirror gates by exactly 45°, follow the captain's blueprints, and finish the plates before cannon-ballast pressure floods the deck.

![No external assets](https://img.shields.io/badge/assets-none-6df3e4) ![Dependencies](https://img.shields.io/badge/dependencies-0-c9973f) ![Tests](https://img.shields.io/badge/tests-49_passing-8be28b)

## Run it

Requires Node.js 18 or newer. There is no install step and no build step.

```bash
npm start
```

Open <http://localhost:8080>.

```bash
npm test
```

Runs the unit suite with the built-in `node:test` runner.

## Controls

| Input | Action |
| --- | --- |
| Drag the glowing brass tracer | Move the stylus; ink is captured while the mirror gate is open |
| Click / tap a mirror switch | Rotate that gate exactly 45° |
| Arrow keys | Nudge the active tracer; hold to keep moving |
| Shift + arrow keys | Fine nudge |
| Space | Toggle the pen at the blueprint start point |
| P or Esc | Pause / resume |
| R | Restart the current deck |
| M | Mute or unmute synthesized audio |
| Enter | Confirm the primary action on menus and result screens |

Touch is supported end to end: tap switches, drag tracers, and use the full-size menu and result buttons. Portrait play is letterboxed; the game recommends landscape for the larger stage.

## How the hold works

### Pantograph

Every lane has a fixed anchor `O` and a scale ratio. The projected stylus is:

```
D = O + ratio * (T - O)
```

The wall plate, linkage rails, and scaled ink are all derived from that single transform, so the miniature blueprint and the giant engraving always agree.

### Mirror gates

Each gate has eight states, 0°–315° in 45° steps. Only odd 45° steps (45°, 135°, 225°, 315°) are diagonal enough to pass the projection. Blocked gates spill the beam and never record ink. Level 2 starts both gates in blocked states on purpose.

### Tracing and accuracy

Ink is sampled in blueprint space. Two independent measurements decide whether a plate is finished:

- **Coverage** — the share of blueprint samples within the 12 px tolerance of your drawn stroke.
- **Precision** — the share of your drawn points within 12 px of the blueprint.

A plate completes at **85% coverage and 56% precision**, so a fast scribble cannot pass. Live accuracy is `0.65 × coverage + 0.35 × precision`. Grades run from S down to C.

### Ballast, pressure and tide

Warning lights precede every cannon shot. A rolling iron ball that touches the tracer stuns it for 1.15 s, adds 9% pressure, and ends the current stroke. Pressure rises while the ballast is live; each completed plate vents a chunk of it. The run is lost at 100% pressure or when the tide clock reaches zero.

- **Deck I** — ballast is locked until you start drawing, then cycles.
- **Deck II** — ballast is live after 3.5 s, with twice the lanes to watch.

### Scoring

Each completed plate awards:

```
round(1500 × accuracy) + 250 completion + 300 untouched
```

The tide bonus adds 6 points per remaining second when the final plate of a deck is finished. Score carries between decks in a run; retrying a deck restores the score you entered it with. Best score, highest unlocked deck, cleared decks, and mute state persist in `localStorage` under the `g1308.*` keys.

## Decks

1. **The Measured Hold** — one sigil, one gate, and a delayed ballast cycle. Teaches the linkage, the 45° switch, and the tide.
2. **The Split Lanes** — port and starboard tables, two independent gates and switches, split wall plates, and faster iron across both lanes.

## Project layout

```
index.html          HUD, menu, briefing, pause, how-to and result screens
css/style.css       Brass-and-deep-sea visual system and responsive rules
js/main.js          Boot, resize/orientation handling, requestAnimationFrame loop
js/game.js          State machine, scoring, input actions, hazards, persistence
js/config.js        Design size, trace/scoring tuning, storage keys, palette
js/pantograph.js    Forward/inverse scaling and anchor solving
js/mirrors.js       Eight-step mirror gate and 45° alignment rules
js/tracing.js       Stroke capture, coverage/precision evaluation, grading
js/ballast.js       Per-lane ballast scheduler, rolling balls, flood line
js/levels.js        Blueprint paths, procedural lane materialization, layouts
js/renderer.js      Canvas rendering of wall plates, ink, linkage and hazards
js/scenery.js       Cached procedural galleon hold, tables, rails and rigging
js/hud.js           DOM HUD, target chips, screens, banners and toasts
js/input.js         Pointer/touch/keyboard routing with design-space mapping
js/audio.js         Synthesized WebAudio ambience, cannon, switches and stings
js/particles.js     Ambient bubbles, motes, and spark bursts
server.js           Dependency-free static server with path traversal protection
tests/              Unit tests for geometry, tracing, hazards and levels
```

### Rendering and scaling

The game draws into a fixed 1600×900 design space and letterboxes it into the viewport with device-pixel-ratio-aware backing stores. Static galleon scenery is painted once into a cached layer; dynamic brass, ink, mirrors, ballast and water are drawn per frame. Gameplay uses a capped delta time, so frame hitches do not teleport the iron or break the tide clock.

### Assets and audio

There are no image, font, or sound files. The galleon, parchment, brass and lighting are procedural Canvas art; audio is synthesized at runtime with WebAudio oscillators and noise. Fonts are the platform's serif and monospace faces.

## Testing

`npm test` covers the pantograph transform, all eight mirror states, trace scoring boundaries (including the 85% cutoff and anti-scribble precision), ballast warning/launch/collision/reset behavior, level geometry, and full-plate solvability for every lane.

A browser QA pass additionally exercised both decks end to end with real mouse and touch input in headless Chrome, verified win/loss/restart flows, and checked 1600×900, 390×844 and 844×390 layouts. Details and results are in [TEST_REPORT.md](TEST_REPORT.md).

## Browser support

Modern Chrome, Edge, Firefox, and Safari with ES modules, Canvas 2D, Pointer Events, and WebAudio. The game degrades visually if WebAudio is unavailable; gameplay does not depend on sound.
