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
    presence:       { bg: 'classic/presence.jpg',       ink: '#2F6A4F', script: 'Together', area: { cx: 555, textW: 590 } },   // 左下花葉：文字區略窄
    thoughtfulness: { bg: 'classic/thoughtfulness.jpg', ink: '#AD4458', script: 'Care' },
    encouragement:  { bg: 'classic/encouragement.jpg',  ink: '#2B5A9C', script: 'Encourage' },
    appreciation:   { bg: 'classic/appreciation.jpg',   ink: '#9C6B12', script: 'Appreciate', area: { cx: 585, textW: 600, top: 400, bottom: 1000 } },   // 左下葉片：文字區右移、整組略往上
    teamwork:       { bg: 'classic/teamwork.jpg',       ink: '#664A98', script: 'Co-create', area: { cx: 590, textW: 560, top: 370, bottom: 1030 } }   // 左下植物較寬：文字區右移、略窄、略往上
  },
  // 版面（1080×1440 座標）。文字區避開五張背景的彩色圖形（實測五張共同的淺色區域約 x 200–880、y 400–1080）
  layout: {
    cx: 545, textW: 630,                   // 主文字區：置中，寬 630（左側有植物圖形的背景也不碰到文字）
    top: 440, bottom: 1060,                // 文字群組（收件人→標題→主文案→署名）在此範圍垂直置中
    scriptRight: 930, scriptY: 1236        // 右下英文藝術字（右緣、基線附近中心 y）
  },
  type: {
    'zh-Hant': { serif: '"Noto Serif TC","Songti TC","PMingLiU",serif', titleWeight: 600, title: 54, body: 46, who: 32, sender: 30, lh: 1.62, titleLh: 1.25 },
    en:        { serif: 'Georgia,"Times New Roman","Noto Serif",serif', titleWeight: 400, title: 54, body: 46, who: 32, sender: 30, lh: 1.45, titleLh: 1.2 }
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

/* ---------- 文字工具 ---------- */
function fitFont(ctx, str, weight, size, min, family, max) {
  let s = size; while (s > min && (ctx.font = `${weight} ${s}px ${family}`, ctx.measureText(str).width > max)) s--;
  return s;
}

/* ---------- Classic 繪製 ----------
 * o = { theme, lang, title, text, who, sender, titleSize, bodySize }（字級省略＝推薦字級）
 * 回傳 { fs, ts, lines, reduced } 供畫面提示與測試。背景須先以 ready() 載入。 */
function drawClassic(ctx, o, bgImage) {
  const th = CLASSIC.themes[o.theme], L = Object.assign({}, CLASSIC.layout, th.area), T = CLASSIC.type[o.lang] || CLASSIC.type.en, sans = CLASSIC.sans;
  const LAY = window.TY_LAYOUT, SZ = LAY.SIZE;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.drawImage(bgImage, 0, 0, 1080, 1440);

  // 卡面不顯示主題分類標籤（使用者 2026-12-11 決定）

  // 1) 文字群組：收件人 → 情境標題 → 金色短線 → 主文案 → 署名，整組依實際高度垂直置中（每張背景各自的文字安全區）
  const who = (o.who || '').trim(), sender = (o.sender || '').trim();
  const whoReq = o.whoSize || T.who, senderReq = o.senderSize || T.sender;      // 收件人、署名字級（使用者可調）；名字太長才依寬度縮小
  const whoSize = who ? fitFont(ctx, who, 400, whoReq, 20, sans, L.textW) : 0;
  const senderSize = sender ? fitFont(ctx, '— ' + sender, 400, senderReq, 20, sans, L.textW) : 0;
  const gapWho = 36, gapTitle = 28, gapRule = 42, gapSender = 42;
  const H = L.bottom - L.top;
  // 標題先依設定排；若內文縮到最小仍放不下，標題再每次縮 2px，直到整組放進文字安全區
  let tl, bd, fixed;
  for (let tsz = o.titleSize || T.title; ; tsz -= SZ.title.step) {
    tl = LAY.fit(ctx, { text: o.title, lang: o.lang, family: T.serif, weight: T.titleWeight, size: tsz,
      min: SZ.title.min, step: SZ.title.step, width: L.textW, maxH: H * .3, lh: T.titleLh, maxLines: 2 });
    fixed = (who ? whoSize + gapWho : 0) + tl.h + gapTitle + gapRule + (sender ? gapSender + senderSize : 0);
    bd = LAY.fit(ctx, { text: o.text, lang: o.lang, family: T.serif, size: o.bodySize || T.body,
      min: SZ.body.min, step: SZ.body.step, width: L.textW, maxH: H - fixed, lh: T.lh });
    if (!bd.overflow || tl.fs - SZ.title.step < SZ.title.min) break;
  }
  tl.reduced = tl.fs < (o.titleSize || T.title);
  const fs = bd.fs, lines = bd.lines, lh = fs * T.lh;
  const total = fixed + bd.h;
  let y = L.top + Math.max(0, (H - total) / 2 - 8);          // 視覺校正：整組略為上移 8px
  ctx.textAlign = 'center';
  if (who) { ctx.font = `400 ${whoSize}px ${sans}`; ctx.fillStyle = CLASSIC.inkBody; ctx.globalAlpha = .82; ctx.fillText(who, L.cx, y + whoSize / 2); ctx.globalAlpha = 1; y += whoSize + gapWho; }
  ctx.font = `${T.titleWeight} ${tl.fs}px ${T.serif}`; ctx.fillStyle = th.ink;
  tl.lines.forEach((l, i) => ctx.fillText(l, L.cx, y + tl.fs / 2 + i * tl.fs * T.titleLh)); y += tl.h + gapTitle;
  // 金色短線＋中央小菱形
  ctx.strokeStyle = CLASSIC.gold; ctx.fillStyle = CLASSIC.gold; ctx.lineWidth = 1.6; ctx.globalAlpha = .9;
  ctx.beginPath(); ctx.moveTo(L.cx - 70, y); ctx.lineTo(L.cx - 12, y); ctx.moveTo(L.cx + 12, y); ctx.lineTo(L.cx + 70, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(L.cx, y - 5); ctx.lineTo(L.cx + 5, y); ctx.lineTo(L.cx, y + 5); ctx.lineTo(L.cx - 5, y); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  y += gapRule;
  ctx.font = `${fs}px ${T.serif}`; ctx.fillStyle = CLASSIC.inkBody;
  lines.forEach((l, i) => ctx.fillText(l, L.cx, y + fs / 2 + i * lh));
  y += bd.h;
  if (sender) { ctx.font = `400 ${senderSize}px ${sans}`; ctx.fillStyle = CLASSIC.inkBody; ctx.globalAlpha = .82; ctx.fillText('— ' + sender, L.cx, y + gapSender + senderSize / 2); ctx.globalAlpha = 1; }

  // 2) 右下英文藝術字（Great Vibes）
  ctx.font = `${CLASSIC.scriptSize}px ${CLASSIC.script}`; ctx.fillStyle = th.ink; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(255,250,240,.85)'; ctx.shadowBlur = 18;
  ctx.fillText(th.script, L.scriptRight, L.scriptY);
  ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  ctx.restore();
  return { fs, ts: tl.fs, lines, titleLines: tl.lines, reduced: bd.reduced || tl.reduced || (who && whoSize < whoReq) || (sender && senderSize < senderReq), overflow: bd.overflow || tl.overflow };
}

window.TY_STYLES = { STYLES, STYLE_KEY, CLASSIC, ready, preload, loadBg, drawClassic,
  supported: s => STYLES.includes(s) };
})();
