// main.js — the turn engine of When the Mountain Calls.
// You act, then every beast acts on the intent it announced. That one
// rule turns an ordinary rockwolf into a real decision: the lunge is
// marked on the map, and stepping off it, bracing, taking high ground,
// spending a gear charge or trading blows all end the fight differently.

import { hashSeed, makeRng } from './rng.js';
import { generatePass, changeThePass, isBlocked, W, H } from './worldgen.js';
import { GEAR } from './gear.js';
import { chooseIntent, nearestEnemy } from './enemies.js';
import { keyToAction } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seedText = params.get('seed') || String(Math.floor(Math.random() * 90000) + 10000);

function newRun(seed) {
  const seedInt = hashSeed(seed);
  const rng = makeRng(seedInt);
  const pass = generatePass(seedInt, rng);
  const first = pass.regions[0];
  first.visited = true;
  const state = {
    seedText: seed, seedInt, rng, pass,
    regionIdx: 0,
    player: { x: first.west.x + 1, y: first.west.y, hp: 20, maxHp: 20, stam: 10, maxStam: 10, braced: false },
    gear: {},               // id -> charges left
    turn: 0, kills: 0, log: [], phase: 'play',
    questDone: false, changed: false, changes: [], cause: '',
    banner: '',
  };
  log(state, `Seed ${seed}. ${pass.quest.title}.`);
  log(state, pass.quest.clue);
  log(state, 'Walk east through 9 regions. The clue stone ! repeats the truth.');
  refreshIntents(state);
  return state;
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
}

const region = (s) => s.pass.regions[s.regionIdx];
const tileAt = (s, x, y) => region(s).tiles[y]?.[x] ?? '#';
const enemyAt = (s, x, y) => region(s).enemies.find((e) => e.x === x && e.y === y);
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function refreshIntents(state) {
  for (const e of region(state).enemies) chooseIntent(e, state.player);
}

function hurtPlayer(state, amount, source, opts = {}) {
  const p = state.player;
  let dmg = amount;
  if (opts.saltWard && state.gear.salt !== undefined) {
    log(state, `Your salt pouch wards the ${source} — no harm.`);
    return;
  }
  if (p.braced) dmg = Math.ceil(dmg / 2);
  if (tileAt(state, p.x, p.y) === '^' && !opts.ranged) dmg = Math.max(0, dmg - 2);
  p.hp -= dmg;
  log(state, `${source} hits you for ${dmg}${p.braced ? ' (braced)' : ''}. HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
  if (p.hp <= 0) {
    state.phase = 'dead';
    state.cause = `Slain by ${source} in ${region(state).name} (region ${state.regionIdx + 1}/9)`;
  }
}

function completeQuest(state) {
  if (state.questDone) return;
  state.questDone = true;
  log(state, state.pass.quest.doneText);
  state.changes = changeThePass(state.pass, state.rng);
  state.changed = true;
  state.banner = 'THE PASS HAS CHANGED: night falls, avalanche rubble buries the road, rivers rise, prowlers hunt. Walk home to region 1!';
  log(state, state.banner);
  refreshIntents(state);
}

function killEnemy(state, enemy, how) {
  const r = region(state);
  r.enemies = r.enemies.filter((e) => e !== enemy);
  state.kills++;
  log(state, `${enemy.name} ${how}.`);
  if (enemy.type === 'beast') completeQuest(state);
}

function strikeEnemy(state, enemy) {
  const p = state.player;
  let dmg = 2 + state.rng.int(3);
  const notes = [];
  if (enemy.exposed) { dmg += 3; notes.push('EXPOSED +3'); enemy.exposed = false; }
  if (tileAt(state, p.x, p.y) === '^') { dmg += 2; notes.push('high ground +2'); }
  if (enemy.intent?.kind === 'guard') { dmg = Math.ceil(dmg / 2); notes.push('guarded, halved'); }
  if (p.stam < 2) { dmg = 1; notes.push('winded'); }
  p.stam = Math.max(0, p.stam - 2);
  enemy.hp -= dmg;
  log(state, `You strike ${enemy.name} for ${dmg}${notes.length ? ' (' + notes.join(', ') + ')' : ''}. Its HP ${Math.max(0, enemy.hp)}/${enemy.maxHp}.`);
  if (enemy.type === 'beast' && enemy.hp > 0 && enemy.hp <= Math.ceil(enemy.maxHp / 4)) {
    killEnemy(state, enemy, 'breaks and flees over the ridge — driven out!');
    return;
  }
  if (enemy.hp <= 0) killEnemy(state, enemy, 'falls');
}

function useGear(state) {
  const p = state.player;
  const foe = nearestEnemy(region(state).enemies, p, 4);
  if (!foe) { log(state, 'No foe near enough for a gear trick.'); return false; }
  const order = ['salt', 'lantern', 'rope', 'crampons'];
  const id = order.find((g) => (state.gear[g] ?? 0) > 0);
  if (!id) { log(state, 'No gear charges left. Find gear in the pass!'); return false; }
  state.gear[id]--;
  const gear = GEAR[id];
  if (id === 'salt') {
    const dmg = foe.type === 'wraith' ? 9 : 5;
    foe.hp -= dmg;
    log(state, `${gear.active}! ${foe.name} burns for ${dmg}. (${state.gear[id]} charges left)`);
    if (foe.hp <= 0) killEnemy(state, foe, 'dissolves');
  } else if (id === 'lantern') {
    let n = 0;
    for (const e of region(state).enemies) if (dist(e, p) <= 2) { e.blinded = 1; n++; }
    log(state, `${gear.active}! ${n} foe(s) blinded for a turn. (${state.gear[id]} charges left)`);
  } else if (id === 'rope') {
    foe.rooted = 2;
    log(state, `${gear.active}! ${foe.name} is rooted for 2 turns. (${state.gear[id]} charges left)`);
  } else {
    foe.hp -= 4;
    const dx = Math.sign(foe.x - p.x), dy = Math.sign(foe.y - p.y);
    if (!isBlocked(tileAt(state, foe.x + dx, foe.y + dy)) && !enemyAt(state, foe.x + dx, foe.y + dy)) {
      foe.x += dx; foe.y += dy;
    }
    log(state, `${gear.active}! ${foe.name} takes 4 and staggers back. (${state.gear[id]} charges left)`);
    if (foe.hp <= 0) killEnemy(state, foe, 'falls');
  }
  return true;
}

function pickUp(state) {
  const r = region(state), p = state.player;
  const item = r.items.find((i) => i.x === p.x && i.y === p.y);
  if (item) {
    r.items = r.items.filter((i) => i !== item);
    if (item.kind === 'gear') {
      state.gear[item.gear] = GEAR[item.gear].charges;
      log(state, `GEAR FOUND: ${GEAR[item.gear].name} ${GEAR[item.gear].glyph} — ${GEAR[item.gear].unlocks}. Q: ${GEAR[item.gear].active}.`);
    } else {
      p.hp = Math.min(p.maxHp, p.hp + 6);
      log(state, `You eat mountain herbs. HP ${p.hp}/${p.maxHp}.`);
    }
  }
  const ch = tileAt(state, p.x, p.y);
  if (ch === '!' ) log(state, state.pass.quest.clue);
  if (ch === '*' && state.pass.quest.kind === 'relic') completeQuest(state);
  if (ch === '*') log(state, 'The curse stone hums. Press Enter to break the curse' +
    (state.gear.salt !== undefined ? ' — your salt will ward the backlash.' : ' — without salt it will bite (4 HP).'));
}

function tryMove(state, dx, dy) {
  const p = state.player, r = region(state);
  const nx = p.x + dx, ny = p.y + dy;
  const foe = enemyAt(state, nx, ny);
  if (foe) { strikeEnemy(state, foe); return true; }
  const ch = tileAt(state, nx, ny);
  if (isBlocked(ch)) { log(state, ch === 'T' ? 'Pines block the way.' : 'Solid rock.'); return false; }
  if (ch === '+') {
    const gate = r.gate;
    if (state.gear[gate.gear] !== undefined) {
      r.tiles[ny][nx] = '/';
      gate.open = true;
      log(state, `Your ${GEAR[gate.gear].name} opens the ${gate.label}. The safe road is yours.`);
    } else {
      log(state, `${gate.label} is locked — ${gate.needs}. Find it in the region before, or take the guarded rubble breach at the far edge.`);
      return false;
    }
  }
  if (ch === '<' && state.regionIdx === 0) {
    if (state.questDone) {
      p.x = nx; p.y = ny;
      state.phase = 'won';
      state.cause = 'Quest complete, and home before the mountain could keep you.';
      return true;
    }
    log(state, 'The home gate. Your quest is not done — the mountain still calls. Go east.');
    return false;
  }
  if (ch === '>' && state.regionIdx === 8) {
    log(state, 'Beyond is only sky. The quest is here; home is back west.');
    return false;
  }
  p.x = nx; p.y = ny;
  // Terrain costs stamina — gear decides how much the mountain taxes you.
  if (ch === '%' && state.gear.rope === undefined) p.stam = Math.max(0, p.stam - 2);
  if (ch === '~') p.stam = Math.max(0, p.stam - 1);
  if (ch === '=' && state.gear.crampons === undefined) p.stam = Math.max(0, p.stam - 1);
  if (ch === '>') enterRegion(state, state.regionIdx + 1, 'west');
  else if (ch === '<') enterRegion(state, state.regionIdx - 1, 'east');
  else pickUp(state);
  return true;
}

function enterRegion(state, idx, fromSide) {
  state.regionIdx = idx;
  const r = region(state);
  r.visited = true;
  const mouth = fromSide === 'west' ? r.west : r.east;
  state.player.x = mouth.x + (fromSide === 'west' ? 1 : -1);
  state.player.y = mouth.y;
  log(state, `Region ${idx + 1}/9 — ${r.name}${r.gate ? ` · ${r.gate.label} ${r.gate.open ? 'open' : 'locked, ' + r.gate.needs}` : ''}${state.changed ? ' · NIGHT, pass changed' : ''}.`);
  const gearHere = r.items.find((i) => i.kind === 'gear');
  if (gearHere) log(state, `Something glints here: ${GEAR[gearHere.gear].name} ${GEAR[gearHere.gear].glyph} — ${GEAR[gearHere.gear].unlocks}.`);
  refreshIntents(state);
}

function enemyStep(state, enemy) {
  const p = state.player;
  const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: enemy.x + dx, y: enemy.y + dy }))
    .filter((t) => t.x > 0 && t.y > 0 && t.x < W - 1 && t.y < H - 1)
    .filter((t) => !isBlocked(tileAt(state, t.x, t.y)) && tileAt(state, t.x, t.y) !== '+')
    .filter((t) => !(t.x === p.x && t.y === p.y) && !enemyAt(state, t.x, t.y));
  if (!options.length) return;
  options.sort((a, b) => dist(a, p) - dist(b, p));
  const step = enemy.style === 'erratic' && state.rng.chance(0.4)
    ? options[state.rng.int(options.length)] : options[0];
  if (dist(step, p) < dist(enemy, p) || enemy.style === 'erratic') {
    enemy.x = step.x; enemy.y = step.y;
  }
}

function enemyPhase(state) {
  const p = state.player;
  for (const enemy of [...region(state).enemies]) {
    if (state.phase !== 'play') break;
    const intent = enemy.intent || { kind: 'prowl' };
    enemy.exposed = false;
    if (intent.kind === 'rooted') { enemy.rooted--; }
    else if (intent.kind === 'blinded') { enemy.blinded--; }
    else if (intent.kind === 'lunge' || intent.kind === 'charge') {
      const bonus = intent.kind === 'charge' ? 1 : 0;
      if (p.x === intent.tx && p.y === intent.ty) {
        if (tileAt(state, p.x, p.y) === '^' && !p.braced) {
          enemy.exposed = true;
          log(state, `${enemy.name} lunges — you hold the high ground and it overshoots. EXPOSED: your next strike +3!`);
        } else {
          hurtPlayer(state, enemy.dmg + bonus, enemy.name);
        }
      } else {
        // It lands where you WERE. Now it is exposed, and you are not there.
        if (!isBlocked(tileAt(state, intent.tx, intent.ty)) && !enemyAt(state, intent.tx, intent.ty)) {
          enemy.x = intent.tx; enemy.y = intent.ty;
        }
        enemy.exposed = true;
        log(state, `${enemy.name} lunges onto the empty ! tile — EXPOSED: your next strike +3!`);
      }
    }
    else if (intent.kind === 'strike' || intent.kind === 'heavy') {
      if (dist(enemy, p) === 1) {
        hurtPlayer(state, enemy.dmg + (intent.kind === 'heavy' ? 2 : 0), enemy.name);
      } else {
        log(state, `${enemy.name} strikes at empty air — you stepped away.`);
        enemyStep(state, enemy);
      }
    }
    else if (intent.kind === 'spit') {
      if (dist(enemy, p) <= 4) hurtPlayer(state, enemy.dmg, enemy.name + "'s curse spit", { ranged: true, saltWard: true });
      else enemyStep(state, enemy);
    }
    else if (intent.kind === 'stalk') enemyStep(state, enemy);
    else if (intent.kind === 'prowl' && dist(enemy, p) <= 9 && state.rng.chance(0.5)) enemyStep(state, enemy);
    // guard: holds its ground, armor up (handled in strikeEnemy)
  }
  refreshIntents(state);
}

function takeTurn(state, action) {
  if (state.phase !== 'play') return;
  const p = state.player;
  p.braced = false;
  let acted = false;
  if (action.kind === 'move') acted = tryMove(state, action.dx, action.dy);
  else if (action.kind === 'wait') { p.stam = Math.min(p.maxStam, p.stam + 2); log(state, 'You wait, breathing thin air. +2 stamina.'); acted = true; }
  else if (action.kind === 'brace') {
    p.braced = true;
    p.stam = Math.min(p.maxStam, p.stam + 4);
    log(state, 'You BRACE: incoming damage halved this turn, +4 stamina.');
    acted = true;
  }
  else if (action.kind === 'strike') {
    const foe = nearestEnemy(region(state).enemies, p, 1);
    if (foe) { strikeEnemy(state, foe); acted = true; }
    else log(state, 'No foe beside you — move into one, or let it lunge onto the ! and miss.');
  }
  else if (action.kind === 'gear') acted = useGear(state);
  else if (action.kind === 'retreat') {
    const foe = nearestEnemy(region(state).enemies, p, 6);
    if (!foe) { log(state, 'Nothing to retreat from.'); }
    else {
      const away = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [dx, dy])
        .filter(([dx, dy]) => !isBlocked(tileAt(state, p.x + dx, p.y + dy)) && !enemyAt(state, p.x + dx, p.y + dy))
        .sort((a, b) => dist({ x: p.x + b[0], y: p.y + b[1] }, foe) - dist({ x: p.x + a[0], y: p.y + a[1] }, foe))[0];
      if (away) { log(state, `You retreat from ${foe.name} — its announced move may now miss.`); acted = tryMove(state, away[0], away[1]); }
    }
  }
  else if (action.kind === 'interact') {
    const ch = tileAt(state, p.x, p.y);
    if (ch === '*' && state.pass.quest.kind === 'curse' && !state.questDone) {
      if (state.gear.salt === undefined) hurtPlayer(state, 4, 'the curse backlash', { ranged: true });
      if (state.phase === 'play') completeQuest(state);
      acted = true;
    } else if (ch === '!') { log(state, state.pass.quest.clue); acted = true; }
    else log(state, 'Nothing to use here. Enter works on the curse stone * and clue stone !.');
  }
  if (!acted || state.phase !== 'play') { if (acted) state.turn++; return; }
  state.turn++;
  p.stam = Math.min(p.maxStam, p.stam + 1);
  enemyPhase(state);
}

// ---- boot ----
const state = newRun(seedText);
const shot = params.get('shot');
if (shot) stageShot(state, shot, { log, refreshIntents, completeQuest, enterRegion });
render(state);

addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  if (state.phase !== 'play') {
    if (event.key === 'Enter') location.search = `?seed=${encodeURIComponent(state.seedText)}`;
    if (event.key.toLowerCase() === 'n') location.search = `?seed=${Math.floor(Math.random() * 90000) + 10000}`;
    return;
  }
  const action = keyToAction(event.key);
  if (!action) return;
  takeTurn(state, action);
  render(state);
});
