# 專案交接｜shogi（將棋）

> 家族共通規則與踩坑請見 [KNOWLEDGE-TWO-PLAYER.md](../../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md) 與 [TWO-PLAYER-GAME-SPEC.md](../../webapp-kit/docs/TWO-PLAYER-GAME-SPEC.md)。

## 目前狀態（v001 · 已發布至 GitHub Pages，待補登 `webApps` 公開目錄）
- **授權**：MIT（輕量純 JS 版，同時作為 `../shogi-master` 單向 UI 與 L1–L5 輕量引擎上游）。
- **GitHub 儲存庫**：`https://github.com/peterkuo/shogi`（分支 `main`，首發提交 `24406f004c3976f545a97d35a14759246cae44a5`）。
- **正式網址**：`https://peterkuo.github.io/shogi/`（Pages API 確認 `status: built`；本機 `curl` 連線 `peterkuo.github.io:443` 逾時，請於手機／瀏覽器實測）。
- **Local 清單**：已透過 `catalog.mjs --add shogi "將棋"` 登記。
- **公開目錄 `webApps`**：因發布當下 `webApps` 鎖有 15+ 批次排隊中，待佇列清空後補跑 `node C:\projects\webApp\webapp-kit\tools\publish-app.mjs shogi --sync` 登記。

## 檔案分工
- `engine.js`：標準本將棋 9×9 完整規則（打入、成駒與強制成駒、二步、打步詰／推步將死、千日手與連續王手千日手犯規負、27/28 點入玉宣言法、SFEN/USI/KIF/CSA 匯出與手動貼上匯入、180° 盤面對稱）。
- `ai.js`：已校準 L1–L6 純 JS Alpha-Beta/PVS 引擎（L4–L6 100% 確定性、L3–L6 0% 漏殺、單人對 AI 評估依 `opponentLevel` 換算預期勝率）。
- `classics.js`：12 局經典定跡、名局戰術與 1/3/5 手詰將棋。
- `app.js` / `style.css` / `index.html` / `locales.js` / `pvp.js` / `qr.js`：對齊 `xiangqi` 9 項憲法介面與 18 語系。

## 驗證、預覽與同步指令
```powershell
node tools/offline.mjs
node --test tools/verify.mjs tests/shogi.test.mjs
node tools/audit-mutation.mjs
node tools/calibrate-levels.mjs
node tools/preview.mjs 4186 --lan 192.168.1.25
# 同步公開目錄 webApps：
node ../webapp-kit/tools/publish-app.mjs shogi --sync
```
