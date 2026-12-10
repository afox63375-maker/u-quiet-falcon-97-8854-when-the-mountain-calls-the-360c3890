// input.js — keyboard turns. Arrows, WASD and vi-keys all walk;
// bumping a beast strikes it. The letter keys are the tactical verbs
// the encounter menu prints: F strike, B brace, Q gear, R retreat.

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], z: [-1, 1], n: [1, 1], // b is brace, below
};

export function keyToAction(key) {
  if (key === 'b' || key === 'B') return { kind: 'brace' };
  if (key === 'f' || key === 'F') return { kind: 'strike' };
  if (key === 'q' || key === 'Q') return { kind: 'gear' };
  if (key === 'r' || key === 'R') return { kind: 'retreat' };
  if (key === '.' || key === ' ') return { kind: 'wait' };
  if (key === 'Enter') return { kind: 'interact' };
  const move = MOVES[key] || MOVES[key.toLowerCase()];
  if (move) return { kind: 'move', dx: move[0], dy: move[1] };
  return null;
}

export const CONTROLS_LINE =
  'Arrows/WASD/hjkl move · bump/F strike · B brace · Q gear trick · R retreat · . wait · Enter use';
