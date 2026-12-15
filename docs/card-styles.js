/* 「謝謝你，真好。」卡片風格：Simple（原有設計，在 app.js draw()）與 Classic（經典）
 * Classic：使用者提供的五張無文字背景（docs/classic/*.jpg，美術不可修改）＋程式動態疊加文字。
 * 所有 Classic 的色碼、背景、藝術字、版面、字級集中在 CLASSIC 設定；新增風格時在 STYLES 加一筆即可。
 * 卡面尺寸與 Simple 相同：1080×1440（3:4）。預覽與匯出用同一張 canvas。
 */
(function () {
'use strict';

const STYLES = ['simple', 'classic'];
const STYLE_KEY = 'ty.style.v1';

/* ---------- Classic 設定（集中管理） ---------- */
const CLASSIC = {
  base: '',                                // 背景圖路徑前綴（網站與 App 為 ''）
  inkBody: '#3B3732',                      // 主文案墨色（暖炭灰）
  gold: '#B8913E',                         // 細線、點綴
  themes: {
    presence:       { bg: 'classic/presence.jpg',       ink: '#2F6A4F', script: 'Together' },
    thoughtfulness: { bg: 'classic/thoughtfulness.jpg', ink: '#AD4458', script: 'Care' },
    encouragement:  { bg: 'classic/encouragement.jpg',  ink: '#2B5A9C', script: 'Encourage' },
    appreciation:   { bg: 'classic/appreciation.jpg',   ink: '#9C6B12', script: 'Appreciate', area: { cx: 560, textW: 620 } },       // 左側葉片：文字區略右移
    teamwork:       { bg: 'classic/teamwork.jpg',       ink: '#664A98', script: 'Co-create', area: { cx: 590, textW: 560, top: 420, bottom: 990 } }   // 左下植物較寬：文字區右移、略窄、略往上
  },
  // 版面（1080×1440 座標）。文字區避開五張背景的彩色圖形（實測五張共同的淺色區域約 x 200–880、y 400–1080）
  layout: {
    cx: 545, textW: 630,                   // 主文字區：置中，寬 630（左側有植物圖形的背景也不碰到文字）
    top: 440, bottom: 1060,                // 文字群組（收件人→標題→主文案→署名）在此範圍垂直置中
    scriptRight: 930, scriptY: 1236        // 右下英文藝術字（右緣、基線附近中心 y）
  },
  type: {
    'zh-Hant': { serif: '"Noto Serif TC","Songti TC","PMingLiU",serif', titleWeight: 600, title: 54, body: 46, keepMin: 38, bodyMin: 30, lh: 1.75 },
    en:        { serif: 'Georgia,"Times New Roman","Noto Serif",serif', titleWeight: 400, title: 54, body: 46, keepMin: 36, bodyMin: 30, lh: 1.5 }
  },
  sans: '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif',
  script: '"Great Vibes"', scriptSize: 92
};

/* ---------- 背景與字型載入（快取） ---------- */
const imgs = {};
function loadBg(theme) {
  const t = CLASSIC.themes[theme];
  if (!imgs[theme]) imgs[theme] = new Promise((res, rej) => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => res(im); im.onerror = () => { delete imgs[theme]; rej(new Error('Classic 背景載入失敗：' + t.bg)); };
    im.src = CLASSIC.base + t.bg;
  });
  return imgs[theme];
}
let fontReady = null;
function loadFonts() {
  if (!fontReady) fontReady = (document.fonts && document.fonts.load)
    ? document.fonts.load(`${CLASSIC.scriptSize}px ${CLASSIC.script}`, 'TogetherCareEncourageAppreciateCo-create').catch(() => {})
    : Promise.resolve();
  return fontReady;
}
// 卡面需要的資源是否已就緒（未就緒時 app.js 先等待再繪製，確保預覽＝匯出）
function ready(style, theme) {
  if (style !== 'classic') return Promise.resolve();
  return Promise.all([loadBg(theme), loadFonts()]);
}
function preload() { Object.keys(CLASSIC.themes).forEach(t => loadBg(t).catch(() => {})); loadFonts(); }

/* ---------- 卡面文字大小（標題、內文各自 小／中／大；中＝原本設計） ---------- */
const SIZES = ['s', 'm', 'l'], SIZE_KEY = 'ty.textSize.v1';
const TITLE_SCALE = { s: .85, m: 1, l: 1.2 };
// 依使用者設定調整字級範圍。大字：至少比原設計大約 6%，原本分行放不下時才重新均衡換行
function sizeType(T, size) {
  const sz = size || {}, t = Object.assign({}, T), ts = TITLE_SCALE[sz.title] || 1;
  t.title = Math.round(T.title * ts);
  if (T.titleMin) t.titleMin = Math.round(T.titleMin * Math.min(ts, 1));
  if (sz.body === 's') { t.body = Math.round(T.body * .8); t.keepMin = Math.round(T.keepMin * .8); t.bodyMin = Math.round(T.bodyMin * .8); }
  if (sz.body === 'l') { t.body = Math.round(T.body * 1.15); t.keepMin = Math.round(T.body * 1.06); t.lh = Math.max(1.4, T.lh * .9); }   // 大字：行距略收，讓字能放大
  // 標題一定比內文大（使用者 2026-12-15 決定）：至少是內文起始字級的 1.08 倍
  t.title = Math.max(t.title, Math.round(t.body * 1.08));
  return t;
}
// 大字若因空間不足反而比原設計小，就改用原設計（大字永遠不會比中字小）
function pickLarge(size, large, medium) { return size && size.body === 'l' && medium.fs >= large.fs ? medium : large; }

/* ---------- 文字工具 ---------- */
function fitFont(ctx, str, weight, size, min, family, max) {
  let s = size; while (s > min && (ctx.font = `${weight} ${s}px ${family}`, ctx.measureText(str).width > max)) s--;
  return s;
}

/* ---------- Classic 繪製 ----------
 * o = { theme, lang, title, text, who, sender, wrap(str, max, font) → lines }
 * 回傳 { fs, lines } 供測試記錄。背景須先以 ready() 載入。 */
function drawClassic(ctx, o, bgImage) {
  const th = CLASSIC.themes[o.theme], L = Object.assign({}, CLASSIC.layout, th.area), T0 = CLASSIC.type[o.lang] || CLASSIC.type.en, T = sizeType(T0, o.size), sans = CLASSIC.sans;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.drawImage(bgImage, 0, 0, 1080, 1440);

  // 卡面不顯示主題分類標籤（使用者 2026-12-11 決定）

  // 1) 文字群組：收件人 → 情境標題 → 金色短線 → 主文案 → 署名，整組垂直置中
  const who = (o.who || '').trim(), sender = (o.sender || '').trim();
  const whoSize = who ? fitFont(ctx, who, 400, 32, 22, sans, L.textW) : 0;
  const titleSize = fitFont(ctx, o.title, T.titleWeight, T.title, 24, T.serif, L.textW);
  const senderSize = sender ? fitFont(ctx, sender, 400, 30, 22, sans, L.textW - 40) : 0;
  const gapWho = 46, gapTitle = 34, gapRule = 50, gapSender = 52;
  const fixed = (who ? whoSize + gapWho : 0) + titleSize + gapTitle + gapRule + (sender ? gapSender + senderSize : 0);
  const room = L.bottom - L.top - fixed;
  // 主文案：先保留原本分行並在 body→keepMin 間縮小；放不下才自動換行（不低於 bodyMin）
  const want = o.text.split('\n').length;
  const fit = U => {
    let fs, lines;
    for (fs = U.body; fs >= U.keepMin; fs--) {
      lines = o.wrap(o.text, L.textW, `${fs}px ${U.serif}`);
      if (lines.length === want && lines.length * fs * U.lh <= room) return { fs, lines };
    }
    for (fs = U.body; ; fs--) { lines = o.wrap(o.text, L.textW, `${fs}px ${U.serif}`); if (lines.length * fs * U.lh <= room || fs <= U.bodyMin) return { fs, lines }; }
  };
  const { fs, lines } = pickLarge(o.size, fit(T), o.size && o.size.body === 'l' ? fit(T0) : { fs: 0 });
  const lh = fs * T.lh, bodyH = (lines.length - 1) * lh + fs;
  const total = fixed + bodyH;
  let y = L.top + (L.bottom - L.top - total) / 2;
  ctx.textAlign = 'center';
  if (who) { ctx.font = `400 ${whoSize}px ${sans}`; ctx.fillStyle = CLASSIC.inkBody; ctx.globalAlpha = .82; ctx.fillText(who, L.cx, y + whoSize / 2); ctx.globalAlpha = 1; y += whoSize + gapWho; }
  ctx.font = `${T.titleWeight} ${titleSize}px ${T.serif}`; ctx.fillStyle = th.ink; ctx.fillText(o.title, L.cx, y + titleSize / 2); y += titleSize + gapTitle;
  // 金色短線＋中央小菱形
  ctx.strokeStyle = CLASSIC.gold; ctx.fillStyle = CLASSIC.gold; ctx.lineWidth = 1.6; ctx.globalAlpha = .9;
  ctx.beginPath(); ctx.moveTo(L.cx - 70, y); ctx.lineTo(L.cx - 12, y); ctx.moveTo(L.cx + 12, y); ctx.lineTo(L.cx + 70, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(L.cx, y - 5); ctx.lineTo(L.cx + 5, y); ctx.lineTo(L.cx, y + 5); ctx.lineTo(L.cx - 5, y); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  y += gapRule;
  ctx.font = `${fs}px ${T.serif}`; ctx.fillStyle = CLASSIC.inkBody;
  lines.forEach((l, i) => ctx.fillText(l, L.cx, y + fs / 2 + i * lh));
  y += bodyH;
  if (sender) { ctx.font = `400 ${senderSize}px ${sans}`; ctx.fillStyle = CLASSIC.inkBody; ctx.globalAlpha = .82; ctx.fillText('— ' + sender, L.cx, y + gapSender + senderSize / 2); ctx.globalAlpha = 1; }

  // 2) 右下英文藝術字（Great Vibes）
  ctx.font = `${CLASSIC.scriptSize}px ${CLASSIC.script}`; ctx.fillStyle = th.ink; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(255,250,240,.85)'; ctx.shadowBlur = 18;
  ctx.fillText(th.script, L.scriptRight, L.scriptY);
  ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  ctx.restore();
  return { fs, lines };
}

window.TY_STYLES = { STYLES, STYLE_KEY, SIZES, SIZE_KEY, sizeType, pickLarge, CLASSIC, ready, preload, loadBg, drawClassic,
  supported: s => STYLES.includes(s) };
})();
