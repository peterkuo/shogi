# Shogi（將棋）

Offline Japanese Chess (9×9 Hon-Shogi) Web App with 6-level calibrated pure-JS AI (default Lv.2), move evaluation, classic study & Tsume-Shogi library, endgame setup, online WebRTC P2P + spectators, and SFEN / USI / KIF / CSA import & export.

- **License**: MIT (`LICENSE`)
- **Pure-JS Engine Specs**: Iterative-deepening Alpha-Beta / PVS, Zobrist Transposition Table, Quiescence Search, Null-Move Pruning, LMR, and Komadai/castle evaluation (depths 2–4, calibrated node budgets of 1,600–45,000 nodes for play and up to 240,000 nodes for evaluation; L3–L6 0% missed mate-in-1; L4–L6 deterministic). Actual playing strength varies with position complexity, search time/node budget, and device hardware—no uncalibrated ELO ratings are claimed.
- **Grandmaster Edition**: For YaneuraOu NNUE WebAssembly (GPL-3.0-or-later), see sibling project `../shogi-master`.

## Commands
```powershell
node tools/offline.mjs
node --test tools/verify.mjs tests/shogi.test.mjs
node tools/audit-mutation.mjs
node tools/calibrate-levels.mjs
node tools/preview.mjs 4186 --lan 192.168.1.25
```
