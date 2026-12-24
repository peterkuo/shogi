# Project Rules — shogi（將棋）

- 繁體中文（台灣），遵循 `C:\projects\webApp\webapp-kit\AGENTS.md` 與 `TWO-PLAYER-GAME-SPEC.md`（🏛️ 棋類實作憲法 9 項）。
- **授權**：MIT。本專案為輕量純 JS 版，同時是 `../shogi-master`（GPL-3.0-or-later）的單向 UI 與 L1–L5 輕量 AI 上游。
- 修改 UI、規則、`classics.js`、`locales.js` 或 `ai.js` 後，須於 `../shogi-master` 執行 `node tools/sync-ui.mjs; node tools/offline.mjs` 單向同步。
- 本機驗收指令：
  - `node tools/offline.mjs`
  - `node --test tools/verify.mjs tests/shogi.test.mjs`
  - `node tools/audit-mutation.mjs`
  - `node tools/calibrate-levels.mjs`
  - `node tools/preview.mjs 4186 --lan 192.168.1.25`
