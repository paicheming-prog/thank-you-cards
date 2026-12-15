# App Store 英文商店頁（隨 1.1 版一起送審）

中文商店頁保持不變。這份是**新增的「英文（美國）」語言**：iPhone 語言設成英文或其他不支援語言的人，會看到這裡的內容。
下面灰色框裡的英文，直接整段複製貼上即可（字數都已確認在 Apple 上限內）。

---

## 一、要貼上的英文內容

### 1. 名稱 Name（上限 30 字元，目前 16）
```
Glad You're Here
```
若送出時顯示「名稱已被使用」，依序改用：
```
Glad You're Here: Thanks
```
```
Glad You're Here Cards
```

### 2. 副標題 Subtitle（上限 30，目前 24）
```
Thank-you cards to share
```

### 3. 宣傳文字 Promotional Text（上限 170，目前 138；之後隨時可改，不用送審）
```
Say the thanks you've been meaning to say. Pick a heartfelt card, add a name, and share it in seconds. New in 1.1: the Classic card style.
```

### 4. 描述 Description
```
Some thanks are hard to put into words. Glad You're Here gives you the words.

Choose from 167 original thank-you cards, each one written about a small, real moment: the late-night snack, the quiet company, the encouragement that came at just the right time. Pick a card, add a name if you like, and send it with a tap.

WHO IS IT FOR?
Filter cards by who you're thanking: partner, child, parents, family, friend, coworker, manager, or yourself. Then choose a theme: Presence, Thoughtfulness, Encouragement, Appreciation, or Teamwork.

TWO CARD STYLES
• Simple: clean, timeless, and heartfelt.
• Classic: hand-painted watercolor designs for a card worth keeping.
Switch anytime. Your card, name, and signature stay the same.

EASY TO USE
• Draw a random card, or browse one by one
• Add a recipient and a signature (optional)
• Save your favorites
• Share the card as an image, save it to Photos, or copy the text
• Cards in English and Traditional Chinese

PRIVATE BY DESIGN
• No account, no sign-up
• Works completely offline
• Names you type stay on your iPhone and are never uploaded
• No ads, no tracking

Thank the people who make your days better. They'll be glad you did.
```

### 5. 關鍵字 Keywords（上限 100，目前 100；逗號後不加空格）
```
thank you,gratitude,appreciation,card,kind words,greeting,note,family,friend,coworker,encourage,love
```

### 6. 此版本新增內容 What's New in This Version（1.1）
英文：
```
• New Classic card style with hand-painted watercolor designs
• Choose your style anytime from the "Card Style" button
• Your favorites, names, and settings are kept
```
中文（貼在中文語言的同一欄）：
```
・新增「經典」卡片風格，水彩手繪背景
・可隨時用「卡片風格」按鈕切換
・原本的收藏、收件人、署名與設定都會保留
```

### 7. 網址（與中文相同，網頁已有英文段落）
- 支援網址 Support URL：`https://paicheming-prog.github.io/thank-you-cards/support.html`
- 隱私權政策網址：`https://paicheming-prog.github.io/thank-you-cards/privacy.html`

---

## 二、操作步驟（用電腦開 App Store Connect）

> 先等 Codemagic 編譯好 1.1.0、TestFlight 實機測試沒問題，再做這些步驟。

**A. 新增 1.1 版本**
1. 進入 App Store Connect →「App」→ 點「謝謝你，真好。」。
2. 左側「iOS App」旁的「＋」→ 輸入 `1.1` → 建立。

**B. 新增英文語言**
3. 頁面右上角有語言選單（目前顯示「繁體中文」），點開 →「新增語言」或「Add Language」→ 選「**英文（美國）English (U.S.)**」。
4. 語言選單切到「英文（美國）」。

**C. 填版本頁（英文）**
5. 依序貼上：宣傳文字（第 3 項）、描述（第 4 項）、關鍵字（第 5 項）、支援網址（第 7 項）、此版本新增內容（第 6 項）。
6. 截圖：先不用上傳，沒有上傳時 Apple 會自動沿用中文截圖。之後我可以幫你做英文截圖再換。

**D. 填名稱與副標題（英文）**
7. 左側點「**App 資訊**」→ 語言選單切到「英文（美國）」。
8. 貼上名稱（第 1 項）、副標題（第 2 項）。
9. 「隱私權政策網址」貼第 7 項 → 右上角「儲存」。
   - 若出現名稱已被使用，換第 1 項的備選名稱再存。

**E. 中文也補上新增內容**
10. 語言切回「繁體中文」→ 回到 1.1 版本頁 →「此版本新增內容」貼第 6 項的中文。

**F. 送審**
11. 「建置版本」選 1.1.0（TestFlight 測好的那一個）。
12. 「App 審查資訊」附件與備註沿用即可 → 右上角「新增以供審查」→「提交審查」。
   - ⚠ 送審前請先告訴我，我再幫你確認一次。

---

## 三、桌面圖示下方的名稱（2026-12-14 決定，已加入 1.1 程式）
- iPhone 語言是中文 → 「謝謝你真好」（不變）
- iPhone 語言是英文（或英文排在其他語言前面）→ 「**Glad U here**」
- 已放在 App 分支 `feature/classic-ios-app`（`app/ios/App/App/en.lproj`、`zh-Hant.lproj` 的 InfoPlist.strings）。
- 商店頁的名稱仍是 Glad You're Here（商店頁和桌面名稱是分開的）。
