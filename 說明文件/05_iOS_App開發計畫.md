# 「謝謝你，真好。」iOS App 開發計畫（第一階段：評估）

建立日期：2026-12-03

## 一、現有程式碼檢查結果

| 項目 | 現況 | App 可否沿用 |
|---|---|---|
| `docs/index.html`、`style.css` | 純 HTML／CSS，無框架、無建置步驟 | ✅ 直接沿用（同一份檔案） |
| `docs/app.js`（約 500 行） | 卡片篩選、抽卡、canvas 1080×1440 繪圖、收藏、最近使用 | ✅ 核心邏輯全部沿用；分享／儲存／提醒改接原生功能 |
| `docs/cards.json`（143 張） | 內建卡片資料 | ✅ 封裝進 App，離線可用 |
| Google 試算表（cards） | 網站開啟時讀取「發佈到網路」的 CSV | ✅ 連網時仍可讀最新卡片，離線用內建資料 |
| `localStorage`（收藏、最近使用、抽卡進度） | 存在裝置上 | ⚠️ iOS 可能清除 WebView 儲存空間，改存到原生 Preferences |
| `sw.js`（Service Worker）、`manifest`、更新提示 | 網站離線／安裝用 | ❌ App 內停用（App 由 App Store 更新） |
| 分享（Web Share API）、儲存 PNG（彈出視窗長按） | 網站做法 | 🔁 改用原生分享面板、直接存入「照片」 |
| 字體（Noto Serif TC 等系統字） | 依賴手機系統字體 | ✅ iPhone 內建「宋體-繁／蘋方」，與網站在 iPhone 上的呈現相同 |

結論：約 90% 程式碼可直接共用，只需加一層「平台功能轉接」（網站走瀏覽器 API、App 走原生外掛）。

## 二、架構

```
thank-you-cards/
├─ docs/            ← 網站與 App 共用的網頁原始碼（GitHub Pages 照舊從這裡發佈）
│   └─ platform.js  ← 新增：判斷網站／App，切換分享、儲存、提醒、儲存空間的做法
├─ app/             ← 新增：Capacitor 專案（只在 App 分支開發，最後合併回 main）
│   ├─ package.json、capacitor.config.json
│   ├─ scripts/copy-web.mjs  ← 把 docs/ 複製成 App 的 www/（拿掉 sw.js、manifest）
│   ├─ ios/          ← Xcode 專案（由 Capacitor 產生）
│   └─ resources/    ← App 圖示、啟動畫面原始圖
├─ codemagic.yaml   ← 雲端 Mac 編譯與上傳 TestFlight
└─ 說明文件/
```

- 開發分支：`ios-app`。GitHub Pages 只讀 `main` 的 `docs/`，開發期間網站完全不受影響。
- 完成並測試後才合併回 `main`；之後改卡片、改文案，網站與 App 共用同一份。
- Android：Capacitor 同一份專案日後加 `npx cap add android` 即可，不需重寫。

## 三、版本（2026-12-03 查證）

| 項目 | 採用 | 依據 |
|---|---|---|
| Capacitor | 9.x（npm 目前最新 9.0） | 需 Xcode 27、Node 24 以上 |
| Xcode | 27.x（Codemagic 預設 27.2） | Apple 自 2026-04-28 起要求 Xcode 26／iOS 26 SDK 以上 |
| 最低支援 iOS | 16 | Capacitor 9 最低支援 |
| Node.js | 24 LTS（Codemagic 上指定） | 本機 v26 也可 |

## 四、第一版功能對照

| 需求 | 做法 |
|---|---|
| 保留所有原有功能 | 共用 docs/ 程式碼 |
| 完整離線 | 網頁與 cards.json 封裝在 App 內；試算表只在連網時當更新來源 |
| 依對象、主題分類 | 沿用現有雙層篩選 |
| 原生分享 | `@capacitor/share`（LINE、訊息、Email 等） |
| 存入相簿 | 原生「加入照片」權限（只寫入、不讀取相簿） |
| 收藏、製作紀錄 | 收藏沿用；「最近使用」擴充為「製作紀錄」（記錄分享／儲存過的卡片與時間，只存在手機） |
| 自訂文字、收件人、署名 | 維持網站做法：想送給誰（卡面標籤）＋署名；不開放改文案（見第六節） |
| 每日感謝提醒、自訂時間 | `@capacitor/local-notifications`（手機本機通知，不需伺服器） |
| App 圖示、啟動畫面 | 用現有圖示設計產生 1024px 圖示與啟動畫面 |
| 各尺寸 iPhone、Safe Area | CSS `env(safe-area-inset-*)`，在 Codemagic 模擬器截圖檢查 |
| 繁體中文 | 介面本來就是繁中；App 語系設為 zh-Hant |
| 隱私權政策、支援頁 | 放在 GitHub Pages（`docs/privacy.html`、`docs/support.html`），App 內也有連結 |

**Apple 審查 4.2（最低限度功能）**：App 不是單純包網站——內容與網頁封裝在 App 內、可完全離線，並使用原生分享、存入相簿、本機每日提醒、原生儲存，符合「提供超出網站的 App 體驗」的要求。

**隱私**：不收集任何資料、無帳號、無廣告、無分析工具。App Store「隱私權標籤」可填「不收集資料」。

## 五、需要本人處理的事（到時會給逐步說明）

1. **Apple Developer Program**：每年 US$99（約新台幣 3,300 元）。這是上架 App Store 唯一必要的費用，網站本身仍零月費。
2. **Codemagic 帳號**：用 GitHub 登入，個人免費方案每月有免費 Mac 編譯分鐘數，本專案足夠。
3. **App Store Connect**：建立 App 紀錄、產生 API Key（貼到 Codemagic，不放 GitHub）。
4. **TestFlight**：在自己和太太的 iPhone 安裝測試版。
5. **送審**：填寫 App 說明、截圖、隱私權標籤，按下送出。

## 六、已決定事項（使用者 2026-12-03）

1. **自訂文字、收件人**：維持現在做法——選卡＋「想送給誰」選單＋署名，不開放修改文案、不加收件人欄（與網站一致，介面最簡單）。
2. **卡片更新**：App 連網時讀取 Google 試算表「cards」的最新卡片；離線時用 App 內建卡片。
3. **Apple 開發者帳號**：目前還沒有，先把 App 做好，要上 TestFlight 時再提供申請步驟。

## 七、各階段工作

| 階段 | 內容 | 誰做 |
|---|---|---|
| 2 | 建 `ios-app` 分支、Capacitor 專案、platform.js、原生分享／相簿／提醒／Preferences、製作紀錄、Safe Area、隱私權與支援頁、圖示與啟動畫面 | Claude |
| 3 | 網頁版回歸測試（確保網站不變）、App 網頁在 iPhone 尺寸模擬測試、離線測試、套件授權與隱私檢查 | Claude |
| 4 | codemagic.yaml、上架素材清單（截圖尺寸、說明文字、關鍵字、分級）、逐步操作說明 | Claude |
| 4 | 申請 Apple 開發者、Codemagic 連線、TestFlight 安裝、送審 | 你（照說明操作） |

限制：Windows 上無法跑 iOS 模擬器，原生功能（分享、相簿、通知）的實機測試要等 Codemagic 編譯出 TestFlight 版後，在 iPhone 上確認。
