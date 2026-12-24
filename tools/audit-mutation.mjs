// Gate 4: Isolated Targeted Mutation Testing (12 P0/P1 Shogi Mutants -> require 100% KILLED)
// Copies engine.js into a temporary isolated directory, applies each mutant one by one,
// and runs the test suite against the mutated engine in a clean Node process.

import { mkdtempSync, readFileSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const srcEngine = readFileSync(new URL('../engine.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n');

const MUTANTS = [
  {
    id: 'M01_DISABLE_NIFU',
    desc: 'Disable Nifu (two pawns on same file) drop check',
    target: 'if (pt === PAWN && pawnFiles[c]) continue; // Nifu!',
    replace: 'if (false && pt === PAWN && pawnFiles[c]) continue; // MUTATED'
  },
  {
    id: 'M02_DISABLE_UCHIFUZUME',
    desc: 'Disable Uchifuzume (drop pawn checkmate) prohibition',
    target: 'if (pt === PAWN && isUchifuzume(board, hands, side, sq)) continue; // Uchifuzume!',
    replace: 'if (false && pt === PAWN && isUchifuzume(board, hands, side, sq)) continue; // MUTATED'
  },
  {
    id: 'M03_DISABLE_DEAD_DROP',
    desc: 'Allow dropping Pawn/Lance/Knight on dead ranks',
    target: 'if (isDeadDropSquare(side, pt, r)) continue;',
    replace: 'if (false && isDeadDropSquare(side, pt, r)) continue;'
  },
  {
    id: 'M04_DISABLE_MUST_PROMOTE',
    desc: 'Allow Pawn/Lance/Knight to stay unpromoted on dead ranks',
    target: 'if (!mustPromote(side, pt, toR)) {',
    replace: 'if (true || !mustPromote(side, pt, toR)) {'
  },
  {
    id: 'M05_DISABLE_KING_SAFETY',
    desc: 'Allow board moves that leave own King in check',
    target: 'if (isMoveKingSafe(board, side, m)) {',
    replace: 'if (true || isMoveKingSafe(board, side, m)) {'
  },
  {
    id: 'M06_BREAK_SENNICHITE_COUNT',
    desc: 'Trigger Sennichite at count >= 5 instead of 4',
    target: 'if (count >= 4) {',
    replace: 'if (count >= 5) {'
  },
  {
    id: 'M07_BREAK_PERPETUAL_CHECK_LOSS',
    desc: 'Treat perpetual check as draw instead of foul loss',
    target: "next.winner = 'w';\n        next.reason = 'perpetual_check';",
    replace: "next.winner = 'draw';\n        next.reason = 'sennichite';"
  },
  {
    id: 'M08_BREAK_IMPASSE_THRESHOLD',
    desc: 'Break Impasse Declaration threshold check',
    target: 'return points >= threshold;',
    replace: 'return points >= threshold + 50;'
  },
  {
    id: 'M09_BREAK_PROMOTED_CAPTURE_UNPROMOTE',
    desc: 'Fail to unpromote captured promoted pieces when adding to hand',
    target: 'const capBase = baseType(pieceType(captured));',
    replace: 'const capBase = pieceType(captured);'
  },
  {
    id: 'M10_BREAK_GOLD_BACKWARD_DIAG',
    desc: 'Allow Gold to attack backward diagonals',
    target: 'if (!(relFwd === -1 && dc !== 0)) return true;',
    replace: 'return true;'
  },
  {
    id: 'M11_BREAK_SILVER_ATTACK',
    desc: 'Allow Silver to attack sideways',
    target: 'if (relFwd === 1 || (relFwd === -1 && dc !== 0)) return true;',
    replace: 'if (relFwd === 1 || relFwd === 0 || (relFwd === -1 && dc !== 0)) return true;'
  },
  {
    id: 'M12_BREAK_TERMINAL_LOCK',
    desc: 'Allow moves after game has already ended',
    target: 'if (state.winner) return null;',
    replace: 'if (false && state.winner) return null;'
  }
];

const workDir = mkdtempSync(join(tmpdir(), 'shogi-mut-'));
try {
  cpSync(new URL('../', import.meta.url), workDir, {
    recursive: true,
    filter: src => !src.includes('offline.html') && !src.includes('icons')
  });

  let killed = 0;
  for (const m of MUTANTS) {
    if (!srcEngine.includes(m.target)) {
      console.error(`MUTANT TARGET NOT FOUND: ${m.id}`);
      process.exit(1);
    }
    const mutated = srcEngine.replace(m.target, m.replace);
    writeFileSync(join(workDir, 'engine.js'), mutated);

    let isKilled = false;
    try {
      execFileSync(process.execPath, ['--test', 'tests/shogi.test.mjs'], {
        cwd: workDir,
        stdio: 'pipe',
        timeout: 25000
      });
    } catch {
      isKilled = true;
    }
    if (isKilled) killed++;
    console.log(`  [${isKilled ? 'KILLED' : 'SURVIVED'}] ${m.id}: ${m.desc}`);
  }
  console.log(`\nMutation Score: ${killed}/${MUTANTS.length} (${Math.round((killed / MUTANTS.length) * 100)}%)`);
  process.exit(killed === MUTANTS.length ? 0 : 1);
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
