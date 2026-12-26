// Comprehensive 6-Gate Quality Audit Test Suite for Shogi (MIT)
// Gate 1: Independent Reference Model Differential Testing (thousands of plies, fixed seed)
// Gate 2: Property-Based Invariants & 180-Degree Board Symmetry
// Gate 3: Rules, Tsume-Shogi, Classics, SFEN/KIF/CSA & AI Tactical Regression
// Gate 5: P2P Fault Injection & Adversarial Tests

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const E = require('../engine.js');
const AI = require('../ai.js');
const C = require('../classics.js');
const fs = require('node:fs');
const vm = require('node:vm');

// Load BoardPvP in VM context
const pvpCtx = {};
vm.runInNewContext(fs.readFileSync(new URL('../pvp.js', import.meta.url), 'utf8') + '\nthis.BoardPvP = BoardPvP;', pvpCtx);
const BoardPvP = pvpCtx.BoardPvP;

// =========================================================================
// Independent Clean-Room Shogi Reference Model (does NOT reuse E internals)
// =========================================================================
function refMakeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function refAttacked(board, targetSq, bySide) {
  const tr = Math.floor(targetSq / 9), tc = targetSq % 9;
  const sign = bySide === 'b' ? 1 : -1;
  const dir = sign === 1 ? -1 : 1; // forward dr
  for (let sq = 0; sq < 81; sq++) {
    const p = board[sq];
    if (p === 0 || (p > 0) !== (sign > 0)) continue;
    const pt = Math.abs(p);
    const r = Math.floor(sq / 9), c = sq % 9;
    const dr = tr - r, dc = tc - c;
    if (pt === 1) { // Pawn
      if (dr === dir && dc === 0) return true;
    } else if (pt === 2) { // Lance
      if (dc === 0 && Math.sign(dr) === dir) {
        let ok = true;
        for (let rr = r + dir; rr !== tr; rr += dir) if (board[rr * 9 + c] !== 0) { ok = false; break; }
        if (ok) return true;
      }
    } else if (pt === 3) { // Knight
      if (dr === 2 * dir && Math.abs(dc) === 1) return true;
    } else if (pt === 4) { // Silver
      if ((dr === dir && Math.abs(dc) <= 1) || (dr === -dir && Math.abs(dc) === 1)) return true;
    } else if (pt === 5 || pt === 9 || pt === 10 || pt === 11 || pt === 12) { // Gold & Pro-Gold
      if (Math.abs(dr) <= 1 && Math.abs(dc) <= 1 && !(dr === -dir && Math.abs(dc) === 1) && !(dr === 0 && dc === 0)) return true;
    } else if (pt === 8) { // King
      if (Math.abs(dr) <= 1 && Math.abs(dc) <= 1 && !(dr === 0 && dc === 0)) return true;
    } else if (pt === 6 || pt === 14) { // Bishop / Horse
      if (Math.abs(dr) === Math.abs(dc) && dr !== 0) {
        const sr = Math.sign(dr), sc = Math.sign(dc);
        let ok = true, rr = r + sr, cc = c + sc;
        while (rr !== tr || cc !== tc) { if (board[rr * 9 + cc] !== 0) { ok = false; break; } rr += sr; cc += sc; }
        if (ok) return true;
      }
      if (pt === 14 && Math.abs(dr) + Math.abs(dc) === 1) return true;
    } else if (pt === 7 || pt === 15) { // Rook / Dragon
      if ((dr === 0 || dc === 0) && (dr !== 0 || dc !== 0)) {
        const sr = Math.sign(dr), sc = Math.sign(dc);
        let ok = true, rr = r + sr, cc = c + sc;
        while (rr !== tr || cc !== tc) { if (board[rr * 9 + cc] !== 0) { ok = false; break; } rr += sr; cc += sc; }
        if (ok) return true;
      }
      if (pt === 15 && Math.abs(dr) === 1 && Math.abs(dc) === 1) return true;
    }
  }
  return false;
}

function refKingInCheck(board, side) {
  const k = side === 'b' ? 8 : -8;
  const ksq = board.indexOf(k);
  if (ksq < 0) return false;
  return refAttacked(board, ksq, side === 'b' ? 'w' : 'b');
}

function refLegalUsiSet(state) {
  const board = state.board;
  const side = state.turn;
  const opp = side === 'b' ? 'w' : 'b';
  const sign = side === 'b' ? 1 : -1;
  const dir = sign === 1 ? -1 : 1;
  const inZone = r => (side === 'b' ? r <= 2 : r >= 6);
  const canPro = pt => pt >= 1 && pt <= 7 && pt !== 5;
  const mustPro = (pt, r) => ((pt === 1 || pt === 2) && (side === 'b' ? r === 0 : r === 8)) || (pt === 3 && (side === 'b' ? r <= 1 : r >= 7));
  const out = new Set();

  function tryBoardMove(from, to, pt) {
    const fromR = Math.floor(from / 9), toR = Math.floor(to / 9);
    const promos = (canPro(pt) && (inZone(fromR) || inZone(toR)))
      ? (mustPro(pt, toR) ? [true] : [true, false])
      : [false];
    for (const pro of promos) {
      const nb = new Int8Array(board);
      nb[from] = 0;
      nb[to] = sign * (pro ? (pt | 8) : pt);
      if (!refKingInCheck(nb, side)) {
        out.add(E.sqToUsi(from) + E.sqToUsi(to) + (pro ? '+' : ''));
      }
    }
  }

  // Board moves
  for (let sq = 0; sq < 81; sq++) {
    const p = board[sq];
    if (p === 0 || (p > 0) !== (sign > 0)) continue;
    const pt = Math.abs(p);
    const r = Math.floor(sq / 9), c = sq % 9;
    const step = (nr, nc) => {
      if (nr < 0 || nr > 8 || nc < 0 || nc > 8) return false;
      const nsq = nr * 9 + nc;
      const t = board[nsq];
      if (t !== 0 && (t > 0) === (sign > 0)) return false;
      tryBoardMove(sq, nsq, pt);
      return t === 0;
    };
    const slide = (dr, dc) => { let nr = r + dr, nc = c + dc; while (step(nr, nc)) { nr += dr; nc += dc; } };
    if (pt === 1) step(r + dir, c);
    else if (pt === 2) slide(dir, 0);
    else if (pt === 3) { step(r + 2 * dir, c - 1); step(r + 2 * dir, c + 1); }
    else if (pt === 4) { for (const [dr, dc] of [[dir, -1], [dir, 0], [dir, 1], [-dir, -1], [-dir, 1]]) step(r + dr, c + dc); }
    else if (pt === 5 || (pt >= 9 && pt <= 12)) { for (const [dr, dc] of [[dir, -1], [dir, 0], [dir, 1], [0, -1], [0, 1], [-dir, 0]]) step(r + dr, c + dc); }
    else if (pt === 8) { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) step(r + dr, c + dc); }
    else if (pt === 6 || pt === 14) {
      for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) slide(dr, dc);
      if (pt === 14) for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) step(r + dr, c + dc);
    } else if (pt === 7 || pt === 15) {
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) slide(dr, dc);
      if (pt === 15) for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) step(r + dr, c + dc);
    }
  }

  // Drops
  for (let pt = 1; pt <= 7; pt++) {
    if (state.hands[side][pt] <= 0) continue;
    for (let sq = 0; sq < 81; sq++) {
      if (board[sq] !== 0) continue;
      const r = Math.floor(sq / 9), c = sq % 9;
      if (mustPro(pt, r)) continue;
      if (pt === 1) {
        let nifu = false;
        for (let rr = 0; rr < 9; rr++) if (board[rr * 9 + c] === sign * 1) nifu = true;
        if (nifu) continue;
      }
      const nb = new Int8Array(board);
      nb[sq] = sign * pt;
      if (refKingInCheck(nb, side)) continue;
      // Uchifuzume check
      if (pt === 1) {
        const oppK = nb.indexOf(-sign * 8);
        if (oppK >= 0 && Math.floor(oppK / 9) === r + dir && (oppK % 9) === c) {
          // Check if opp has any legal board move in nb
          const dummyState = { board: nb, hands: { b: new Int8Array(8), w: new Int8Array(8) }, turn: opp };
          if (refLegalUsiSet(dummyState).size === 0) continue;
        }
      }
      out.add(E.TYPE_TO_CHAR[pt] + '*' + E.sqToUsi(sq));
    }
  }
  return out;
}

// =========================================================================
// Gate 1: Differential Testing (Independent Reference Model)
// =========================================================================
test('Gate 1: Differential test vs independent Reference Model (150 random games / ~4000 plies)', () => {
  const rng = refMakeRng(424242);
  let totalPlies = 0;
  for (let g = 0; g < 150; g++) {
    let st = E.createInitialState();
    for (let ply = 0; ply < 35 && !st.winner; ply++) {
      const engMoves = E.generateLegalMoves(st);
      const engSet = new Set(engMoves.map(m => E.moveToUsi(m)));
      const refSet = refLegalUsiSet(st);
      assert.equal(engSet.size, refSet.size, `Game ${g} ply ${ply} SFEN=${E.toSfen(st)} size mismatch`);
      for (const u of refSet) assert.ok(engSet.has(u), `Missing move ${u} at ${E.toSfen(st)}`);
      if (engMoves.length === 0) break;
      // Prefer captures/drops slightly to exercise promotion, hands, Nifu, Uchifuzume
      const caps = engMoves.filter(m => m.captured !== 0 || m.drop !== 0 || m.promote);
      const pool = (caps.length > 0 && rng() < 0.45) ? caps : engMoves;
      const pick = pool[Math.floor(rng() * pool.length)];
      st = E.applyMove(st, pick, { trusted: true });
      totalPlies++;
    }
  }
  assert.ok(totalPlies >= 3500, `Expected >= 3500 differential plies, got ${totalPlies}`);
});

// =========================================================================
// Gate 2: Property-Based Invariants & 180-Degree Symmetry
// =========================================================================
test('Gate 2: Piece conservation (40 pieces), SFEN/KIF/CSA roundtrip, terminal lock & 180-deg symmetry', () => {
  const rng = refMakeRng(998877);
  let st = E.createInitialState();
  const stack = [st];
  const played = [];

  for (let i = 0; i < 60 && !st.winner; i++) {
    // 1. Piece conservation: always 40 pieces total
    let total = 0;
    for (let sq = 0; sq < 81; sq++) if (st.board[sq] !== 0) total++;
    for (let pt = 1; pt <= 7; pt++) total += st.hands.b[pt] + st.hands.w[pt];
    assert.equal(total, 40, `Piece conservation broken at ply ${i}`);

    // 2. SFEN round-trip
    const sfen = E.toSfen(st);
    const parsed = E.fromSfen(sfen);
    assert.equal(E.toSfen(parsed), sfen);
    assert.equal(parsed.hash, st.hash);

    // 3. 180-degree board rotation symmetry: legal move count must be 100% identical
    const rot = E.rotate180(st);
    const m1 = E.generateLegalMoves(st);
    const m2 = E.generateLegalMoves(rot);
    assert.equal(m1.length, m2.length, `180-deg symmetry broken at ply ${i}`);

    const pick = m1[Math.floor(rng() * m1.length)];
    played.push(pick);
    st = E.applyMove(st, pick, { trusted: true });
    stack.push(st);
  }

  // KIF & CSA export + re-import exact state match
  const kif = E.exportKif(E.INITIAL_SFEN, played);
  const csa = E.exportCsa(E.INITIAL_SFEN, played);
  const fromKif = E.parseRecord(kif);
  const fromCsa = E.parseRecord(csa);
  assert.ok(fromKif.ok, 'KIF roundtrip failed');
  assert.ok(fromCsa.ok, 'CSA roundtrip failed');
  assert.equal(E.toSfen(fromKif.finalState), E.toSfen(st));
  assert.equal(E.toSfen(fromCsa.finalState), E.toSfen(st));

  // Promoted piece capture must unpromote into hand
  const capPro = E.fromSfen('4k4/9/4+p4/4G4/9/9/9/9/4K4 b - 1');
  const afterCap = E.applyMove(capPro, E.usiToMove(capPro, '5d5c'));
  assert.equal(afterCap.hands.b[E.PAWN], 1, 'Captured Tokin must become unpromoted Pawn in hand');

  // Terminal lock test on a non-checkmate terminal state (Impasse win where legal moves still exist)
  const impTerm = E.declareImpasse(E.fromSfen('KRRRRBBBB/PPPPPP3/9/9/9/9/9/9/4k4 b - 1'));
  const wouldBeLegal = E.generateLegalMoves(impTerm)[0];
  assert.ok(wouldBeLegal);
  assert.equal(E.applyMove(impTerm, wouldBeLegal), null, 'Terminal lock must reject moves after game end');
});

// =========================================================================
// Gate 3: Shogi Special Rules (Nifu, Uchifuzume, Sennichite, Perpetual Check, Nyugyoku) & Classics
// =========================================================================
test('Gate 3: Nifu, Uchifuzume vs Tsuki-fuzume, Sennichite, Perpetual Check & Nyugyoku', () => {
  // Nifu: Sente has unpromoted pawn on file 5, cannot drop pawn on file 5, CAN drop if file 5 has promoted pawn (+P)
  const nifuSt = E.fromSfen('4k4/9/9/9/4P4/9/9/9/4K4 b P 1');
  assert.equal(E.usiToMove(nifuSt, 'P*5c'), null, 'Nifu must be illegal');
  assert.ok(E.usiToMove(nifuSt, 'P*4c'), 'Drop pawn on other file must be legal');
  const tokinSt = E.fromSfen('4k4/9/9/9/4+P4/9/9/9/4K4 b P 1');
  assert.ok(E.usiToMove(tokinSt, 'P*5c'), 'Pawn drop on file with Tokin (+P) must be legal');

  // Uchifuzume: dropping pawn at 5b mates -> ILLEGAL; moving pawn from 5c to 5b mates -> LEGAL!
  const uchiSt = E.fromSfen('3nkn3/9/4G4/9/9/9/9/9/4K4 b P 1');
  assert.equal(E.usiToMove(uchiSt, 'P*5b'), null, 'Uchifuzume (drop pawn mate) must be illegal');
  const tsukiSt = E.fromSfen('3nkn3/9/3GPG3/4L4/9/9/9/9/4K4 b - 1');
  const tsukiMove = E.usiToMove(tsukiSt, '5c5b');
  assert.ok(tsukiMove, 'Tsuki-fuzume (push pawn mate) must be legal');
  assert.equal(E.applyMove(tsukiSt, tsukiMove).reason, 'checkmate');

  // Sennichite (4-fold non-check repetition -> draw)
  let rep = E.createInitialState();
  const cycle = ['2h3h', '8b7b', '3h2h', '7b8b'];
  for (let k = 0; k < 3; k++) {
    for (const u of cycle) rep = E.applyMove(rep, E.usiToMove(rep, u));
  }
  assert.equal(rep.winner, 'draw');
  assert.equal(rep.reason, 'sennichite');

  // Perpetual Check Sennichite (Sente continuously checks -> Sente loses!)
  let pc = E.fromSfen('4k4/9/9/9/4R4/9/9/9/4K4 b - 1');
  const pcCycle = ['5e5b', '5a4a', '5b4b', '4a5a', '4b5b', '5a4a', '5b4b', '4a5a', '4b5b', '5a4a', '5b4b', '4a5a'];
  // Wait: simpler exact 4-ply perpetual check cycle starting from 5a/5b:
  let pc2 = E.fromSfen('4k4/9/9/9/9/9/9/9/4K4 b R 1');
  pc2 = E.applyMove(pc2, E.usiToMove(pc2, 'R*5e')); // 1st time? No, start after drop:
  let pc3 = E.fromSfen('3k5/9/3R5/9/9/9/9/9/4K4 b - 1'); // Sente Rook on 6c checking? Wait 6a=k, 6c=R -> 6a is already in check!
  let pc4 = E.fromSfen('3k5/9/4R4/9/9/9/9/9/4K4 b - 1'); // k on 6a, R on 5c (not check)
  const pMoves = ['5c6c', '6a5a', '6c5c', '5a6a'];
  for (let k = 0; k < 4 && !pc4.winner; k++) {
    for (const u of pMoves) {
      if (pc4.winner) break;
      pc4 = E.applyMove(pc4, E.usiToMove(pc4, u));
    }
  }
  assert.equal(pc4.winner, 'w', 'Perpetual checker (Sente) must lose');
  assert.equal(pc4.reason, 'perpetual_check');

  // Nyugyoku Impasse Declaration (Sente King + 10 pieces in enemy zone, >=28 pts)
  const imp = E.fromSfen('KRRRRBBBB/PPPPPP3/9/9/9/9/9/9/4k4 b - 1');
  assert.equal(E.canDeclareImpasse(imp), true);
  const impWin = E.declareImpasse(imp);
  assert.equal(impWin.winner, 'b');
  assert.equal(impWin.reason, 'impasse_win');

  // Classics library 100% legal + Tsume-Shogi checkmates + complete 1989 Habu vs Kato game
  for (const g of C.GAMES) {
    let st = E.fromSfen(g.sfen);
    for (const u of g.moves) {
      const m = E.usiToMove(st, u);
      assert.ok(m, `Illegal classic move ${g.id} ${u}`);
      st = E.applyMove(st, m, { trusted: true });
    }
    if (g.cat === 'tsume') assert.equal(st.reason, 'checkmate', `Tsume ${g.id} must end in checkmate`);
    if (g.id === 'habu-kato-1989') {
      assert.equal(g.moves.length, 67, '1989 Habu vs Kato must have full 67 moves');
      assert.equal(g.moves[60], 'S*5b', 'Move 61 must be legendary S*5b');
      assert.equal(E.isInCheck(st.board, st.turn), true, 'Final move 67 G*3b must deliver check');
    }
  }
});

// =========================================================================
// R106 Regression Tests: Default Lv.2, Honest 18-Lang Engine Claims, Guess Anti-Spoiler & 2-Stage Hint
// =========================================================================
test('R106: Default level is 2, 18 languages have honest engine specs & no ELO exaggeration', () => {
  const cfgSrc = fs.readFileSync(new URL('../config.js', import.meta.url), 'utf8');
  assert.match(cfgSrc, /defaultLevel:\s*2\b/);

  const appSrc = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(appSrc, /defaultLevel:\s*2\b/);
  assert.match(appSrc, /let level = CFG\.defaultLevel \|\| 2;/);
  assert.doesNotMatch(appSrc, /\$\{g\.moves\.length\} moves/, 'Study list move count must be localized');

  const locCtx = { module: { exports: {} }, exports: {} };
  vm.runInNewContext(fs.readFileSync(new URL('../locales.js', import.meta.url), 'utf8'), locCtx);
  const { messages } = locCtx.module.exports;
  assert.equal(Object.keys(messages).length, 18);
  for (const [lang, dict] of Object.entries(messages)) {
    for (const key of ['studyHint', 'studyGuessStats', 'studyMoveCount', 'helpLevels']) {
      assert.ok(dict[key] && dict[key].trim().length > 0, `Missing ${lang}.${key}`);
    }
    assert.doesNotMatch(dict.helpLevels, /\b\d{4}\s*elo\b/i, `${lang}.helpLevels must not claim uncalibrated ELO`);
    assert.doesNotMatch(dict.helpLevels, /grandmaster/i, `${lang}.helpLevels must not overclaim grandmaster in pure-JS edition`);
  }

  const readmeSrc = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.match(readmeSrc, /default Lv\.2/i);
  assert.match(readmeSrc, /no uncalibrated ELO/i);
});

test('R106: Study Guess anti-spoiler, eval lock/restore, 2-stage hint & pure hit rate wiring', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="studyHintBtn"[^>]*hidden[^>]*data-text="studyHint"/);
  assert.match(html, /id="studyGuessStats"[^>]*hidden/);

  const appSrc = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(appSrc, /evalWasActiveBeforeGuess/);
  assert.match(appSrc, /studyGuessHintLevel/);
  assert.match(appSrc, /restoreEvalAfterGuess/);
  assert.match(appSrc, /const guessLocked = \(mode === 'study' && studyGuessMode\)/);
  assert.match(appSrc, /if \(studyGuessHintUsedPly\) studyGuessStats\.hinted\+\+;\s*else studyGuessStats\.pure\+\+;/);
});

// =========================================================================
// Gate 5: P2P Fault Injection & Adversarial Tests
// =========================================================================
test('Gate 5: P2P rules normalization, assist permissions & invalid room rejection', () => {
  const r0 = { ...BoardPvP.normalizeRules(null) };
  assert.deepEqual(r0, { undo: 'consent', assist: 'off', assistCap: 3 });

  const r1 = { ...BoardPvP.normalizeRules({ undo: 'none', assist: 'sente', assistCap: 99 }) };
  assert.deepEqual(r1, { undo: 'none', assist: 'sente', assistCap: 6 });
  assert.equal(BoardPvP.canUseAssist(r1, 'b'), true);
  assert.equal(BoardPvP.canUseAssist(r1, 'w'), false);

  const r2 = BoardPvP.normalizeRules({ assist: 'gote', assistCap: 0 });
  assert.equal(r2.assistCap, 1);
  assert.equal(BoardPvP.canUseAssist(r2, 'w'), true);
  assert.equal(BoardPvP.canUseAssist(r2, 'b'), false);

  // Invalid short room code must immediately report error status
  let errCode = null;
  const sess = BoardPvP.openSession('host', 'shogi', '12', {
    onStatus(status, detail) { if (status === 'error') errCode = detail; }
  });
  assert.equal(errCode, 'invalidCode');
  assert.equal(sess.isConnected(), false);

  // Adversarial malformed USI / out-of-turn move injection must be rejected by engine
  const s0 = E.createInitialState();
  assert.equal(E.usiToMove(s0, '3c3d'), null); // Gote's move on Sente's turn
  assert.equal(E.usiToMove(s0, 'P*5e'), null); // Drop without holding pawn
  assert.equal(E.usiToMove(s0, '7g7f+'), null); // Illegal promotion outside zone
  assert.equal(E.usiToMove(s0, '<script>alert(1)</script>'), null);
});
