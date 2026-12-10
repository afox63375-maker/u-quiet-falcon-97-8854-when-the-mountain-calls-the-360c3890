// shots.js — deterministic staging for screenshots (?shot=cover|quest|
// return|end&seed=...). Each mode puts the real game into the moment
// that shows one of its promises: a telegraphed lunge with five answers,
// a locked gate and the gear decision, the changed pass at night on the
// walk home, and the outcome report when the run ends. Nothing is drawn
// here — the normal renderer draws every pixel.

import { makeEnemy } from './enemies.js';
import { GEAR, GATES } from './gear.js';
import { isBlocked, W, H } from './worldgen.js';

function giveGear(state, id, charges) {
  state.gear[id] = charges ?? GEAR[id].charges;
}

function markVisited(state, upTo) {
  state.pass.regions.forEach((r, i) => { r.visited = i <= upTo; });
}

// Find an open tile matching a wish (e.g. high ground beside it).
function findSpot(region, wish) {
  for (let y = 3; y < H - 3; y++) {
    for (let x = 4; x < W - 6; x++) {
      const ch = region.tiles[y][x];
      if (isBlocked(ch) || ch === '+' || ch === '<' || ch === '>') continue;
      if (wish(region, x, y)) return { x, y };
    }
  }
  return { x: region.west.x + 3, y: region.west.y };
}

const open = (region, x, y) => {
  const ch = region.tiles[y]?.[x];
  return ch && !isBlocked(ch) && ch !== '+';
};

export function stageShot(state, mode, api) {
  const p = state.player;
  if (mode === 'cover') {
    // Mid-pass, mid-fight: a rockwolf has announced its lunge onto your
    // tile, high ground is beside you, and the menu prices every answer.
    state.regionIdx = 4;
    const region = state.pass.regions[4];
    markVisited(state, 4);
    giveGear(state, GATES[state.pass.gateKinds[0]].gear, 2);
    giveGear(state, GATES[state.pass.gateKinds[1]].gear, 1);
    const spot = findSpot(region, (r, x, y) =>
      open(r, x + 2, y) && open(r, x + 1, y) &&
      [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => r.tiles[y + dy][x + dx] === '^'));
    p.x = spot.x; p.y = spot.y;
    region.enemies = region.enemies.filter((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) > 6);
    region.enemies.push(makeEnemy('wolf', spot.x + 2, spot.y, 4));
    if (open(region, spot.x - 3, spot.y + 2)) {
      region.enemies.push(makeEnemy('goat', spot.x - 3, spot.y + 2, 4));
    }
    p.hp = 16; p.stam = 7; state.turn = 84; state.kills = 3;
    state.log = [
      `Region 5/9 — ${region.name}. The road east is guarded.`,
      'Rockwolf W crouches, eyes on the tile you stand on.',
      'High ground ^ is one step away. Your gear trick is charged.',
    ];
  } else if (mode === 'quest') {
    // The first locked gate: the safe road is shut, the clue names the
    // gear, and the guarded rubble breach is the expensive alternative.
    state.regionIdx = 2;
    const region = state.pass.regions[2];
    markVisited(state, 2);
    const gate = region.gate;
    const spot = findSpot(region, (r, x, y) =>
      Math.abs(x - (gate.x - 3)) <= 1 && Math.abs(y - gate.y) <= 1 && x < gate.x);
    p.x = spot.x; p.y = spot.y;
    p.hp = 19; p.stam = 10; state.turn = 31; state.kills = 1;
    state.log = [
      state.pass.quest.clue,
      `${gate.label} + is locked — ${gate.needs}.`,
      `The gear waits in region 2. Or fight through the rubble breach % — guarded, and it costs stamina.`,
    ];
  } else if (mode === 'return') {
    // Quest done, night fallen: avalanche rubble on the road, a prowler
    // hunting, and home six regions west.
    api.completeQuest(state);
    state.regionIdx = 5;
    const region = state.pass.regions[5];
    markVisited(state, 8);
    giveGear(state, GATES[state.pass.gateKinds[0]].gear, 1);
    giveGear(state, GATES[state.pass.gateKinds[1]].gear, 2);
    giveGear(state, GATES[state.pass.gateKinds[2]].gear, 1);
    region.items = region.items.filter((i) => i.kind !== 'gear'); // already picked up on the climb
    const spot = findSpot(region, (r, x, y) =>
      [[2, 0], [1, 1], [3, 0], [0, 2]].some(([dx, dy]) => r.tiles[y + dy]?.[x + dx] === '%') &&
      open(r, x + 3, y));
    p.x = spot.x; p.y = spot.y;
    region.enemies = region.enemies.filter((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) > 6);
    region.enemies.push(makeEnemy('prowler', spot.x + 3, spot.y, 5));
    p.hp = 11; p.stam = 5; state.turn = 213; state.kills = 7;
    state.log = [
      state.pass.quest.doneText,
      'Avalanche! Rubble % buries the road you climbed. Night prowlers P hunt the dark.',
      'Home is west through regions you no longer recognise.',
    ];
  } else if (mode === 'end') {
    // The run's report: quest completed, then death on the changed pass
    // home — permadeath, with the whole story on one screen.
    api.completeQuest(state);
    state.regionIdx = 1;
    markVisited(state, 8);
    giveGear(state, GATES[state.pass.gateKinds[0]].gear, 0);
    giveGear(state, GATES[state.pass.gateKinds[1]].gear, 1);
    giveGear(state, GATES[state.pass.gateKinds[2]].gear, 2);
    p.hp = 0; p.stam = 2; state.turn = 247; state.kills = 9;
    state.phase = 'dead';
    state.cause = `Slain by a Night Prowler in ${state.pass.regions[1].name} (region 2/9), one region from home`;
    state.log = ['The prowler lunged. This time, there was nowhere left to step.'];
  }
  api.refreshIntents(state);
}
