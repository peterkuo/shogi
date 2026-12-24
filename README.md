# Shogi（將棋）

Offline Japanese Chess (9×9 Hon-Shogi) Web App with 6-level calibrated pure-JS AI, move evaluation, classic study & Tsume-Shogi library, endgame setup, online WebRTC P2P + spectators, and SFEN / USI / KIF / CSA import & export.

- **License**: MIT (`LICENSE`)
- **Grandmaster Edition**: For YaneuraOu NNUE WebAssembly (GPL-3.0-or-later), see sibling project `../shogi-master`.

## Commands
```powershell
node tools/offline.mjs
node --test tools/verify.mjs tests/shogi.test.mjs
node tools/audit-mutation.mjs
node tools/calibrate-levels.mjs
node tools/preview.mjs 4186 --lan 192.168.1.25
```
