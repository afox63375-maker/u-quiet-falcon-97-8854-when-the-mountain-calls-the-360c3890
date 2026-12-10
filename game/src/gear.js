// gear.js — the four pieces of climbing gear hidden in the pass.
// Each one opens a locked gate on the safe road (the long way round is
// always open, but guarded), and each one is also a weapon in a pinch:
// press Q to spend a charge on its active trick.

export const GEAR = {
  crampons: {
    id: 'crampons', name: 'Crampons', glyph: 'v', color: '#9fd8ff',
    unlocks: 'opens the ICE GATE; ice costs no stamina',
    active: 'Spike Kick', activeText: 'kick nearest foe for 4 and knock it back',
    charges: 2,
  },
  rope: {
    id: 'rope', name: 'Rope & Pitons', glyph: '&', color: '#ffd28a',
    unlocks: 'opens the CHASM GATE; cross rubble safely',
    active: 'Rope Snare', activeText: 'root nearest foe for 2 turns',
    charges: 2,
  },
  lantern: {
    id: 'lantern', name: 'Storm Lantern', glyph: 'o', color: '#ffe66d',
    unlocks: 'opens the DARK GATE; lights the cave',
    active: 'Lantern Flare', activeText: 'blind every foe beside you for 1 turn',
    charges: 2,
  },
  salt: {
    id: 'salt', name: 'Salt Pouch', glyph: 'p', color: '#f2f2f2',
    unlocks: 'opens the WARD GATE; wraith spit cannot hurt you',
    active: 'Salt Throw', activeText: 'burn nearest foe for 5 (9 vs wraiths)',
    charges: 2,
  },
};

export const GEAR_IDS = Object.keys(GEAR);

// Which gate each biome locks, and the words the locked gate shows.
export const GATES = {
  ice:    { gear: 'crampons', label: 'ICE GATE',    needs: 'needs Crampons v' },
  chasm:  { gear: 'rope',     label: 'CHASM GATE',  needs: 'needs Rope & Pitons &' },
  dark:   { gear: 'lantern',  label: 'DARK GATE',   needs: 'needs Storm Lantern o' },
  ward:   { gear: 'salt',     label: 'WARD GATE',   needs: 'needs Salt Pouch p' },
};
