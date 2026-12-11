# 「謝謝你，真好。」電子感謝卡

## 專案背景
- 使用者為家人（太太）製作的電子感謝卡網站：選卡／抽卡 → 產生 PNG → 用 LINE、Email 分享。
- 靈感來自 womany「謝謝你是你」牌卡的理念，但**所有文案必須原創**，不得複製該商品內容。
- 目標：長期穩定、零月費、低維護、手機單手好操作。

## 部署
- 正式網址：https://paicheming-prog.github.io/thank-you-cards/ （固定不變）
- GitHub repo：paicheming-prog/thank-you-cards（公開），GitHub Pages 從 `main` 分支的 `/docs` 發佈。
- 更新方式：改 `docs/` → `git commit` → `git push`，約 1 分鐘後生效，網址不變。
- gh CLI 路徑：`C:\Program Files\GitHub CLI\gh.exe`（已登入）。
- 本機預覽：`.claude/launch.json` 的 `site`（python http.server 8765，根目錄 docs）。

## iOS App（Capacitor 9，分支 `ios-app`，2026-12-03 起）
- 計畫與決定：`說明文件/05_iOS_App開發計畫.md`；本人操作步驟：`說明文件/06_iOS上架操作說明.md`。
- `app/`：Capacitor 專案。`npm run build` 由 `docs/` 產生 `app/www/`（移除 sw.js、manifest，注入 `native.js`）；網站與 App 共用 docs/ 程式，**不要另外複製一份網頁**。
- `app/src/native.js`：只在 App 載入，提供 `window.TY_NATIVE`（Preferences 備份收藏等、原生分享、存照片、每日提醒、App 頁尾）。`docs/app.js` 以 `NATIVE` 判斷，網站上為 null、行為不變。
- 存照片用自寫的 `PhotoSaverPlugin`（`app/ios/App/App/CapacitorView.swift`，只要求「加入照片」權限）；不使用第三方 media 外掛。
- 圖示／啟動畫面：`python tools/make_app_assets.py` → `cd app && npm run assets`。App Store 截圖：`app/scripts/screenshots.py`。
- 模擬 iPhone 測試（假原生橋接）：`app/scripts/test-www.py`（www 用 port 8767；8766 是 compare_layout.py 專用）。
- 編譯：Codemagic（`codemagic.yaml`，workflow `ios-testflight`），Bundle ID `io.github.paicheming.thankyoucards`，iPhone 直向、iOS 16+。Apple 憑證與 API Key 只放在 Codemagic，**絕不提交到 GitHub**。
- 使用者決定：App 不開放改文案、不加收件人欄（同網站）；連網時讀試算表、離線用內建卡片；第一版免費、無廣告、免登入。

## 檔案結構
- `docs/` 網站（純靜態，無建置步驟）：index.html、style.css、app.js、config.js、cards.json、sw.js、manifest.webmanifest、icons/
- `docs/cards.json` 內建卡片（試算表連不上時的備援；以 `tools/cards.py pull` 從試算表同步）
- `tools/cards.py` 卡片工具：`check` / `export` / `pull <CSV網址>` / `add <新卡.csv>` / `nextid`
- `tools/make_icons.py` 產生 App 圖示
- `data/cards.csv`、`data/cards.xlsx` 匯入 Google 試算表用；`data/new_cards_*.csv` 每批新增卡片
- `archive/v2.0/index.html` ChatGPT 版 V2.0 原始檔（勿修改）
- `說明文件/`：太太的手機使用說明、維護與更新說明、Google 試算表設定、測試報告（不放在 docs/，不會出現在網站）

## 卡片資料庫
- **主資料＝Google 試算表「cards」（網站讀的是這份；另一份空白的「謝謝你真好 卡片資料庫」沒有使用，使用者私人編輯）**；發佈 CSV 網址已寫在 `docs/config.js` 的 `sheetCsvUrl`。Claude 無法直接寫入試算表，新增卡片時產生 `data/new_cards_*.csv` 請使用者匯入（附加到目前工作表）。
- 試算表 E1 曾被誤設為核取方塊（讀成 TRUE）；app.js 與 cards.py 已防呆把 TRUE/FALSE 標題視為「啟用」欄。
- 欄位：卡片編號｜分類｜標題｜文案｜啟用｜建立日期｜備註｜**適用對象**（H 欄）
- 適用對象：固定 8 個完整標籤 `伴侶、孩子、父母、家人、朋友、同事、主管、自己`，以半形 `|` 分隔、可多選（例：`伴侶|家人|朋友`）。
  網站以**完整標籤**比對（不做模糊比對）；不在清單內的標籤會被忽略並列在 `?check`。
  若資料來源沒有適用對象欄，網站暫用內建 cards.json 的對象分類（並在 `?check` 提醒）。
- 120 張原始卡片的適用對象由 ChatGPT 逐張判讀（`data/cards_audiences.xlsx`，2026-12-03），直接採用，勿機械式重分。
- 卡片編號 `TY` + 三位數（TY001 起），唯一、永不重複使用；停用不刪除。
- 文案以換行分行（試算表儲存格內換行，或用 `｜` 代表換行）。
- 資料來源順序：Google 試算表（`docs/config.js` 的 `sheetCsvUrl`，「發佈到網路」的 CSV）→ 本機最近成功同步 → 內建 cards.json。
- 網站自動檢查：重複編號、非五大分類、空白欄位（略過該列）、重複文案與過長（警告）。網址加 `?check` 可看檢查報告。
- 公開資料只放通用文案。收件人、署名只在使用者手機處理，不上傳；收藏、最近使用存在裝置 localStorage。
- 試算表：擁有者私人編輯；網站只讀取「發佈到網路」的 CSV，不需要 API 金鑰。**不可**把金鑰或私人資料寫入 docs/。

## 固定分類與色系（色碼不可改，不開放手動選色）
| 分類 | 外框 | 底色 | 色系 |
|---|---|---|---|
| 陪伴 | #82ABA3 | #F4F2E9 | 鼠尾草綠 |
| 體貼 | #D6A1A7 | #FFF2EE | 玫瑰粉 |
| 鼓勵 | #96B3C9 | #F0F6F8 | 霧藍 |
| 欣賞 | #D5BA81 | #FFFAEC | 暖杏 |
| 合作 | #B6A3C1 | #F7F0F7 | 淡紫 |

## 文案創作原則
- 溫柔、具體、生活化；以「謝謝你……」或「我欣賞你……」等第二人稱為主，描寫一個具體情境，結尾落在感受。
- 標題 2–7 字（上限 10），像一個溫暖的小標籤。
- 文案 3 行為主（上限 4 行），**每行 ≤14 字最佳（卡面維持原始 54px），最多 16 字**；全形標點；結尾句通常以「。」收。（17–18 字的行會讓該卡字級縮到 43–46px，新卡不要寫。）
- 不說教、不用網路流行語、不用 emoji、不涉及宗教政治、不寫特定性別稱謂（讓卡片適合送給任何人）。
- 新卡必須與既有卡片的情境與句子都不重複（`tools/cards.py add` 會檢查文案重複、標題相同）。
- 分類判斷：陪伴＝在身邊、時間、傾聽；體貼＝細心照顧、小舉動；鼓勵＝信心、支持、成長；欣賞＝對方的特質；合作＝工作與團隊。

## 適用對象判斷原則（新增卡片時必須逐張判斷）
- 除五大主題外，每張新卡都要逐張判斷適用對象，可多選；**不可依主題機械式分配，也不可把所有卡都設成全部對象**。
- 判斷依據是文案情境是否自然：例如「加班的宵夜」適合同事／主管，不適合孩子；「留一盞燈」適合伴侶／家人／父母。
- **孩子**：從大人視角欣賞、鼓勵孩子（努力、好奇、勇氣、做自己、成長）。**不可**把照顧大人情緒、替大人分擔責任、懂事忍讓當成值得肯定的義務（例如「謝謝你照顧我的心情」「謝謝你幫忙撐起這個家」不適合給孩子）。
- **自己**：寫成自我對話（「你已經很努力了」「今天也謝謝自己」），不使用需要另一個人才成立的情境（例如「謝謝你陪我」）。
- **主管／同事**：工作情境、專業與合作；避免過於親密的語氣。
- **伴侶／家人／父母**：生活日常、陪伴、照顧；父母可含成長回顧。
- 目前分布（2026-12-04，TY167 後）：伴侶 114、父母 112、家人 111、朋友 108、同事 92、主管 71、**孩子 51、自己 20**。
  **未來擴充仍優先補足「孩子」與「自己」**。

## iOS App 與網站的差異（2026-12-08，Apple Guideline 5.6 退件後決定）
- **App 只用內建 cards.json，不連 Google 試算表**；卡片只隨 App Store 新版本更新（試算表只影響網站）。
  新增卡片後若要讓 App 也有，須在 ios-app 分支合併 main → Codemagic 重新編譯送審。
- docs/ 中網站專用的程式以 `/* WEB-ONLY */ … /* /WEB-ONLY */`（HTML 用 `<!-- WEB-ONLY --> … <!-- /WEB-ONLY -->`）包起來，
  `app/scripts/build-web.mjs` 打包 App 時移除並檢查（不得留試算表網址、Service Worker、?check）。新增網站專用功能時要一起標記。
- 不可加入任何遠端功能開關、依地區／時間／審查狀態改變的功能、遠端下載程式碼。

## 卡片風格（V3.6 起，2026-12-11）
- 兩種風格共用同一份卡片資料：**Simple 簡約**＝原有卡面（app.js `paintSimple()`，不可改）；**Classic 經典**＝使用者提供的五張背景＋程式疊字。
- Classic 設定全部集中在 `docs/card-styles.js` 的 `CLASSIC`（背景、主題色、右下藝術字、文字區、字級）；新增風格在 `STYLES` 加一筆並寫繪製函式。
- 背景：`brand/classic-source/*.png` 原圖（使用者提供，美術不可修改、不可重畫）→ `docs/classic/<主題代碼>.jpg`（1080×1440）。
  綠＝陪伴 Together、粉紅＝體貼 Care、藍＝鼓勵 Encourage、黃＝欣賞 Appreciate、紫＝合作 Co-create。
- Classic 卡面**不顯示主題分類標籤**（使用者 2026-12-11 決定）、目前沒有品牌落款（要加須先給示意圖）。
- 藝術字字型 `docs/fonts/GreatVibes-Regular.ttf`（SIL OFL，授權檔同資料夾）。
- 設定存 `ty.style.v1`；沒有設定＝簡約（既有使用者外觀不變）。新使用者：選語言 → 選卡片風格；既有使用者只顯示一次「新功能」提示（`ty.styleIntro.v1`）。
- 改 Classic 版面後必跑 `python tools/classic_proto.py all`（167 張 × 中英文含收件人署名，檢查文字不可壓到背景圖形），原型圖輸出在 `說明文件/Classic原型/`。

## 多語言（V3.5 起，2026-12-04）
- 支援語言列在 `docs/i18n.js` 的 `LANGS`（目前 繁體中文 zh-Hant、English en）；介面字串在 `STR`。只有文案、介面、卡面排版都測過的語言才能加進 LANGS。
- 介面語言與卡片語言分開設定，存在 localStorage `ty.lang.v1`；首次使用顯示歡迎／語言選擇畫面（不用國旗）。裝置是任何中文（含簡中）→ 推薦繁體中文；其他未支援語言 → 推薦英文。
- 主題、對象程式內部用固定代碼（presence/thoughtfulness/encouragement/appreciation/teamwork；partner/child/parents/family/friend/colleague/manager/self），資料沿用中文值。
- 卡片資料：中文原文在「標題」「文案」；其他語言欄位 `title_<代碼>`、`text_<代碼>`（可選 `audiences_<代碼>`），以卡片編號對應，收藏共用。
  試算表沒有某語言欄位時，網站用內建 cards.json 的該語言文案；某張卡缺該語言文案時，選該卡片語言就不顯示那張。
- 英文文案來源：使用者提供的 `data/gratitude_cards_150_english.xlsx`（TY001–TY120）＋ TY121–TY167 依同風格。英文不硬插換行，網站以完整單字均衡換行；標題 ≤28 字元、文案 ≤150 字元；美式拼寫、自然日常語氣、不逐字翻譯、不用性別稱謂。
  匯入英文：`python tools/cards.py import-en <檔案.xlsx|csv>`（需「卡片編號」「英文標題」「英文文案」欄）。新雙語卡用 `add`（CSV 多 title_en、text_en 欄）。
- 英文卡面：Georgia 明體，標題 60px、內文 50px（最小 34px），行高 1.42；卡面其他元素與中文相同。
- **新增語言流程**（例：「新增日文版本」）：i18n.js 加 STR 與 LANGS → app.js `TYPE` 加該語言字體／字級／換行（日文用中文式換行）→ cards.json／試算表加 title_ja、text_ja → 全卡渲染測試、compare_layout → 版本 +1。
- 卡面品牌落款（例如小字品牌名）尚未決定，須先給使用者看示意圖、同意後才可加。

## 新增 / 停用 / 修改卡片流程
使用者說「幫我新增 N 張××卡片」時，依 `.claude/skills/add-cards/SKILL.md` 執行。重點：
1. 讀 `docs/cards.json`（若已設定試算表，先 `python tools/cards.py pull <CSV網址>` 同步）。
2. 創作 → 寫入暫存 CSV（編號欄留空可自動配號）→ `python tools/cards.py add 暫存.csv`。
3. 有錯誤就修正重跑；`check` 必須無錯誤。
4. 本機預覽 `?check` 確認新卡顯示、文字未被擠行。
5. 若使用試算表：把 `data/new_cards_*.csv` 提供給使用者匯入（無法直接寫入 Google 試算表）。
6. commit + push（更新內建備援），回報更新紀錄（編號、標題、分類數量）。
- 停用：試算表把「啟用」改 FALSE（或 cards.json `enabled:false`）。修改：直接改文案，編號不變。

## 程式更新與測試規則
- 修改 `docs/` 程式時，`config.js` 的 `version` 與 `sw.js` 的 `VERSION` 一起 +1（觸發手機的「有新版本」提示）。
- 測試：本機預覽（mobile 390×844）→ 上/下一張、分類、隨機抽卡、收藏、分享/儲存、`?check` 無錯誤 → push → 開正式網址確認。
- **任何 CSS／版面／卡面繪圖修改後，必跑 `python tools/compare_layout.py`**（Playwright + Edge，390、430、1100px 新舊並排），
  輸出在 `說明文件/版面比較/`。逐張檢查與 V2.0 的差異，只允許「原始視覺設計規格」列出的例外。上線後可加 `live` 參數比對正式網址。
- 卡面繪製（app.js `draw()`）沿用 V2.0 版型 1080×1440；預覽與匯出同一張 canvas。

## 原始視覺設計規格（基準：`archive/v2.0/index.html` 與使用者提供的 GPT.jpg）
2026-12-03 曾因擴充功能改動版面，使用者要求全面恢復。**以下規格不可任意變更**；若真的需要調整，先截圖比較並取得使用者同意。

### 頁面
- 背景 `#f6f5f0`；文字 `#354840`；內文字體 `-apple-system, BlinkMacSystemFont, "Noto Sans TC", "Microsoft JhengHei", sans-serif`，行高 1.6。
- `main` 最大寬 980px，padding `24px 18px 40px`；手機（≤680px）`16px 12px 30px`。
- 頁首置中、margin `8px 0 24px`：
  1. 小字 **WITH LOVE & GRATITUDE**（`letter-spacing:.22em`，`#637e73`）
  2. H1「謝謝你，真好。」：`Georgia, "Noto Serif TC", serif`，32px（手機 29px），`letter-spacing:.08em`
  3. 副標「把那些沒說出口的感謝，送給重要的人。」14px `#6b7770`
- 面板：底 `#fffefa`、框 `1px #e3e6dc`、圓角 20px、padding 20px（手機 16px）。
- 欄位標籤 14px／粗 650；輸入框框線 `#d6ddd5`、圓角 10px、padding 10px、16px 字；**選單用瀏覽器原生樣式**。
- 表單欄位順序：**想送給誰（下拉，只篩選）→ 感謝主題（下拉）→ 收件人（選填文字，印在卡面）→ 署名（選填文字）**。兩個下拉選單樣式必須完全相同。
- 按鈕：主要 `#50766b` 白字；次要 `#e6eee9` 字 `#3e6659`；圓角 11px、padding `11px 14px`、15px、粗 600。
- 頁尾 12px `#6b7770`：「原創感謝文案・內容在目前網頁處理，不會自動上傳。／建議使用 Safari 或 Chrome 開啟。」
- V2.0 原始 CSS 逐字保留在 `docs/style.css` 第一段，**不可修改**；新樣式只能加在第二段。

### 版面
- **桌機（>680px）**：左右兩欄（`1fr 1fr`、間距 20px）。
  - 左欄：最上方抽卡列（✦ 隨機抽卡［主要］‹ 上一張、下一張 ›［次要］）→ 小字張數列＋♡收藏 → 想送給誰 → 感謝主題 → 收件人 → 署名。
  - 右欄：卡片預覽（最大寬 410px、圓角 16px、陰影 `0 8px 24px #263a3220`）→ 分享圖片／儲存 PNG → 複製卡片文字 → 狀態訊息。
- **手機（≤680px）**：單欄，卡片面板在上（卡片為主要視覺）。
  - 順序：卡片 → **抽卡列緊接卡片下方**（‹ 上一張／✦ 隨機抽卡／下一張 ›）→ 張數列＋♡收藏 → 分享圖片／儲存 PNG → 複製卡片文字。
  - 第二個面板：想送給誰 → 感謝主題 → 收件人 → 署名。
  - 抽卡列與張數列由 app.js `placeControls()` 依螢幕寬度移動；不要在卡片上方加任何東西。
- 與 V2.0 允許的差異只有：抽卡列多了「上一張」、張數列／收藏、手機版抽卡列位置、儲存圖片彈出視窗、新版本提示、
  「想送給誰」改為對象下拉選單（只篩選，不印在卡面）、複製卡片文字下方的「卡片風格」按鈕與一次性新功能提示（V3.6）。

### 卡面（canvas 1080×1440，3:4）
- 外圍色塊＝分類外框色；內卡 `rr(54,54,972,1332, r30)` 填分類底色。
- 細框兩道：`strokeRect(85,85,910,1270)` 線寬 2 不透明；`strokeRect(94,94,892,1252)` 線寬 2、透明度 .45；顏色皆為分類外框色（淡色細框，不可加深、加粗）。
- 頂部英文 `S O M E T H I N G   T O   T H A N K   Y O U   F O R`：20px 無襯線，y=175。
- **卡面不顯示對象標籤**（使用者 2026-12-04 決定）：「想送給誰」只用來篩選卡片，卡面、匯出 PNG、複製文字都不出現「給○○」。
  （舊規格保留供參考，`drawTag()` 仍在程式中但未呼叫：）文字「給伴侶／給孩子／給父母／給家人／給朋友／給同事／給主管／給努力的自己」，
  `500 30px` 無襯線、墨色；淺色圓角膠囊（高 50、全圓角、左右各留 26px），底色＝該卡分類外框色 24% 透明度，中心 y=182，緊接標題上方。不另設色系。
- 標題：`600 58px` 明體（放不下才縮，最小 27px），y=258。
- 分隔線：x 425→655，y=321，線寬 3，分類外框色。
- 植物線條插畫：中心 (540,422)，線寬 4、圓角線端，分類外框色（路徑見 `draw()`，不可改）。
- 收件人（選填，自行填寫，V3.3.1 恢復，使用者 2026-12-04 決定）：34px 無襯線，y=520；有收件人時內文區上緣改為 585。
- 內文：明體 `"Noto Serif TC","Songti TC","PMingLiU",serif`，**54px 起**，行高 1.53 倍，寬 790，在 y 535（有收件人 585）～1110 之間垂直置中。
- 署名（選填）：32px 無襯線，y=1190。
- 底部英文 `W I T H   L O V E   &   G R A T I T U D E`：21px，y=1285。
- 墨色 `#35473F`。

### 中文換行規則（V3.2 起）
- 保持文案原本的手動分行：每行 ≤14 字用 54px；15–16 字微縮至 49–52px；17–18 字縮至 43–46px（目前僅 TY021、TY040、TY051、TY096、TY097）。
- 只有超過 18 字的行才會被自動切開：均衡切成等長幾段，行首不放「，。、！？；：」等標點，最後一段至少 3 字。
- 不可改成「擠到下一行」的逐字換行（V2.0 的「說／完。」孤字問題）。

## 正式 App Icon（使用者 2026-12-04 指定，不可任意替換）
- 圖案：粉彩微笑愛心卡片（粉紅漸層底、白色與黃色疊放卡片、珊瑚粉心形線條內有微笑臉、黃色光芒；原檔名「粉彩微笑愛心卡片圖示」）。原圖 `brand/app-icon-source.png`（使用者提供，勿修改）；
  處理後母版 `brand/app-icon-1024.png`。更換或修改圖示前必須先取得使用者同意。
- 只用 `python tools/make_icons.py` 產生（不重繪、不改色、不加字；去白邊、四角補同色背景、不預先裁圓角、不透明無 Alpha）：
  `docs/icons/` icon-1024（App Store）、icon-512、icon-192、apple-touch-icon（180）、favicon-32、favicon-16、maskable-512（圖案縮 78% 在安全圓內）、og.png；
  `docs/favicon.ico`；ios-app 分支另寫入 `app/assets/icon-only.png` 與 `app/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`。
- 網頁引用一律加版本參數（目前 `?v=4`：index.html、privacy.html、support.html、manifest.webmanifest）；換圖示時參數 +1，並同步 sw.js／config.js 版本。
- 首次啟動歡迎畫面的品牌圖示用 `icons/icon-512.png`（CSS 圓角顯示）。新舊比較圖：`說明文件/版面比較/圖示_新舊比較.png`。
- iPhone 已加到主畫面的舊捷徑不會自動換圖示（iOS 限制），需刪除後重新「加入主畫面」。

## 不可任意變更的介面（使用者已決定）
- 保留：網站名稱、視覺風格、卡片比例、五大分類與色系、主題選卡、隨機抽卡、對象篩選、收件人與署名選填、PNG 匯出、手機分享、複製卡片文字。
- 篩選規則：想送給誰（第一層）× 感謝主題（第二層）。主題選單即時顯示可用張數、0 張的主題停用；原主題無卡時自動切到全部卡片；
  上一張／下一張／隨機抽卡／張數統計／收藏／最近使用都只在篩選結果內運作；不限對象＝全部啟用卡片。
- **不可恢復**：卡片標題編輯欄、想說的話/額外文案欄、手動選色、AI 文案指令產生區。
- 介面維持簡單：核心就是選卡、抽卡、分享。新增功能前先確認不會增加太太的操作負擔。

## 版本管理與備份
- Git 歷史即版本紀錄；每次變更一個 commit，訊息寫清楚（例：`新增卡片 TY121–TY130（職場）`）。
- GitHub 即遠端備份；試算表另可用「檔案 → 版本記錄」還原。
- 大改版前在 `archive/` 留一份前版 docs。
