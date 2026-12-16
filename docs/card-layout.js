/* 卡面文字排版（簡約、經典共用）— V3.7
 * 1. 字級：標題 44–84px、內文 36–68px，每次 2px；以 1080×1440 標準畫布為準，預覽與 PNG 匯出同一套計算。
 * 2. 換行：依實際字型寬度與文字區寬度換行，不依固定字數。
 *    中文：保留文案原本的分行（作者的句子結構）；太長的行只在「詞與詞之間」切開（Intl.Segmenter 斷詞），
 *    優先斷在逗號、句號後面，各行長度盡量平均；行首不放標點、最後一行至少 3 個字。
 *    英文：只在單字之間換行，各行長度平均，最後一行不只剩一個單字。
 * 3. 放不下時：依使用者設定字級往下找能完整放進文字安全區的最大字級（每次 2px），
 *    並回傳 reduced，讓畫面提示使用者「這張卡以幾 px 顯示」— 不會沒有提示就縮小。
 */
(() => {
'use strict';
const SIZE = { title: { min: 44, max: 84, step: 2 }, body: { min: 36, max: 68, step: 2 },
               who: { min: 24, max: 56, step: 2 }, sender: { min: 24, max: 56, step: 2 } };   // 收件人、署名（V3.7.2）
const NO_START = '，。、！？；：,.!?;:」』）》〉…—～';
const NO_END = '「『（《〈';
const SOFT = '，、；：', HARD = '。！？';
const segmenter = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('zh-Hant', { granularity: 'word' }) : null;
const chars = s => Array.from(s);
const isPunct = c => NO_START.includes(c) || NO_END.includes(c);

// 中文斷詞：標點黏在前一個詞、開括號黏在後一個詞，這些位置不會被當成斷點
function tokensZh(s, byChar) {
  const raw = (!byChar && segmenter) ? Array.from(segmenter.segment(s), x => x.segment) : chars(s);
  const out = [];
  for (const t of raw) {
    const prev = out[out.length - 1];
    if (prev !== undefined && (NO_START.includes(chars(t)[0]) || NO_END.includes(chars(prev).slice(-1)[0]))) out[out.length - 1] = prev + t;
    else out.push(t);
  }
  return out;
}

// 把一段（不含換行）切成 n 行：動態規劃，讓各行寬度接近平均，並偏好斷在標點後面
function splitTokens(ctx, tk, n, max) {
  const m = tk.length, pre = [''];
  for (let i = 0; i < m; i++) pre.push(pre[i] + tk[i]);
  const W = (i, j) => ctx.measureText(pre[j].slice(pre[i].length)).width;
  const total = W(0, m), target = total / n;
  const lineCost = (i, j, last) => {
    const w = W(i, j); if (w > max) return Infinity;
    const body = chars(pre[j].slice(pre[i].length)).filter(c => !isPunct(c)).length;
    if (body < (last ? 3 : 2)) return Infinity;                       // 最後一行至少 3 個字，其他行至少 2 個字
    const d = (w - target) / max;
    const end = chars(tk[j - 1]).slice(-1)[0];
    const bonus = last ? 0 : HARD.includes(end) ? 10 : SOFT.includes(end) ? 8 : 0;   // 斷在標點後最自然
    // 避免把「不／容易」「沒有／人」這類單字詞跟它相連的詞拆開
    const lone = t => t !== undefined && chars(t).filter(c => !isPunct(c)).length === 1;
    const split1 = !last && !bonus && (lone(tk[j - 1]) || lone(tk[j])) ? 4 : 0;
    return d * d * 100 - bonus + split1;
  };
  // best[k][j]：前 j 個詞排成 k 行的最小成本
  const best = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity)), from = best.map(r => r.map(() => -1));
  best[0][0] = 0;
  for (let k = 1; k <= n; k++) for (let j = 1; j <= m; j++) for (let i = k - 1; i < j; i++) {
    if (best[k - 1][i] === Infinity) continue;
    const c = best[k - 1][i] + lineCost(i, j, k === n && j === m);
    if (c < best[k][j]) { best[k][j] = c; from[k][j] = i; }
  }
  if (best[n][m] === Infinity) return null;
  const lines = []; let j = m;
  for (let k = n; k > 0; k--) { const i = from[k][j]; lines.unshift(pre[j].slice(pre[i].length)); j = i; }
  return lines;
}
function wrapZh(ctx, str, max, font) {
  ctx.font = font;
  const out = [];
  for (const part of str.split('\n')) {
    if (!part) continue;
    if (ctx.measureText(part).width <= max) { out.push(part); continue; }
    let lines = null;
    for (const byChar of [false, true]) {                               // 詞太長放不下時才退回逐字（極少見）
      const tk = tokensZh(part, byChar), nMin = Math.ceil(ctx.measureText(part).width / max);
      for (let n = nMin; n <= Math.min(tk.length, nMin + 4) && !lines; n++) lines = splitTokens(ctx, tk, n, max);
      if (lines) break;
    }
    out.push(...(lines || [part]));
  }
  return out;
}
function wrapEn(ctx, str, max, font) {
  ctx.font = font;
  const W = s => ctx.measureText(s).width;
  const out = [];
  for (const part of str.split('\n')) {
    if (W(part) <= max) { out.push(part); continue; }
    const words = part.split(/\s+/);
    const greedy = w => { const ls = []; let line = ''; for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (line && W(t) > w) { ls.push(line); line = wd; } else line = t; } ls.push(line); return ls; };
    const n = greedy(max).length;
    let lo = max * 0.5, hi = max;                                       // 維持 n 行的最窄寬度 → 各行長度最平均
    for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (greedy(mid).length > n) lo = mid; else hi = mid; }
    let ls = greedy(hi);
    if (ls.length > 1 && !/\s/.test(ls[ls.length - 1])) {               // 最後一行不只剩一個單字
      const prev = ls[ls.length - 2].split(' ');
      if (prev.length > 2) { const moved = prev.pop(); ls[ls.length - 2] = prev.join(' '); ls[ls.length - 1] = moved + ' ' + ls[ls.length - 1]; }
    }
    for (let i = 0; i < ls.length - 1; i++) {                           // 行尾不留單一字母的字（I、a）
      const ws = ls[i].split(' '), last = ws[ws.length - 1];
      if (ws.length > 2 && /^[AaI]$/.test(last) && W(last + ' ' + ls[i + 1]) <= max) { ws.pop(); ls[i] = ws.join(' '); ls[i + 1] = last + ' ' + ls[i + 1]; }
    }
    if (ls.some(l => W(l) > max)) ls = greedy(max);
    out.push(...ls);
  }
  return out;
}
const wrapFor = lang => lang === 'zh-Hant' ? wrapZh : wrapEn;

/* 依設定字級排一個文字區塊；放不下（寬或高，或標題超過 maxLines 行）才每次縮 2px，並標記 reduced。
 * o = { text, lang, family, weight, size, min, step, width, maxH, lh, maxLines } → { fs, lines, h, reduced } */
function fit(ctx, o) {
  const wrap = wrapFor(o.lang);
  let r;
  for (let s = o.size; ; s -= o.step) {
    const font = `${o.weight || 400} ${s}px ${o.family}`;
    const lines = wrap(ctx, o.text, o.width, font);
    ctx.font = font;
    const h = (lines.length - 1) * s * o.lh + s;
    r = { fs: s, lines, h, reduced: s < o.size };
    const ok = h <= o.maxH && (!o.maxLines || lines.length <= o.maxLines) && lines.every(l => ctx.measureText(l).width <= o.width + 0.5);
    if (ok || s - o.step < o.min) return Object.assign(r, { overflow: !ok });
  }
}
const clampSize = (part, v) => { const S = SIZE[part]; v = Math.round(v / S.step) * S.step; return Math.min(S.max, Math.max(S.min, v)); };

window.TY_LAYOUT = { SIZE, wrapZh, wrapEn, wrapFor, fit, clampSize, tokensZh };
})();
