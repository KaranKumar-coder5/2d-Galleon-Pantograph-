# Test report — G1308: Galleon Pantograph

**Date:** 2026-12-07
**Build:** 21-commit `main` working tree
**Runtime:** Node.js 22.23.1 (unit tests), Chrome 158 headless (browser QA)
**Viewports:** 1600 × 900 desktop, 390 × 844 touch portrait, 844 × 390 touch landscape

## Summary

| Area | Result |
| --- | --- |
| Syntax check, all browser modules | Pass |
| Unit suite (`npm test`) | **49 / 49 pass** |
| Level 1 solvable with real mouse input | Pass |
| Level 2 solvable with both targets, real mouse input | Pass |
| All 8 mirror states and 45° step size | Pass |
| Blocked mirror records no ink | Pass |
| Ballast warning, launch, collision, stun, reset | Pass |
| Tide loss, pressure loss, restart reset | Pass |
| Pause / resume / mute / keyboard | Pass |
| Progression persistence (`localStorage`) | Pass |
| Touch switch, touch tracing, mobile layouts | Pass |
| Console exceptions / errors | None |

No user-visible runtime errors or console exceptions were observed in the final QA pass. The only earlier console entries were `favicon.ico` 404s, resolved by adding an inline SVG favicon.

## Automated unit tests

Command: `npm test` (Node's built-in test runner, no dependencies).

```
tests 49
pass 49
fail 0
duration ≈ 178 ms
```

| Suite | Tests | Coverage |
| --- | --- | --- |
| `tests/pantograph.test.js` | 6 | Forward map, inverse round-trip, polyline mapping, anchor/stylus distance, invalid geometry, solved anchors |
| `tests/mirrors.test.js` | 7 | Normalisation, eight exact 45° toggles, odd-step alignment, wrapped step index, initial blocked gates, reset, flash decay |
| `tests/tracing.test.js` | 11 | Perfect trace, partial coverage, exact 85% boundary, one sample short, scribbles, stray ink precision, tolerance band, sample spacing, end/lock, constructor guard, grade thresholds |
| `tests/ballast.test.js` | 9 | Idle lane, start delay → warning, immediate activation, rolling speed/spin, single hit, protected handles, off-rail cleanup, reset, flood line |
| `tests/levels.test.js` | 16 | Deck roster, invalid index, per-lane geometry and scaling, table/wall containment, initially blocked gates, full-plate solvability, distinct Level 2 lanes, wall containment edges |

The level suite traces every authored blueprint end to end through `TraceSession`; every lane reaches ≥99% coverage and precision and satisfies the completion rule.

## Browser QA — desktop (1600 × 900)

### Level 1 — The Measured Hold

- Started from the menu → briefing → begin flow entirely through real DOM clicks.
- Dragged the tracer while the mirror read `0° BLOCKED`: coverage stayed **0%**, confirming blocked gates record no ink; the tutorial toast appeared correctly.
- Clicked the brass switch at design `(766, 606)`: gate became `45° OPEN`.
- Dragged the full blueprint with synthesized mouse events: the plate completed, **86.3% coverage / 100% precision**, **0 iron hits**.
- Win transition fired after the 1.9 s finish timer: result title “Engraved”, score **2,516**, tide left **1:40**, deck II unlocked, storage updated.

### Level 2 — The Split Lanes

- “Next deck” opened the Level 2 briefing and began the level.
- Both gates started blocked at 90° / 270°, exactly as authored.
- Real clicks on both switches produced 135° / 315°, both open.
- Real drags completed port and starboard plates: **85.9% / 85.5% coverage**, **100% precision each**, **0 hits**.
- Result screen: “The hold is yours”, two target summaries, score **7,141**, both decks marked cleared, `g1308.best` and `g1308.cleared` persisted.
- Automated pointer moves coalesce inside the browser, so these 85–86% figures are a conservative floor; slower human strokes follow the blueprint more densely.

### Mirror state sweep

Toggling the same gate nine times produced exactly:

```
0° BLOCKED → 45° OPEN → 90° BLOCKED → 135° OPEN →
180° BLOCKED → 225° OPEN → 270° BLOCKED → 315° OPEN → 0° BLOCKED
```

### Hazards, loss and reset

- Injected iron at the tracer position: one `hit` event, stun **1.15 s**, pressure **+9%**, hit counter **1**, active drag cleared.
- Forced tide to zero: state `lost`, title “The tide wins”, next-deck button hidden.
- Forced pressure to 100% with ballast live: state `lost`, title “Ballast crushed the deck”.
- Restart from the loss screen: state `playing`, mirror back to 0°, gate blocked, timer 110 s, pressure 0, score reset to the deck entry value, handle back at the blueprint start, pen up, ballast idle, all screens hidden.

### Pause, keyboard and audio state

- Pause button opened the pause panel; Resume returned to play with no leftover overlay.
- Arrow nudge, P/Escape pause-resume, R restart, M mute, and Space pen rules all executed through the real key handlers. Space with a blocked gate was refused; Space with an open gate at the start point lowered the pen.
- Mute toggled the WebAudio engine and persisted `g1308.muted`. Audio was not audibly judged because headless Chrome was launched with audio muted.

## Browser QA — mobile and touch

Emulated 390 × 844 portrait and 844 × 390 landscape with touch enabled.

- Menu, briefing, gameplay, target chips, toast, pressure gauge and both result screens fit with **no horizontal or vertical page overflow**.
- Both-deck result panel measured 374 × 576 px inside a 390 × 844 viewport; all buttons and target summaries remained visible.
- Portrait rotate hint: hidden on menu/briefing/result screens, shown only during play, positioned at y=150 with the pressure gauge at y=804 — overlap check **false**.
- Touch switch: tapping **90 design px** away from the switch centre still toggled the gate to 45° OPEN, validating the enlarged touch radius.
- Touch tracer drag engaged the pantograph and recorded ink; the sampled run reached 71.7% coverage before an iron ball interrupted the stroke (hit count 1), which is the intended hazard behavior.
- Landscape gives the full 844 × 390 stage with the same HUD and no overflow.

## Visual checks

Screenshots were captured for: menu (fresh and cleared), Level 1 briefing, Level 1 blocked start, blocked drag, mirror open, live tracing, Level 1 result, Level 2 briefing, Level 2 play, Level 2 result, pause overlay, mobile menu/briefing/play, mobile touch trace, and mobile portrait/landscape results.

The final visual pass showed:

- Blueprint and wall target remain clearly readable; live ink overlays the target in a brighter stroke with a live coverage readout.
- The linkage, ratio plaque, mirror glass angle, block/open labels, switch affordance and ballast warnings are legible at desktop and landscape sizes.
- Portrait is intentionally letterboxed because the design space is 16:9; the in-game hint recommends landscape.

Screenshots were produced as temporary QA artifacts and are not committed to the repository.

## Known limitations

- The environment's in-app Browser surface was unavailable, so visual QA used headless Chrome rather than a physically interactive window.
- Touch was validated through Chrome’s touch emulation; no physical iOS/Android device was tested.
- Automated drags dispatch events faster than a human and Chrome coalesces some moves, so the 85–86% coverage figures are conservative.
- Multi-touch is not used; one pointer drives the tracer and switches.
- Audio synthesis paths execute without errors but were not audibly verified in headless mode.
- Frame-rate performance on low-end hardware was not profiled. The loop caps delta time and caches static scenery, but no FPS benchmark is claimed.
- Progress is stored only in `localStorage`; clearing site data wipes best score and deck unlocks.

## Reproduce

```bash
npm test          # 49 unit tests
npm start         # static server on :8080
```

Browser QA used Chrome’s DevTools protocol against `http://localhost:8080/` to dispatch real mouse/touch/key events and capture screenshots at the viewports listed above.
