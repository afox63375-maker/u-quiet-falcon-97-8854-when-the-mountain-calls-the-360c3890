[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/afox63375-maker/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/afox63375-maker/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — an ASCII Roguelike

An original desktop-browser roguelike drawn entirely in ASCII, built for the
make.fun bounty "When the Mountain Calls: The ASCII Roguelike". No libraries,
no asset packs — every glyph is drawn by the game's own code (credited in-game).

## The game

One seed builds a mountain pass of **nine connected regions** and exactly
**one quest**: recover the Sun Relic, break the pass curse, or drive out the
Pass Beast. A clue stone in the vale always tells the truth about it. Four
pieces of gear hidden in the pass — crampons, rope & pitons, a storm lantern,
a salt pouch — each open a locked gate on the safe road; the long way round
through a guarded rubble breach is always open, so gear is a decision about
danger, not a wall. Finish the quest and the pass **changes** for the walk
home: night falls, avalanche rubble buries the road, rivers rise, and night
prowlers hunt. Death is permadeath and ends the run with an outcome report.

Every beast **announces its next move** before you act — a rockwolf's lunge
is marked on the tile it will land on. Step off it and strike the beast
exposed (+3), brace to halve the blow, take high ground, spend a gear
charge, or retreat: an ordinary encounter is a real tactical choice, priced
on screen every turn.

## Play

```
node serve.ts        # then open http://localhost:8080/?seed=falcon97
```

Any seed works (`?seed=wolf`, `?seed=1234`); the same seed is always the
same pass and the same quest. Controls: arrows / WASD / hjkl to walk (bump
to strike), **F** strike, **B** brace, **Q** gear trick, **R** retreat,
**.** wait, **Enter** use clue stone / curse stone.

## Source layout

- `game/src/rng.js` — seeded randomness (FNV-1a + mulberry32)
- `game/src/worldgen.js` — nine regions, the quest, gates, the changed pass
- `game/src/enemies.js` — beasts and their telegraphed intents
- `game/src/gear.js` — the four gear pieces and the gates they open
- `game/src/main.js` — the turn engine
- `game/src/render.js` — map, panel, encounter menu, outcome report
- `game/src/input.js` — keyboard turns
- `game/src/shots.js` — deterministic screenshot staging
- `main.ts` — hand-in: copies `game/` + `screenshots/`, writes `dossier.json`

Built with an AI agent on [make.fun](https://make.fun/r/1hh4a8y6) — referral code 1hh4a8y6.
