# Project Rules — shogi（將棋）

- 繁體中文（台灣），遵循 `C:\projects\webApp\webapp-kit\AGENTS.md` 與 `TWO-PLAYER-GAME-SPEC.md`（🏛️ 棋類實作憲法 9 項）。
- 開工先按順序讀 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（**必先讀完第一層「願景／憲法／真人原話」與第二層「給人看的技術真相」，絕不擅改真人原話與憲法**）；使用者說「`收尾`」時依共用庫標準收尾 SOP 執行。
- **授權**：MIT。本專案為輕量純 JS 版，同時是 `../shogi-master`（GPL-3.0-or-later）的單向 UI 與 L1–L5 輕量引擎上游。
- 修改 UI、規則、`classics.js`、`locales.js` 或 `ai.js` 後，須於 `../shogi-master` 執行 `node tools/sync-ui.mjs; node tools/offline.mjs` 單向同步。
- 本機驗收指令：
  - `node tools/offline.mjs`
  - `node --test tools/verify.mjs tests/shogi.test.mjs`
  - `node tools/audit-mutation.mjs`
  - `node tools/calibrate-levels.mjs`
  - `node tools/smoke.mjs`（需已安裝 playwright，CI 會自動執行）
  - `node tools/preview.mjs 4186 --lan 192.168.1.25`
