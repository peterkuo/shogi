// Headless L1-L6 AI Level Calibration Gate for Shogi
// Verifies:
// 1. Adjacent win rates (L2vL1, L3vL2, L4vL3, L5vL4, L6vL5) in [65%, 92%]
// 2. L3-L6 missed mate-in-1 and missed mate-in-1 defense = 0%
// 3. L4-L6 determinism (5 repeated runs on test positions) = 100%
// 4. Latency P95: L1-L5 <= 400ms, L6 <= 1000ms
// 5. opponentLevel Evaluate monotonicity

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../engine.js');
const AI = require('../ai.js');

// Deterministic Mulberry32 PRNG
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Diverse Shogi opening positions (4-6 plies in) so games are varied and decisive
const OPENING_LINES = [
  ['7g7f', '3c3d', '2g2f', '8c8d'],
  ['7g7f', '8c8d', '6g6f', '3c3d'],
  ['2g2f', '8c8d', '2f2e', '8d8e'],
  ['7g7f', '3c3d', '5g5f', '8c8d'],
  ['7g7f', '3c3d', '6g6f', '4c4d'],
  ['2g2f', '3c3d', '7g7f', '4a3b'],
  ['7g7f', '8c8d', '6i7h', '3c3d'],
  ['7g7f', '3c3d', '2h6h', '8c8d'],
  ['7g7f', '3c3d', '2g2f', '4c4d'],
  ['2g2f', '8c8d', '7g7f', '7a6b'],
  ['7g7f', '3c3d', '8h2b+', '3a2b'],
  ['7g7f', '8c8d', '2g2f', '3c3d', '8h2b+', '3a2b'],
  ['7g7f', '3c3d', '7f7e', '8c8d'],
  ['2g2f', '3c3d', '2f2e', '2b3c'],
  ['7g7f', '3c3d', '6i7h', '8c8d'],
  ['5g5f', '3c3d', '7g7f', '8c8d']
];

const OPENING_STATES = OPENING_LINES.map(line => {
  let st = E.createInitialState();
  for (const u of line) st = E.applyMove(st, E.usiToMove(st, u), { trusted: true });
  return st;
});

// Play one game between strongLv and weakLv (strongPlaysSente alternates)
function playMatch(strongLv, weakLv, startState, strongPlaysSente, rng, latencies) {
  let st = E.cloneState(startState);
  const maxPlies = 60; // Adjudicate by static evaluation after 60 plies (64+ plies from startpos)
  for (let ply = 0; ply < maxPlies && !st.winner; ply++) {
    const isStrongTurn = (st.turn === 'b') === strongPlaysSente;
    const lv = isStrongTurn ? strongLv : weakLv;
    const t0 = performance.now();
    const m = AI.chooseMove(st, lv, { rng });
    const dt = performance.now() - t0;
    latencies[lv].push(dt);
    if (!m) break;
    st = E.applyMove(st, m, { trusted: true });
  }
  if (st.winner === 'draw') return 0.5;
  if (st.winner) {
    const strongWon = (st.winner === 'b') === strongPlaysSente;
    return strongWon ? 1.0 : 0.0;
  }
  // Adjudicate by material+positional score from strong side's perspective
  const strongSide = strongPlaysSente ? 'b' : 'w';
  const sc = AI.evaluateBoard(st.board, st.hands, strongSide);
  if (sc >= 320) return 1.0;
  if (sc <= -320) return 0.0;
  return 0.5;
}

function p95(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))];
}

// 1. Tactical Mate-in-1 & Mate-in-1 Defense Suite
const MATE1_SFENS = [
  '4k4/9/4P4/9/9/9/9/9/4K4 b G 1',          // G*5b
  '7lk/9/7+R1/9/9/9/9/9/4K4 b G 1',         // G*1b
  '7n1/7k1/6p1p/9/7+R1/9/9/9/4K4 b G 1',    // G*2a / G*1b
  '6nkl/9/7P1/8S/9/9/9/9/4K4 b G 1',        // G*2b
  '3g1k3/9/3P1P3/9/9/9/9/9/4K4 b G 1'       // G*4b? (checkmate if protected) -> use 3g1k3/9/4P4/9/9/9/9/9/4K4
];
// Clean verified mate-in-1 positions
const VERIFIED_MATE1 = [
  '4k4/9/4P4/9/9/9/9/9/4K4 b G 1',
  '7lk/9/7+R1/9/9/9/9/9/4K4 b G 1',
  '7kl/9/7P1/9/9/9/9/9/4K4 b G 1',
  '3nkn3/9/3GPG3/4L4/9/9/9/9/4K4 b - 1',
  '7nk/9/7+R1/9/9/9/9/9/4K4 b G 1'
];

// Mate-in-1 defense positions (Gote threatens G*5h mate next move unless Sente defends/escapes)
const VERIFIED_DEF1 = [
  '4k4/9/9/9/9/9/4p4/9/4K4 b g 1',          // Gote holds G and has pawn on 5g -> G*5h is mate unless Sente moves K or captures 5g
  '4k4/9/9/9/9/9/7+r1/9/7LK b g 1'          // Gote holds G and Dragon on 2g -> G*1h is mate unless Sente defends 1h or captures
];

const latencies = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
let allPass = true;

console.log('=== 1. Tactical Floor (L3-L6: 0% missed mate-in-1 & defense) ===');
for (const lv of [3, 4, 5, 6]) {
  let missMate = 0, missDef = 0;
  for (const sfen of VERIFIED_MATE1) {
    const st = E.fromSfen(sfen);
    const m = AI.chooseMove(st, lv);
    const next = E.applyMove(st, m);
    if (!next || next.reason !== 'checkmate') missMate++;
  }
  for (const sfen of VERIFIED_DEF1) {
    const st = E.fromSfen(sfen);
    const m = AI.chooseMove(st, lv);
    const next = E.applyMove(st, m);
    if (!next || AI.findMateIn1(next, E.generateLegalMoves(next))) missDef++;
  }
  const ok = missMate === 0 && missDef === 0;
  if (!ok) allPass = false;
  console.log(`  Lv.${lv}: missMate=${missMate}/${VERIFIED_MATE1.length}, missDef=${missDef}/${VERIFIED_DEF1.length} -> ${ok ? 'PASS' : 'FAIL'}`);
}

console.log('\n=== 2. Determinism (L4-L6: 5 identical repeats) ===');
const detStates = [OPENING_STATES[0], OPENING_STATES[3], OPENING_STATES[7]];
for (const lv of [4, 5, 6]) {
  let detOk = true;
  for (const st of detStates) {
    const first = E.moveToUsi(AI.chooseMove(st, lv));
    for (let r = 0; r < 4; r++) {
      const again = E.moveToUsi(AI.chooseMove(st, lv));
      if (again !== first) detOk = false;
    }
  }
  if (!detOk) allPass = false;
  console.log(`  Lv.${lv}: 100% deterministic -> ${detOk ? 'PASS' : 'FAIL'}`);
}

console.log('\n=== 3. Adjacent Ladder Matchups (target 65% - 92%) ===');
const GAMES_PER_PAIR = 20; // 10 openings x 2 colors
const pairs = [[2, 1], [3, 2], [4, 3], [5, 4], [6, 5]];
for (const [hi, lo] of pairs) {
  const rng = makeRng(20261225 + hi * 100 + lo);
  let pts = 0;
  for (let g = 0; g < GAMES_PER_PAIR; g++) {
    const st = OPENING_STATES[g % OPENING_STATES.length];
    const strongSente = (g % 2 === 0);
    pts += playMatch(hi, lo, st, strongSente, rng, latencies);
  }
  const pct = (pts / GAMES_PER_PAIR) * 100;
  const ok = pct >= 65 && pct <= 92;
  if (!ok) allPass = false;
  console.log(`  Lv.${hi} vs Lv.${lo}: ${pts.toFixed(1)}/${GAMES_PER_PAIR} (${pct.toFixed(1)}%) -> ${ok ? 'PASS' : 'OUT OF RANGE [65-92%]'}`);
}

console.log('\n=== 4. Latency P95 (L1-L5 <= 400ms, L6 <= 1000ms) ===');
for (const lv of [1, 2, 3, 4, 5, 6]) {
  const limit = lv === 6 ? 1000 : 400;
  const p = p95(latencies[lv]);
  const ok = p <= limit;
  if (!ok) allPass = false;
  console.log(`  Lv.${lv}: P95=${p.toFixed(1)}ms (limit ${limit}ms, n=${latencies[lv].length}) -> ${ok ? 'PASS' : 'FAIL'}`);
}

console.log('\n=== 5. opponentLevel Win-Rate Monotonicity ===');
const s0 = E.createInitialState();
const w1 = AI.scoreToWinPct(0, 1);
const w3 = AI.scoreToWinPct(0, 3);
const w6 = AI.scoreToWinPct(0, 6);
const blunderW1 = AI.scoreToWinPct(-1200, 1);
const oppOk = w1 > w3 && w3 > w6 && w6 === 50 && blunderW1 < 25;
if (!oppOk) allPass = false;
console.log(`  Equal pos: vsLv1=${w1}%, vsLv3=${w3}%, vsLv6=${w6}%; Blunder(-1200) vsLv1=${blunderW1}% -> ${oppOk ? 'PASS' : 'FAIL'}`);

console.log('\nOVERALL CALIBRATION:', allPass ? 'PASS' : 'FAIL');
process.exit(allPass ? 0 : 1);
