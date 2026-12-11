# Classic 經典卡片風格：第一階段程式盤點＋第二階段原型（2026-12-11）

> 開發分支：`feature/classic-card-style`（正式網站 main、App 分支 ios-app 都**沒有動**）
> 備份標籤：`backup/2026-12-11-before-classic-main`、`backup/2026-12-11-before-classic-ios-app`
> 原型圖：`說明文件/Classic原型/`（`00_總覽.png` 為中英文各五款）

## 一、第一階段：現有架構盤點

| 項目 | 現況 | 位置 |
|---|---|---|
| 卡片資料 | 單一來源 `docs/cards.json`（167 張，中英文、對象、主題）；網站另讀 Google 試算表，App 只用內建 | `docs/app.js` `validate()`、`loadBuiltin()` |
| 卡面繪製 | 一張 1080×1440 canvas，`draw()` 直接畫 Simple 版型；預覽＝匯出＝分享 | `docs/app.js` `draw()` |
| 中英文換行 | `wrapZh()`（保留手動分行、標點不在行首）、`wrapEn()`（完整單字均衡換行） | `docs/app.js` |
| 語言 | 介面／卡片語言分開，`ty.lang.v1` | `docs/i18n.js` |
| 收藏／最近使用／抽卡進度 | 以卡片編號存 localStorage（`ty.fav.v1` 等）；App 另同步到原生 Preferences | `store` 物件、`app/src/native.js` |
| 個人化 | 收件人、署名（選填，印在卡面，不儲存） | `#who`、`#sender` |
| 分享／儲存 | 網站：Web Share／長按存圖；App：原生分享面板、存入照片 | `share()`、`save()` |
| App 打包 | `app/scripts/build-web.mjs` 把 docs/ 複製成 App 內建網頁，移除 WEB-ONLY 區塊 | ios-app 分支 |

**結論**：卡片繪製集中在 `draw()` 一處，資料以卡片編號為主鍵，非常適合加「風格」這一層。**不需要重構、不需要改資料庫**。

## 二、修改方案（第三階段才會做）

| 檔案 | 內容 | 狀態 |
|---|---|---|
| `docs/card-styles.js`（新） | 風格清單（simple、classic）、Classic 所有設定集中管理（背景、色碼、藝術字、版面、字級、每款主題的文字安全區）、Classic 繪製 | ✅ 原型已完成 |
| `docs/classic/*.jpg`（新） | 五張背景（由你提供的 PNG 等比縮成 1080×1440，畫面不變，每張約 400 KB） | ✅ |
| `docs/fonts/GreatVibes-Regular.ttf`（新） | 右下英文藝術字，SIL OFL 授權（可商用、可隨 App 散布），授權檔一併附上 | ✅ |
| `brand/classic-source/*.png`（新） | 你提供的原始背景，依主題命名保存（勿修改） | ✅ |
| `docs/app.js` | `draw()` 依風格分流：simple 維持原本程式完全不變；classic 呼叫 `card-styles.js`；換行函式共用 | 第三階段 |
| `docs/index.html`、`style.css`（第二段）、`i18n.js` | 「卡片風格」選擇頁（兩張實際卡面預覽）、入口按鈕、中英文字串 | 第三階段 |
| `docs/config.js`、`sw.js` | 版本 +1；Service Worker 快取加入背景與字型 | 第三階段 |
| ios-app：`build-web.mjs`、測試 | 確認背景與字型打包進 App、離線可用 | 第三階段 |

**資料相容性**：新增一個設定 `ty.style.v1`（`simple`／`classic`），沒有這個設定時一律是 **Simple**；收藏、卡片編號、語言設定完全不動。App 會自動同步到原生 Preferences。

## 三、第二階段：Classic 原型設計說明

- **背景**：直接使用你提供的五張圖，不重畫、不改色。對應：綠＝陪伴、粉紅＝體貼、藍＝鼓勵、黃＝欣賞、紫＝合作。
- **版面**（五款共用同一套規則）：
  1. 右上：小型分類標籤（細框膠囊、半透明米白底）。中文卡寫「陪伴」，英文卡寫 COMPANIONSHIP 等。
  2. 中央文字群組，整組垂直置中：收件人 → 情境標題（主題色、小字）→ 金色短線 → **主文案（主角）** → 署名「— 我」。
  3. 右下：英文藝術字 Together／Care／Encourage／Appreciate／Co-create（主題深色）。
- **字級**：主文案中文 46px 起、英文 46px 起，放不下才縮小（實測最小：中文 37px、英文 38px）；行高中文 1.75、英文 1.5。
- **文字安全區**：實測五張背景的淺色區域。合作（左下紫色枝葉較寬）、欣賞（左側葉片）的文字區略往右移。
- **自動檢查**：`python tools/classic_proto.py all`。用 167 張卡 × 中英文、加上收件人與署名，全部繪製一次，逐張比對文字有沒有壓到背景圖形。**結果 334 張全部 0 張壓到**。

## 四、需要你決定的事

1. **美術品質**：原型是否 OK？想調整的地方（字大小、標籤樣式、藝術字顏色或位置等），請直接說。
2. **英文分類名稱**：卡面依你的規格用 Companionship／Thoughtfulness／Encouragement／Appreciation／Togetherness。但 App 介面目前的英文主題名稱是 Being there／Thoughtfulness／Encouragement／Admiration／Teamwork。要：
   (a) 卡面照規格，介面不變；
   (b) 介面也改成同一組名稱；
   (c) 卡面改用介面的名稱。
3. **品牌落款**：規格提到品牌名稱。目前原型**沒有放**，因為 CLAUDE.md 規定品牌落款要先給你看示意圖並同意。需要的話我再做有落款的版本給你比較。
4. **規格中目前不存在、也不會新增的項目**：「使用者想說的話／自訂內容」欄位依 CLAUDE.md 是**不可恢復**的；App 也沒有「卡片清單預覽」「全螢幕」畫面。Classic 會支援現有的收件人、署名、收藏、抽卡、篩選、儲存、分享。
5. **入口設計（第三階段，建議）**：
   - 新使用者：歡迎畫面選完語言後，多一步「選擇卡片風格」。
   - 舊使用者：維持簡約，只顯示一次「新功能：經典風格」的小提示。
   - 日常切換：卡片下方加「卡片風格」按鈕，打開兩張實際卡面預覽的選擇頁。切換時保留目前卡片、語言、收件人、署名。
