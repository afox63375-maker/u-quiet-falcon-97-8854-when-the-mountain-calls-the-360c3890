// render.js — drawing the pass so the whole game reads at a glance:
// the ASCII map, a panel that always names the seed, region, quest,
// true clue and gear, the nine-region pass strip, and an encounter
// menu that prints the enemy's announced intent beside your options
// with their costs — the tactical choice, on screen, every turn.

import { GEAR, GEAR_IDS } from './gear.js';
import { nearestEnemy } from './enemies.js';
import { CONTROLS_LINE } from './input.js';

const TILE_COLORS = {
  '#': '#54677c', 'T': '#3f9e4d', '.': '#9a8a6d', ',': '#7d8a4f',
  '^': '#ffc94d', '~': '#4db2ff', '=': '#bfefff', ':': '#8d7fb8',
  '%': '#e07b39', '+': '#ff5252', '/': '#69f0ae', '<': '#4dd0e1',
  '>': '#4dd0e1', '*': '#ffe66d', '!': '#ff6bce',
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function mapHtml(state) {
  const region = state.pass.regions[state.regionIdx];
  const p = state.player;
  const dark = region.biome === 'dark' && state.gear.lantern === undefined;
  const targets = new Map();
  for (const e of region.enemies) {
    if (e.intent && (e.intent.kind === 'lunge' || e.intent.kind === 'charge')) {
      targets.set(e.intent.tx + ',' + e.intent.ty, e);
    }
  }
  const items = new Map(region.items.map((i) => [i.x + ',' + i.y, i]));
  let html = '';
  for (let y = 0; y < region.tiles.length; y++) {
    for (let x = 0; x < region.tiles[y].length; x++) {
      let ch = region.tiles[y][x];
      let color = TILE_COLORS[ch] || '#ccc';
      let cls = 'cell';
      const item = items.get(x + ',' + y);
      if (item) {
        if (item.kind === 'gear') { ch = GEAR[item.gear].glyph; color = GEAR[item.gear].color; cls += ' gear'; }
        else { ch = 'h'; color = '#8aff8a'; }
      }
      const foe = region.enemies.find((e) => e.x === x && e.y === y);
      if (foe) {
        ch = foe.glyph; color = foe.color; cls += ' foe';
        if (foe.exposed) cls += ' exposed';
      }
      if (targets.has(x + ',' + y) && !(x === p.x && y === p.y)) {
        ch = '!'; color = '#fff'; cls += ' target';
      }
      if (x === p.x && y === p.y) { ch = '@'; color = '#ffffff'; cls += ' player'; }
      if (dark && Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) > 5) cls += ' dim';
      html += `<span class="${cls}" style="color:${color}">${esc(ch)}</span>`;
    }
    html += '\n';
  }
  return html;
}

function passStripHtml(state) {
  // The nine regions as a snake: home at 1, the quest at 9.
  const order = [0, 1, 2, 5, 4, 3, 6, 7, 8];
  const cells = order.map((i) => {
    const r = state.pass.regions[i];
    const here = i === state.regionIdx;
    const mark = here ? '@ YOU' : i === 8 ? '★ QUEST' : i === 0 ? '⌂ HOME' : r.visited ? '✓ seen' : '· ?';
    const gate = r.gate ? (r.gate.open ? ' gate open' : ' 🔒' + r.gate.label.split(' ')[0]) : '';
    return `<div class="passcell${here ? ' here' : ''}${r.visited ? ' seen' : ''}">
      <b>${i + 1}. ${esc(r.name)}</b><span>${mark}${gate}</span></div>`;
  }).join('');
  return `<div class="passstrip">${cells}</div>`;
}

function panelHtml(state) {
  const region = state.pass.regions[state.regionIdx];
  const p = state.player;
  const quest = state.pass.quest;
  const gearRows = GEAR_IDS.map((id) => {
    const g = GEAR[id];
    const carried = state.gear[id] !== undefined;
    return `<div class="gearline${carried ? ' carried' : ''}">${carried ? '✓' : '○'} <b style="color:${g.color}">${g.glyph} ${g.name}</b>` +
      (carried ? ` <span class="dim">Q×${state.gear[id]}</span>` : '') +
      `<br><span class="sub">${g.unlocks}</span></div>`;
  }).join('');
  const here = [];
  const gearHere = region.items.find((i) => i.kind === 'gear');
  if (gearHere) here.push(`GEAR HERE: ${GEAR[gearHere.gear].glyph} ${GEAR[gearHere.gear].name}`);
  if (region.gate && !region.gate.open) {
    here.push(state.gear[region.gate.gear] !== undefined
      ? `${region.gate.label} + ahead — your ${GEAR[region.gate.gear].name} opens it. Step onto the +!`
      : `${region.gate.label} locked — ${region.gate.needs}, or the guarded rubble breach %`);
  }
  if (region.biome === 'dark' && state.gear.lantern === undefined) here.push('DARK: you see only 5 tiles without the Storm Lantern o');
  const hpBar = '█'.repeat(Math.max(0, Math.round(p.hp / 2))) + '░'.repeat(Math.max(0, 10 - Math.round(p.hp / 2)));
  const stBar = '█'.repeat(p.stam) + '░'.repeat(p.maxStam - p.stam);
  return `
    <div class="seedline">SEED <b>${esc(state.seedText)}</b> · REGION <b>${state.regionIdx + 1}/9</b> · TURN <b>${state.turn}</b></div>
    <div class="regionname">${esc(region.name)}${state.changed ? ' <span class="night">— NIGHT, PASS CHANGED</span>' : ''}</div>
    ${passStripHtml(state)}
    <div class="quest"><span class="qlabel">QUEST</span> <b>${esc(quest.title)}</b>${state.questDone ? ' <span class="done">✓ DONE — WALK HOME WEST</span>' : ''}
      <div class="sub">${esc(quest.objective)}</div>
      <div class="clue">${esc(quest.clue)}</div>
    </div>
    <div class="vitals">HP <span class="hp">${hpBar}</span> <b>${Math.max(0, p.hp)}/${p.maxHp}</b>
      &nbsp; STAMINA <span class="st">${stBar}</span> <b>${p.stam}/${p.maxStam}</b>
      &nbsp; KILLS <b>${state.kills}</b>${p.braced ? ' &nbsp;<b class="braced">BRACED</b>' : ''}</div>
    <div class="gearbox"><span class="qlabel">GEAR — found in the pass, gates the danger</span>${gearRows}</div>
    ${here.length ? `<div class="here">${here.map(esc).join('<br>')}</div>` : ''}
    <div class="legend"># rock · T pine · ^ high ground (+2 strike, lunges miss) · ~ water · = ice · % rubble · + locked gate · / open · &lt; west · &gt; east · * quest · ! clue · h herb</div>
    <div class="credits">Credits: all ASCII art drawn by this game's own code — no asset packs, no libraries. An original roguelike.</div>`;
}

function choicesHtml(state) {
  const region = state.pass.regions[state.regionIdx];
  const p = state.player;
  const foe = nearestEnemy(region.enemies, p, 4);
  const banner = state.changed
    ? `<div class="banner">⚠ THE PASS HAS CHANGED: night, avalanche %, risen rivers, prowlers P — home is west!</div>` : '';
  if (!foe) {
    const gate = region.gate && !region.gate.open
      ? `The ${region.gate.label} (+) ${region.gate.needs} — or fight through the rubble breach %.`
      : 'No beast near. East &gt; climbs toward region 9; west &lt; leads home.';
    return banner + `<div class="intent calm">The pass is quiet here. ${gate}</div>
      <div class="options">
        <span><b>Arrows/WASD</b> walk (bump = strike)</span>
        <span><b>B</b> brace &amp; recover stamina</span>
        <span><b>.</b> wait</span>
        <span><b>Enter</b> use clue ! / curse stone *</span>
      </div>`;
  }
  const intent = foe.intent?.label || `${foe.name} watches you`;
  const onTarget = foe.intent && (foe.intent.kind === 'lunge' || foe.intent.kind === 'charge')
    && foe.intent.tx === p.x && foe.intent.ty === p.y;
  const highNear = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .some(([dx, dy]) => region.tiles[p.y + dy]?.[p.x + dx] === '^');
  const gearId = ['salt', 'lantern', 'rope', 'crampons'].find((g) => (state.gear[g] ?? 0) > 0);
  const strikeNote = foe.exposed ? 'EXPOSED: 5–7 dmg!' : '2–4 dmg, costs 2 stamina';
  return banner + `<div class="intent">⚔ <b style="color:${foe.color}">${foe.glyph} ${esc(foe.name)}</b> HP ${foe.hp}/${foe.maxHp} — NEXT: <b>${esc(intent)}</b>${onTarget ? ' <span class="warn">You stand on the ! tile!</span>' : ''}</div>
    <div class="options">
      <span><b>Step aside</b> ${onTarget ? 'off the ! — it lunges past, EXPOSED (+3)' : 'to change what its move hits'}</span>
      <span><b>F Strike</b> ${strikeNote}</span>
      <span><b>B Brace</b> halve damage, +4 stamina</span>
      ${highNear ? '<span><b>^ High ground</b> beside you: lunges miss, +2 strike</span>' : ''}
      <span><b>Q Gear</b> ${gearId ? `${GEAR[gearId].active}: ${GEAR[gearId].activeText} (×${state.gear[gearId]})` : 'no charges — find gear!'}</span>
      <span><b>R Retreat</b> gain distance; it must stalk after you</span>
    </div>`;
}

function outcomeHtml(state) {
  if (state.phase === 'play') return '';
  const won = state.phase === 'won';
  const visited = state.pass.regions.filter((r) => r.visited).length;
  const gear = GEAR_IDS.filter((id) => state.gear[id] !== undefined)
    .map((id) => GEAR[id].name).join(', ') || 'none';
  return `<div class="outcome">
    <pre class="mountain">        /\\
       /  \\      /\\
      / /\\ \\    /  \\
     / /  \\ \\  / /\\ \\
    /_/____\\_\\/_/____\\_</pre>
    <h1>${won ? '🏔 THE MOUNTAIN LETS YOU GO' : '💀 THE MOUNTAIN KEEPS YOU'}</h1>
    <div class="cause">${esc(state.cause)}</div>
    <table>
      <tr><td>Outcome</td><td><b>${won ? 'VICTORY — quest done, home safe' : 'DEATH — permadeath, the run ends'}</b></td></tr>
      <tr><td>Seed</td><td>${esc(state.seedText)} (same seed = same pass, same quest)</td></tr>
      <tr><td>Quest</td><td>${esc(state.pass.quest.title)} — ${state.questDone ? '✓ completed' : '✗ unfinished'}</td></tr>
      <tr><td>Regions</td><td>${visited}/9 visited, ended in region ${state.regionIdx + 1} (${esc(state.pass.regions[state.regionIdx].name)})</td></tr>
      <tr><td>Turns / kills</td><td>${state.turn} turns · ${state.kills} beasts felled</td></tr>
      <tr><td>Gear carried</td><td>${esc(gear)}</td></tr>
      <tr><td>Return journey</td><td>${state.changed ? 'The pass changed: night, avalanche, flood, prowlers' : 'Never began'}</td></tr>
    </table>
    <div class="again">Enter — climb seed ${esc(state.seedText)} again &nbsp;·&nbsp; N — new seed, new quest</div>
    <div class="credits">Credits: all ASCII art drawn by this game's own code — no asset packs, no libraries. An original roguelike.</div>
  </div>`;
}

export function render(state) {
  document.body.classList.toggle('night', state.changed);
  document.getElementById('map').innerHTML = mapHtml(state);
  document.getElementById('panel').innerHTML = panelHtml(state);
  document.getElementById('choices').innerHTML = choicesHtml(state);
  document.getElementById('log').innerHTML =
    state.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join('');
  document.getElementById('controls').textContent = CONTROLS_LINE;
  const outcome = document.getElementById('outcome');
  outcome.innerHTML = outcomeHtml(state);
  outcome.style.display = state.phase === 'play' ? 'none' : 'flex';
}
