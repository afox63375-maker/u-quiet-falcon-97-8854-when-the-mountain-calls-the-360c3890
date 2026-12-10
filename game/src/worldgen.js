// worldgen.js — one seed builds the whole mountain pass: nine connected
// regions from the pine vale to the summit, exactly one quest, a clue
// that is always true, gear placed before the gate it opens, and — once
// the quest is done — the avalanche, flood and night that change the
// pass for the walk home.

import { makeEnemy } from './enemies.js';
import { GATES } from './gear.js';

export const W = 44, H = 24;

// Tile legend (also printed in the game):
//   # rock   T pine   . path   , scree   ^ high ground   ~ water
//   = ice    : dark   % rubble + locked gate   / open gate or bridge
//   < west exit   > east exit   * quest objective   ! clue stone
export const BLOCKED = new Set(['#', 'T']);
export const isBlocked = (ch) => BLOCKED.has(ch);

const NAME_PARTS = {
  vale:    ['Pine Vale', 'Ember Vale', 'Low Pines'],
  scree:   ['Howling Scree', 'Broken Scree', 'The Long Scree'],
  river:   ['River Ford', 'Cold Ford', 'The Shallows'],
  shrine:  ['Ruined Shrine', 'Old Shrine', 'Shrine of Bells'],
  ridge:   ['Wind Ridge', 'Knife Ridge', 'The High Ridge'],
  ember:   ['Ember Hollow', 'Ash Hollow', 'Warm Hollow'],
  ice:     ['Ice Slope', 'Glacier Stair', 'The White Slope'],
  chasm:   ['Chasm Span', 'The Split', 'Goat Chasm'],
  dark:    ['Lightless Cave', 'The Dark Throat', 'Blind Cave'],
  ward:    ['Ward Hollow', 'Curse Hollow', 'The Warded Deep'],
  summit:  ['The Summit', 'Callers Peak', 'The Last Cairn'],
};

const BIOME_ENEMIES = {
  vale: ['wolf'], scree: ['wolf', 'goat'], river: ['wolf', 'bat'],
  shrine: ['sentinel', 'wraith'], ridge: ['goat', 'wolf'],
  ember: ['bat', 'wolf'], ice: ['goat', 'wolf'], chasm: ['bat', 'goat'],
  dark: ['bat', 'wraith'], ward: ['wraith', 'sentinel'], summit: ['sentinel', 'wolf'],
};

const BIOME_FLOOR = {
  vale: ',', scree: ',', river: '.', shrine: '.', ridge: '^',
  ember: ',', ice: '=', chasm: '.', dark: ':', ward: ':', summit: '^',
};

function blankRegion(idx, biome, rng) {
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      row.push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : '#');
    }
    tiles.push(row);
  }
  return {
    idx, biome, name: rng.pick(NAME_PARTS[biome]), tiles,
    enemies: [], items: [], gate: null, visited: false,
    west: { x: 1, y: 12 }, east: { x: W - 2, y: 12 },
    shrineUsed: false, changed: false,
  };
}

function carve(region, x, y, ch) {
  if (x > 0 && y > 0 && x < W - 1 && y < H - 1) region.tiles[y][x] = ch;
}

// A wandering corridor from the west mouth to the east mouth, widened
// here and there into clearings with high ground to fight from.
function carveRoad(region, rng) {
  const floor = BIOME_FLOOR[region.biome];
  let y = rng.range(7, H - 8);
  region.west = { x: 1, y };
  const road = [];
  for (let x = 1; x < W - 1; x++) {
    carve(region, x, y, '.');
    road.push({ x, y });
    if (rng.chance(0.55)) carve(region, x, y + rng.pick([-1, 1]), floor);
    if (rng.chance(0.30)) y += rng.pick([-1, 1]);
    y = Math.max(3, Math.min(H - 4, y));
    carve(region, x, y, '.');
    road.push({ x, y });
  }
  region.east = { x: W - 2, y };
  // Clearings: open ground where encounters happen, some of it high (^).
  for (let i = 0; i < 5; i++) {
    const c = rng.pick(road);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) {
      if (rng.chance(0.75)) carve(region, c.x + dx, c.y + dy, rng.chance(0.22) ? '^' : floor);
    }
  }
  // Open the mountainside up: blobs of walkable ground between rock
  // faces, so the map reads as a place, not a corridor in a sea of #.
  for (let i = 0; i < 16; i++) {
    const cx = rng.range(3, W - 4), cy = rng.range(3, H - 4), r = rng.range(2, 4);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r || !rng.chance(0.8)) continue;
      const x = cx + dx, y = cy + dy;
      if (x > 0 && y > 0 && x < W - 1 && y < H - 1 && region.tiles[y][x] === '#') {
        region.tiles[y][x] = rng.chance(0.16) ? '^' : floor;
      }
    }
  }
  // Biome dressing: pines, water, ice sheets, rubble.
  const dress = { vale: 'T', river: '~', ice: '=', dark: ':', ward: ':', ember: '%' }[region.biome];
  if (dress) {
    for (let i = 0; i < 46; i++) {
      const x = rng.range(2, W - 3), yy = rng.range(2, H - 3);
      if (region.tiles[yy][x] !== '.') carve(region, x, yy, dress);
    }
  }
  // Scree and fallen rock scattered over the open ground.
  for (let i = 0; i < 60; i++) {
    const x = rng.range(2, W - 3), yy = rng.range(2, H - 3);
    const ch = region.tiles[yy][x];
    if (ch === floor || ch === '.') region.tiles[yy][x] = rng.pick([',', ',', '^', '%']);
  }
  // Dressing must never seal the road itself (a pine in the only gap
  // would strand the player): re-carve every road tile last.
  for (const t of road) region.tiles[t.y][t.x] = '.';
  region.tiles[region.west.y][region.west.x] = '<';
  region.tiles[region.east.y][region.east.x] = '>';
  return road;
}

// A locked gate across the safe road. The long way round — a breach at
// the far edge, past hazards and a guard — is always open, so gear is a
// choice about danger, never a hard wall you cannot pass.
function addGate(region, gateKind, rng) {
  const gx = Math.floor(W / 2);
  let roadY = 12;
  for (let y = 1; y < H - 1; y++) if (region.tiles[y][gx] === '.') { roadY = y; break; }
  const breachY = roadY < H / 2 ? H - 3 : 2;
  for (let y = 1; y < H - 1; y++) region.tiles[y][gx] = '#';
  // Lanes either side of the wall so the breach route truly connects.
  for (let y = 1; y < H - 1; y++) {
    if (region.tiles[y][gx - 1] === '#') region.tiles[y][gx - 1] = ',';
    if (region.tiles[y][gx + 1] === '#') region.tiles[y][gx + 1] = ',';
  }
  region.tiles[roadY][gx] = '+';
  region.tiles[breachY][gx] = '%'; // rubble breach: slow, and guarded
  region.gate = { kind: gateKind, x: gx, y: roadY, open: false, ...GATES[gateKind] };
  const guardType = rng.pick(BIOME_ENEMIES[region.biome]);
  region.enemies.push(makeEnemy(guardType, gx + 2, breachY, region.idx));
  return region.gate;
}

function scatterEnemies(region, rng, count) {
  const types = BIOME_ENEMIES[region.biome];
  let placed = 0, guard = 0;
  while (placed < count && guard++ < 200) {
    const x = rng.range(6, W - 4), y = rng.range(2, H - 3);
    const ch = region.tiles[y][x];
    if (isBlocked(ch) || ch === '+' || ch === '<' || ch === '>') continue;
    if (region.enemies.some((e) => e.x === x && e.y === y)) continue;
    region.enemies.push(makeEnemy(rng.pick(types), x, y, region.idx));
    placed++;
  }
}

function freeTileNear(region, rng, x0, y0) {
  for (let r = 0; r < 8; r++) {
    for (let i = 0; i < 24; i++) {
      const x = x0 + rng.range(-r, r), y = y0 + rng.range(-r, r);
      if (x < 2 || y < 2 || x > W - 3 || y > H - 3) continue;
      const ch = region.tiles[y][x];
      if (!isBlocked(ch) && ch !== '+' && ch !== '<' && ch !== '>') return { x, y };
    }
  }
  return { x: 4, y: region.west.y };
}

// The seed's ONE quest, and the clue that always tells the truth about it.
function makeQuest(seedInt, regions, gateKinds) {
  const summit = regions[8];
  const lastGate = GATES[gateKinds[gateKinds.length - 1]];
  const kinds = ['relic', 'curse', 'beast'];
  const kind = kinds[seedInt % 3];
  const quests = {
    relic: {
      kind, title: 'RECOVER THE SUN RELIC',
      objective: `Take the Sun Relic * in ${summit.name} (region 9), then walk home to region 1.`,
      clue: `TRUE CLUE: the Relic rests in ${summit.name}; the last gate before it ${lastGate.needs}.`,
      doneText: 'You lift the Sun Relic. The mountain notices.',
    },
    curse: {
      kind, title: 'BREAK THE PASS CURSE',
      objective: `Stand on the curse stone * in ${summit.name} (region 9) and press Enter, then walk home.`,
      clue: `TRUE CLUE: the curse stone stands in ${summit.name}; salt in hand, its backlash cannot bite.`,
      doneText: 'The curse stone cracks like ice on a lake. The pass exhales.',
    },
    beast: {
      kind, title: 'DRIVE OUT THE PASS BEAST',
      objective: `Face the Pass Beast M in ${summit.name} (region 9); wound it to a quarter of its strength and it flees. Then walk home.`,
      clue: `TRUE CLUE: the Beast dens in ${summit.name}; it lunges at the tile you stand on — step off the ! and strike it exposed.`,
      doneText: 'The Beast breaks and flees over the ridge. The pass is yours.',
    },
  };
  return quests[kind];
}

export function generatePass(seedInt, rng) {
  // Layout: vale, then seven middle regions with locked gates at
  // positions 3, 5 and 7 (gear waiting in 2, 4 and 6), then the summit.
  const gateKinds = rng.shuffle(['ice', 'chasm', 'dark', 'ward']).slice(0, 3);
  const openBiomes = rng.shuffle(['scree', 'river', 'shrine', 'ridge', 'ember']);
  const layout = ['vale', openBiomes[0], gateKinds[0], openBiomes[1],
    gateKinds[1], openBiomes[2], gateKinds[2], openBiomes[3], 'summit'];

  const regions = layout.map((biome, i) => {
    const region = blankRegion(i, biome, rng);
    carveRoad(region, rng);
    return region;
  });

  // Gates first (they add their breach guard), then the gear that opens
  // each one, hidden in the region before it.
  [2, 4, 6].forEach((regionIdx, i) => addGate(regions[regionIdx], gateKinds[i], rng));
  [1, 3, 5].forEach((regionIdx, i) => {
    const region = regions[regionIdx];
    const spot = freeTileNear(region, rng, rng.range(14, 30), region.west.y);
    region.items.push({ kind: 'gear', gear: GATES[gateKinds[i]].gear, ...spot });
  });
  // The fourth piece of gear is a bonus, tucked into region 8.
  const spare = ['crampons', 'rope', 'lantern', 'salt']
    .find((g) => !gateKinds.some((k) => GATES[k].gear === g));
  const r8 = regions[7];
  r8.items.push({ kind: 'gear', gear: spare, ...freeTileNear(r8, rng, 20, r8.west.y) });

  // Herbs and a clue stone in the vale; shrines that heal once.
  regions.forEach((region, i) => {
    if (i > 0 && rng.chance(0.8)) {
      region.items.push({ kind: 'herb', ...freeTileNear(region, rng, rng.range(8, 36), region.west.y) });
    }
    scatterEnemies(region, rng, i === 0 ? 1 : 2 + Math.floor(i / 3));
  });
  const vale = regions[0];
  const clueSpot = freeTileNear(vale, rng, vale.west.x + 5, vale.west.y);
  vale.tiles[clueSpot.y][clueSpot.x] = '!';

  const quest = makeQuest(seedInt, regions, gateKinds);
  const summit = regions[8];
  const objSpot = freeTileNear(summit, rng, W - 7, summit.east.y);
  summit.objective = objSpot;
  if (quest.kind === 'beast') {
    summit.enemies.push(makeEnemy('beast', objSpot.x, objSpot.y, 8));
  } else {
    summit.tiles[objSpot.y][objSpot.x] = '*';
  }
  return { regions, quest, gateKinds };
}

// BFS check so the changed pass is always still walkable end to end.
function connected(region) {
  const seen = new Set([region.west.x + ',' + region.west.y]);
  const queue = [region.west];
  while (queue.length) {
    const { x, y } = queue.pop();
    if (x === region.east.x && y === region.east.y) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(key)) continue;
      if (isBlocked(region.tiles[ny][nx])) continue;
      seen.add(key); queue.push({ x: nx, y: ny });
    }
  }
  return false;
}

// THE PASS CHANGES. Once the quest is done: night falls, an avalanche
// buries parts of the road, the river rises, and prowlers come out.
// The walk home is a different mountain from the walk up.
export function changeThePass(pass, rng) {
  const changes = [];
  pass.regions.forEach((region, i) => {
    region.changed = true;
    let buried = 0;
    for (let tries = 0; tries < 26 && buried < 7; tries++) {
      const x = rng.range(4, W - 5), y = rng.range(2, H - 3);
      const ch = region.tiles[y][x];
      if (ch !== '.' && ch !== ',') continue;
      region.tiles[y][x] = '%';
      if (!connected(region)) { region.tiles[y][x] = ch; continue; }
      buried++;
    }
    // Rivers rise: water spreads from every wet tile.
    let flooded = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (region.tiles[y][x] === '~' && rng.chance(0.5)) {
        const nx = x + rng.pick([-1, 1]), ny = y + rng.pick([-1, 1]);
        const ch = region.tiles[ny]?.[nx];
        if (ch === '.' || ch === ',') { region.tiles[ny][nx] = '~'; flooded++; }
      }
    }
    if (i > 0) {
      const spot = freeTileNear(region, rng, rng.range(10, 34), region.west.y);
      region.enemies.push(makeEnemy('prowler', spot.x, spot.y, i));
    }
    if (buried) changes.push(`avalanche rubble in ${region.name}`);
    if (flooded > 3) changes.push(`the river rose in ${region.name}`);
  });
  return changes;
}
