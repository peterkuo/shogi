# 產品評審團審查意見：`shogi`

> 修繕進度：已於 v003 完成 Top 3 與關鍵 Bug 修繕
> 審閱日期：2026-12-26｜審閱模式：多觀點產品評審團（唯讀審閱，未修改任何程式碼）
> 綜合評分：**79 / 100**（🟡 75-89 堪用待打磨）｜美學 84 · 介面合理性 74 · 極簡 76 · 傳播 76 · 護城河 83
> 一句總評：規則與和紙木駒美學達精品水準，但連線認輸列未接線成死介面、平板面對面漏轉持駒台，且評估雙下拉與多排底欄撐破手機首屏。

---

## 1. 一句總評與五維短評

**總評（79/100｜🟡 75-89 堪用待打磨）**：核心本將棋規則與 L1–L6 純 JS 引擎扎實得像職人手工木駒，和紙木紋美學也頗具無印良品氣質；但「線上認輸／和棋列」在程式裡完全沒接線成死介面、平板面對面模式空有選項沒翻轉持駒台，加上手機首屏被底排評估下拉與雙層頂欄擠出可視區，讓原本接近精品的體驗被幾處低級斷鏈扣了分。

| 維度 | 分數 | 一句短評 |
| --- | :---: | --- |
| 🎨 美學與視覺氣質 | **84** | 和紙米白（`#f4f1e8`）、木紋盤面與深墨綠強調色（`#38574a`）克制耐看，五角 SVG 木駒與朱紅成駒極具質感，唯持駒台漸層略重且手機底排略顯擁擠。 |
| 🖐️ 介面與互動合理性 | **74** | 桌機雙欄動線清晰，但 `#pvpDrawResignBar` 未接線導致連線無法認輸／求和、`localOrient='face'` 無效、手機 `390×844` 底欄折三排微溢出，且缺拖曳落子。 |
| ✂️ 80/20 極簡克制 | **76** | 首屏無登入牆 1 秒開下很好，但 `#evalSlot` 兩個 `<select>` 與頂欄 `#language` 長駐主畫面搶焦點，且棋譜格式術語偏工程師腔。 |
| 🚀 傳播與分享力 | **76** | QR `<svg>` 與 `?sfen=`/`?room=` 深層連結架構完整，但 `#shareNativeBtn` 分享乾淨首頁而 `#shareCopyLinkBtn` 卻複製帶盤面網址，心智模型打架且缺詰將棋戰果卡。 |
| 🛡️ 差異化護城河 | **83** | 100% 本將棋完整規則（二步／打步詰／連續王手千日手／27–28 點入玉）＋突變測試全殺＋離線單檔＋18 語系＋P2P 觀戰＋打譜猜下一手，輕量全能罕見。 |

---

## 2. 七問直擊

### 1. 賣點是什麼？誰在什麼情境下最受益？
- **核心賣點**：「免安裝、可單檔離線秒開、規則 100% 嚴謹的輕量全能本將棋桌」（對弈 AI＋實戰勝率評估＋名局／詰將棋打譜＋擺殘局＋免伺服器 WebRTC 連線觀戰）。
- **最受益族群**：
  1. 通勤或無網路環境想練棋／做詰將棋、且不想在手機裝臃腫商業 App 的中輕度棋友。
  2. 想靠 SFEN / KIF / CSA 貼上棋譜複盤、或臨時用 4 碼房號／QR Code 拉朋友對戰的社團／教學現場。
- **模糊／重疊風險**：若論「棋力天花板」，同門已存在 `shogi-master`（YaneuraOu NNUE WASM），而本案純 JS L6 雖快（P95 ~165ms）但仍是輕量引擎；`classics.js` 目前僅 12 題（4 定跡＋3 名局＋5 詰將棋），作為「題庫賣點」略顯單薄。必須更明確把自己定位為**「秒開輕量日常練棋與朋友連線板」**，並放大「猜下一手／詰將棋分享」這種輕快爽感。

### 2. 操作方式與介面配置合理、最佳化了嗎？
- **資訊動線（1→2→3）**：桌機 `≥860px` 雙欄配置（左盤面＋上下持駒台，右狀態→歷史手順→操作列）非常順手；但手機 `≤520px`（`390×844`）實算垂直高度約 `879px`（雙排 `topbar` ~95 + `status-bar` 44 + `move-log` 38 + 上下 `komadai` 88 + `boardWrap` 406 + 三排 `playBar` 144 + 間距 64），**最底下的 `#newGameQuickBtn` 與 `#menuBtn` 會掉出首屏折疊線外**，必須下捲才按得到。
- **嚴重功能斷鏈（必修 Bug）**：
  - **連線對戰無法認輸／求和**：`index.html` 明明寫了 `#pvpDrawResignBar`（含 `#pvpBarDrawBtn`、`#pvpBarResignBtn`、`#pvpBarCancelBtn`）與 `#pvpOppAssistBar`，`app.js` 的 `handlePvpMessage` 也寫好了 `req_draw` 與 `resign` 接收處理，**但全份 `app.js` 完全沒有綁定任何按鈕開啟 `#pvpDrawResignBar` 或發送認輸／和棋請求**！P2P 玩家打輸了只能直接關閉或離開房間。
  - **平板面對面選項名不副實**：`#localOrientSelect` 提供 `value="face"`（Face-to-face），但 `app.js` 僅對 `'flip'` 做翻轉，`'face'` 與 `'same'` 行為完全相同，**`#komadaiTop` 上方持駒台與標籤並沒有為對面玩家旋轉 180°**。
  - **「新局」鍵跨模式暴衝**：在「本地雙人」或「線上連線」模式下按底部 `#newGameQuickBtn` 選先手／後手，`app.js`（L1574–1581）竟寫死 `startFreshGame('ai', ...)`，**不警告就直接斷開連線或把你踢回打電腦模式**。
- **觸控熱區與微互動**：
  - 主控制列符合 `44px`，但**持駒台 `.hand-btn` 只有 `min-height: 38px`**，而**擺殘局模式的 `.tray-piece` 無高度下限、`.hand-setup-ctrl button` 甚至只有 `22×22px`**，手機單手點擊極易誤觸。
  - `#promoDialog` 只問「成／不成」卻**沒顯示成駒長什麼樣子**（例如沒有標註 `銀 → 全` 或 `角 → 馬`），對剛學將棋成駒字體（杏／圭／全）的新手很不直覺。
  - 盤面僅支援兩段點擊，缺**拖曳落子**與桌面端**右鍵取消選取**；`studyGuessMode` 猜錯時的提示硬編碼 `E.KANJI_ONE[expMove.drop] + '打'`（`app.js` L1004），切換成英文或 `Intl` 國際棋字時仍會噴出漢字「打」。

### 3. KISS 了嗎？最簡了嗎？
- **做得好的地方**：進站零遮罩、零登入牆，1 秒就能直接動手走 `7六歩`；`Esc`、`?`、`Ctrl/⌘+S` 快捷鍵與非侵入式 `#errorBanner` 逃生機制都很乾淨。
- **可以再減 30% 噪音的地方**：
  1. **`#evalSlot` 兩個下拉選單常駐主畫面**：使用者根本還沒點「◎ 評估（`#evalBtn`）」，畫面底部就永遠卡著 `#evalSelfSelect`（快速／深度／極致）與 `#evalOpponentSelect`（對手強度），在手機版還逼出 `max-width: 96px` 的超小字下拉。它們應該在評估關閉時隱藏，或收進小齒輪／彈窗。
  2. **頂欄 `#language` 下拉佔位太寬**：18 語系切換屬於「設一次用半年」的低頻設定，在手機寬度下和 `#levelSelect` 搶同一排，迫使 `.top-controls` 掉成第二排，應收進 `#menuDialog` 或 `#helpDialog`。
  3. **模式選單與按鈕工程師腔**：`#menuBtn` 文案叫「Modes（模式）」，點進去卻混著 `Piece Labels（棋字樣式）` 這種外觀設定；`#ioDialog` 直接寫「Current SFEN / KIF / CSA」，對一般想「存下這盤棋／分享棋譜」的用戶偏硬核，建議副標改口語（如「匯出／貼上棋譜（支援 SFEN・KIF・CSA）」）。

### 4. 有達到預期的目標嗎？
- **規則與 AI 目標：超標達成**。`AUDIT_REPORT.md` 與實碼顯示規則覆蓋 100% 本將棋細節，6 階 AI 與單人勝率評估模型校準嚴謹，離線單檔與 `schemaVersion: 1` 防禦性儲存都已落地。
- **跨模式體驗目標：差臨門一腳**。雙人連線因遺漏 `#pvpDrawResignBar` 觸發鈕導致「不能認輸／求和」、平板 `face` 模式漏轉持駒台、以及 `#newGameQuickBtn` 在非 AI 模式誤切模式，這三處直接折損了 `README.md` 與憲法宣稱的「一致且完整雙人對戰體驗」。

### 5. 有更好的做法嗎？（跳脫現狀的結構升級）
1. **情境化動態工具列（Contextual Bottom Bar）**：沒開啟「◎ 評估」時隱藏 `#evalSelfSelect`／`#evalOpponentSelect`，把釋放出的手機寬度整合進「2 排內完成」的緊湊底欄（`悔棋｜前進｜翻轉｜◎ 評估` 與 `新局｜模式`），讓 `390×844` 首屏免捲動一次看到完整棋盤與所有按鈕。
2. **「分享當前」vs「推薦 App」明確分流**：保留 `#quickShareBtn` 開啟 `#shareDialog`，但將主按鈕分工寫清楚——按鈕 1「分享這盤棋（含盤面／房號連結）」、按鈕 2「推薦 Shogi 給朋友（乾淨首頁）」；解完詰將棋或贏棋時，甚至可在狀態列旁浮現一顆「分享戰果／題目」小丸子。
3. **成駒預覽彈窗**：將 `#promoDialog` 兩顆按鈕直接渲染成「成駒樣式（如 `成・全`／`不成・銀`）」與紅字視覺預覽，邊下邊學會成駒規則。

---

## 3. 六大評審犀利點評

- 🎨 **美學與視覺總監**：和紙底色配五角木駒與朱紅成駒確實有日本工藝的安靜美感，但 `#komadai` 的漸層比盤面重手，底部三排按鈕在手機上像工具箱；把評估下拉收起來、手機底欄壓成兩排，呼吸感會立刻回來。
- 🖐️ **互動與介面合理性審查員**：`index.html` 做好了 `#pvpDrawResignBar` 卻忘記在 `app.js` 綁觸發鈕，等於連線玩家沒認輸鍵可按；加上 `setupBar` 的 `22×22px` 加減鈕與 `38px` 持駒鈕，這幾處不修就是硬傷。
- ✂️ **80/20 減法極簡師**：評估都還沒開，底欄就擺兩顆幾乎沒人每秒在調的 `<select>`；頂部 `#language` 也在每次開局刷存在感。主頁只留「棋盤＋上下持駒＋悔棋／翻轉／評估／新局／模式」就夠乾淨了。
- 🚀 **病毒傳播與分享顧問**：在擺殘局按「分享殘局」或打開分享窗時，主按鈕「分享…」卻偷把 `?sfen=` 拔掉傳乾淨首頁，而旁邊「複製連結」才帶盤面——使用者想考朋友一題詰將棋結果傳出一個空白棋盤，這一定要拆成「分享這盤棋」與「分享 App」兩顆講人話的按鈕！
- 😈 **魔鬼代言人**：你把「棋類憲法」跟 `xiangqi` 對齊當免死金牌，結果連 `xiangqi` 該有的本地／連線認輸與面對面翻轉都沒接完線；在「本地雙人」按「新局」還會把人踢回打 AI，這不是致敬母版，是漏測的邊界漏洞。
- 🎯 **領域／目標族群專家（將棋玩家）**：本將棋該有的二步、打步詰、入玉宣言、KIF/CSA 都在水準之上，這很難得；但詰將棋只有 5 題、打譜猜手錯了會吐漢字「打」、成駒彈窗沒秀出「銀→全」對照，補上這三點新手留存率會倍增。

> **評審團衝突焦點**：✂️ 極簡師主張把 `#language` 與 `#evalSelfSelect`／`#evalOpponentSelect` 全從主頁砍進彈窗；🎨 美學與 🎯 領域專家則提醒 **「棋類母版一致性」** 仍須保留即時切換難度（`#levelSelect`）與一鍵開啟評估（`#evalBtn`）的直覺位置。**共識解法**：保留 `#levelSelect` 與 `#evalBtn` 在主頁，僅在「評估開啟後」才展開其深度／假想敵兩顆微調選單，並把 `#language` 移入 `#menuDialog` 或 `#helpDialog`。

---

## 4. 🏆 Top 3 最該改的高槓桿升級建議

1. **接通雙人連線「和棋／認輸」與修正「新局」跨模式誤切（投入極小 × 爽度最高）**
   - **位置**：`index.html`（`#pvpDrawResignBar`、`#newGameDialog`）＋ `app.js`（`playBar`／`status-right` 與 `#newSenteBtn`/`#newGoteBtn`）。
   - **怎麼改**：在 `online` 模式下提供明確入口（例如 `#playBar` 旁或 `.status-right` 加一顆「和棋／認輸」膠囊鈕 `#pvpActionsBtn`）來顯示並綁定 `#pvpDrawResignBar`（`#pvpBarDrawBtn` 發 `req_draw`、`#pvpBarResignBtn` 發 `resign`）；同時讓 `#newGameDialog` 依當前 `mode`（`ai` 或 `local`）開新局，若在 `online` 模式點開新局則先彈提示或直接提供「重開連線局／切回單人」選擇，不再無預警斷線。
2. **收斂主頁 `#evalSlot` 兩顆常駐下拉 ＋ 修正手機 `390×844` 首屏溢出與擺盤觸控目標（投入小 × 體感大升級）**
   - **位置**：`style.css`（`.hand-btn`、`.tray-piece`、`.hand-setup-ctrl button`、`@media (max-width: 520px)`）＋ `app.js`（`renderStatusAndControls`）。
   - **怎麼改**：未開啟 `evalActive` 時預設隱藏 `#evalSelfSelect` 與 `#evalOpponentSelect`（或合併為單一緊湊選項），並把手機版 `topbar` 與 `playBar` 壓縮進可視高度（如合併「評估＋模式」同列），確保 `390×844` 免捲動看到完整 `#playBar`；同步把 `.hand-btn`、`.tray-piece` 與 `.hand-setup-ctrl button` 補齊 `min-height: 44px`（加減鈕至少 `36–44px`）。
3. **釐清 `#shareDialog` 分享文案分流 ＋ 修補成駒／平板面對面細節（投入小 × 體驗細緻度大增）**
   - **位置**：`index.html`（`#shareDialog`、`#promoDialog`）＋ `app.js`（`openShareDialog`、`renderSingleKomadai`、`handleSquareClick`、`commitHumanMove`）。
   - **怎麼改**：
     - `#shareDialog` 區分清楚「分享目前盤面／房間（帶 `?sfen=`/`?room=`）」與「分享 Shogi 網站（乾淨網址）」，不再讓使用者點「Share…」卻傳成空白盤面。
     - `#promoDialog` 按鈕動態顯示實際駒名（例：`成・全 (と/杏/圭/全/馬/龍)` vs `不成・銀`）。
     - `localOrient === 'face'` 時將 `#komadaiTop` 加上 CSS `transform: rotate(180deg)`；`studyGuessMode` 提示依 `pieceStyle` 與語系顯示而非寫死漢字 `'打'`。

---

## 5. 💎 最值得保留、千萬別改壞的原亮點

- **Zero-compromise 本將棋完整規則與 12/12 突變驗證引擎（`engine.js`）**：二步、打步詰 vs 推步詰、四次千日手與連續王手千日手犯規負、27/28 點入玉宣言按鈕 `#impasseBtn` 一應俱全，是整個作品最硬核的靈魂。
- **L1–L6 校準梯度與「假想敵強度」勝率評估（`ai.js` + `opponentLevel`）**：不盲目秀一個生硬的百厘兵分數，而是換算成「面對指定段位／Lv 對手的實戰勝率」＋棋盤半透明箭頭，教學與實戰體感極佳。
- **無印系和紙木駒視覺 ＋ 漢字／國際符號即時雙切 ＋ 無伺服器離線單檔**：SVG 棋盤在任何解析度都銳利，且可把整局對弈打包成獨立離線 HTML 帶著走。
- **名局打譜「猜下一手（Guess）」＋「從此接手與 AI 對戰」一鍵往返（`#studyGuessBtn` / `#studyPlayFromHereBtn` / `#backToStudyBtn`）**：學習流非常自然，千萬別刪減這條閉環。

---

## 6. 📋 給開發窗口的討論起手式（精準改版指令）

> 我們剛完成 `shogi`（v002）的深度產品與體驗審查，核心規則與引擎很強，但在雙人操作閉環、手機首屏高度與主頁克制上還有 4 個高槓桿修補點可讓它直接衝上 90+ 精品線，請先評估並排程以下討論與修改（注意若改動 UI 需同步檢視 `../shogi-master/tools/sync-ui.mjs`）：
> 1. **補齊 P2P 死介面接線**：`index.html` 的 `#pvpDrawResignBar`（`#pvpBarDrawBtn`／`#pvpBarResignBtn`）目前在 `app.js` 無任何觸發入口，請在 `online` 模式下於控制列或狀態列加上操作鈕並接通 `req_draw`／`resign`；同時修復 `#newSenteBtn`／`#newGoteBtn` 在 `local`／`online` 模式會無預警切回 `ai` 模式的邏輯，以及 `localOrient === 'face'` 需將 `#komadaiTop` 旋轉 180°。
> 2. **主頁 80/20 與手機 `390×844` 首屏收斂**：請讓 `#evalSelfSelect` 與 `#evalOpponentSelect` 只在 `evalActive === true` 時展開，並評估將 `#language` 收進 `#menuDialog`（或縮小頂欄高度）以確保手機首屏免捲動露出完整 `#playBar`；同步檢查 `.hand-btn`、`.tray-piece` 與 `.hand-setup-ctrl button` 觸控尺寸達 ≥44px。
> 3. **分享心智對齊與細節打磨**：將 `#shareDialog` 內的「乾淨首頁原生分享」與「帶 `?sfen=`／`?room=` 盤面／房間分享」按鈕文案與行為明確分流；為 `#promoDialog` 加上實際成駒對照文字（如 `成・全`／`不成・銀`），並修正 `studyGuessMode` 提示寫死漢字 `'打'` 的多語系／Intl 樣式漏網。
