// enemies.js — the beasts of the pass and their telegraphed intents.
// Every enemy announces its NEXT move before you act: the panel and the
// map show where a lunge will land, so an ordinary fight is a choice —
// step off the marked tile, brace, take high ground, spend gear, or
// trade blows — never a dice roll you could not see coming.

export const ENEMY_TYPES = {
  wolf:     { name: 'Rockwolf',       glyph: 'W', color: '#ff9d5c', hp: 7,  dmg: 3, style: 'lunge'  },
  goat:     { name: 'Ice Goat',       glyph: 'G', color: '#cfe8ff', hp: 8,  dmg: 3, style: 'charge' },
  bat:      { name: 'Cave Bat',       glyph: 'V', color: '#c39bff', hp: 4,  dmg: 2, style: 'erratic' },
  wraith:   { name: 'Curse Wraith',   glyph: 'Y', color: '#8affd1', hp: 6,  dmg: 3, style: 'spit'   },
  sentinel: { name: 'Stone Sentinel', glyph: 'S', color: '#d8d8d8', hp: 12, dmg: 4, style: 'guard'  },
  prowler:  { name: 'Night Prowler',  glyph: 'P', color: '#ff6b9d', hp: 8,  dmg: 3, style: 'lunge'  },
  beast:    { name: 'The Pass Beast', glyph: 'M', color: '#ff5252', hp: 22, dmg: 4, style: 'lunge'  },
};

let nextId = 1;

export function makeEnemy(type, x, y, depth) {
  const t = ENEMY_TYPES[type];
  const bonus = Math.floor(depth / 3); // deeper regions, tougher beasts
  return {
    id: nextId++, type, name: t.name, glyph: t.glyph, color: t.color,
    x, y, hp: t.hp + bonus, maxHp: t.hp + bonus, dmg: t.dmg,
    style: t.style, intent: null, rooted: 0, blinded: 0, exposed: false,
    cycle: 0,
  };
}

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Decide (and announce) what this enemy will do on its next turn.
// The intent is shown to the player BEFORE they move — that is the game.
export function chooseIntent(enemy, player) {
  const d = dist(enemy, player);
  enemy.cycle++;
  if (enemy.rooted > 0) {
    enemy.intent = { kind: 'rooted', label: `${enemy.name} is snared — it cannot move` };
    return enemy.intent;
  }
  if (enemy.blinded > 0) {
    enemy.intent = { kind: 'blinded', label: `${enemy.name} is blinded by the flare` };
    return enemy.intent;
  }
  if (d > 7) {
    enemy.intent = { kind: 'prowl', label: `${enemy.name} prowls, unaware of you` };
    return enemy.intent;
  }
  switch (enemy.style) {
    case 'lunge':
      if (d >= 2 && d <= 3) {
        // The lunge lands on the tile you stand on NOW. Move and it misses.
        enemy.intent = { kind: 'lunge', tx: player.x, ty: player.y,
          label: `${enemy.name} will LUNGE onto your tile (!) for ${enemy.dmg}` };
      } else if (d === 1) {
        enemy.intent = { kind: 'strike', label: `${enemy.name} will BITE for ${enemy.dmg}` };
      } else {
        enemy.intent = { kind: 'stalk', label: `${enemy.name} stalks closer` };
      }
      break;
    case 'charge':
      if (d >= 2 && d <= 4 && (enemy.x === player.x || enemy.y === player.y)) {
        enemy.intent = { kind: 'charge', tx: player.x, ty: player.y,
          label: `${enemy.name} will CHARGE down the line (!) for ${enemy.dmg + 1}` };
      } else if (d === 1) {
        enemy.intent = { kind: 'strike', label: `${enemy.name} will BUTT for ${enemy.dmg}` };
      } else {
        enemy.intent = { kind: 'stalk', label: `${enemy.name} lines up a charge` };
      }
      break;
    case 'spit':
      if (d >= 2 && d <= 4) {
        enemy.intent = { kind: 'spit', label: `${enemy.name} will SPIT curse for ${enemy.dmg} (salt wards it)` };
      } else if (d === 1) {
        enemy.intent = { kind: 'strike', label: `${enemy.name} will CLAW for ${enemy.dmg}` };
      } else {
        enemy.intent = { kind: 'stalk', label: `${enemy.name} drifts closer` };
      }
      break;
    case 'guard':
      if (enemy.cycle % 3 === 0 && d <= 2) {
        enemy.intent = { kind: 'heavy', label: `${enemy.name} will SLAM for ${enemy.dmg + 2} — brace or step away!` };
      } else if (d === 1) {
        enemy.intent = { kind: 'guard', label: `${enemy.name} GUARDS (your strikes deal half)` };
      } else {
        enemy.intent = { kind: 'stalk', label: `${enemy.name} grinds closer` };
      }
      break;
    default: // erratic bat
      enemy.intent = d === 1
        ? { kind: 'strike', label: `${enemy.name} will DIVE for ${enemy.dmg}` }
        : { kind: 'stalk', label: `${enemy.name} flutters unpredictably` };
  }
  return enemy.intent;
}

export function nearestEnemy(enemies, player, maxDist = 99) {
  let best = null, bestD = maxDist + 1;
  for (const e of enemies) {
    const d = dist(e, player);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}
