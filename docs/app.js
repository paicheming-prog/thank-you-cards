/* 謝謝你，真好。V3 — 主程式
 * 卡片資料來源（依序）：Google 試算表（config.js 設定）→ 最近一次成功同步（本機）→ 內建 cards.json
 * 收藏、最近使用、抽卡進度只存在使用者自己的裝置（localStorage），不上傳。
 */
(() => {
'use strict';
const CFG = window.TY_CONFIG || {};
const VERSION = CFG.version || '3';
// 固定五大分類與配色（沿用 V2.0 色碼；不開放手動選色）
const CATEGORIES = ['陪伴', '體貼', '鼓勵', '欣賞', '合作'];
const PALETTE = {
  '陪伴': ['#82ABA3', '#F4F2E9'], // 鼠尾草綠
  '體貼': ['#D6A1A7', '#FFF2EE'], // 玫瑰粉
  '鼓勵': ['#96B3C9', '#F0F6F8'], // 霧藍
  '欣賞': ['#D5BA81', '#FFFAEC'], // 暖杏
  '合作': ['#B6A3C1', '#F7F0F7']  // 淡紫
};
// 感謝對象：固定 8 個完整標籤（資料以半形「|」分隔，可多選），比對時以完整標籤為準，不做模糊比對
const AUDIENCES = ['伴侶', '孩子', '父母', '家人', '朋友', '同事', '主管', '自己'];
const tagLabel = a => a === '自己' ? '給努力的自己' : '給' + a;
const parseAud = v => String(v ?? '').split('|').map(s => s.trim()).filter(Boolean);
const LS = { cache: 'ty.cards.cache.v1', fav: 'ty.fav.v1', recent: 'ty.recent.v1', deck: 'ty.deck.v1', state: 'ty.state.v1' };
const RECENT_MAX = 30;

// App（iOS）版才有的原生功能轉接（app/src/native.js）；網站上為 null，行為完全不變
const NATIVE = window.TY_NATIVE || null;
const $ = s => document.getElementById(s);
const canvas = $('card'), ctx = canvas.getContext('2d');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} if (NATIVE) NATIVE.persist(k, v); }
};

let cards = [];            // 啟用中的卡片
let byId = new Map();
let report = { source: '', errors: [], warnings: [], total: 0, disabled: 0, updated: '' };
let aud = '';              // 想送給誰：'' = 不限對象
let builtinAud = new Map(); // 內建 cards.json 的適用對象（試算表尚未加「適用對象」欄時的備援）
let listKey = 'all';       // all | 分類名稱 | fav | recent
let list = [];             // 目前範圍內的卡片
let pos = 0;
let current = null;
let file = null, revision = 0;
let fav = new Set(store.get(LS.fav, []));
let recent = store.get(LS.recent, []);

/* ---------- 資料讀取與驗證 ---------- */
function parseCSV(text) {
  const rows = []; let row = [], field = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim() !== ''));
}
const HEADERS = {
  id: ['卡片編號', '編號', 'id'],
  category: ['分類', 'category'],
  title: ['標題', '中文標題', 'title'],
  text: ['文案', '中文文案', 'text'],
  enabled: ['啟用', '啟用狀態', 'enabled'],
  created: ['建立日期', 'created'],
  note: ['備註', 'note'],
  audiences: ['適用對象', '對象', 'audiences']
};
function rowsToObjects(rows) {
  const head = rows[0].map(h => String(h).trim().toLowerCase());
  const col = {};
  for (const [k, names] of Object.entries(HEADERS)) col[k] = head.findIndex(h => names.some(n => n.toLowerCase() === h));
  // 防呆：標題列的「啟用」格若被誤設成核取方塊，會變成 TRUE/FALSE，仍視為啟用欄
  if (col.enabled < 0) col.enabled = head.findIndex(h => h === 'true' || h === 'false');
  if (col.id < 0 || col.category < 0 || col.title < 0 || col.text < 0) throw new Error('試算表缺少必要欄位：卡片編號、分類、標題、文案');
  return rows.slice(1).map((r, i) => {
    const o = { _row: i + 2 };
    for (const k of Object.keys(HEADERS)) o[k] = col[k] >= 0 ? (r[col[k]] ?? '') : undefined;
    return o;
  });
}
function parseEnabled(v) {
  if (v === undefined || v === null) return true;
  if (typeof v === 'boolean') return v;
  const s = String(v).trim().toLowerCase();
  if (s === '') return null;
  if (['true', '1', 'y', 'yes', '是', '啟用', 'v', '✓', 'o'].includes(s)) return true;
  if (['false', '0', 'n', 'no', '否', '停用', 'x'].includes(s)) return false;
  return null;
}
const norm = s => String(s).replace(/[\s，。、！？,.!?「」『』：；]/g, '');
function validate(raw) {
  const errors = [], warnings = [], ids = new Set(), texts = new Map(), ok = [];
  let disabled = 0;
  for (const r of raw) {
    const where = r._row ? `第 ${r._row} 列` : (r.id || '?');
    const id = String(r.id ?? '').trim();
    const category = String(r.category ?? '').trim();
    const title = String(r.title ?? '').trim();
    const text = String(r.text ?? '').replace(/\r/g, '').replace(/\\n|｜/g, '\n').split('\n').map(s => s.trim()).filter(Boolean).join('\n');
    if (!id && !title && !text) continue;
    if (!id) { errors.push(`${where}：卡片編號空白，已略過`); continue; }
    if (ids.has(id)) { errors.push(`${where}：卡片編號 ${id} 重複，已略過`); continue; }
    ids.add(id);
    if (!CATEGORIES.includes(category)) { errors.push(`${where}（${id}）：分類「${category}」不是五大分類之一，已略過`); continue; }
    if (!title) { errors.push(`${where}（${id}）：標題空白，已略過`); continue; }
    if (!text) { errors.push(`${where}（${id}）：文案空白，已略過`); continue; }
    let en = parseEnabled(r.enabled);
    if (en === null) { warnings.push(`${where}（${id}）：啟用欄位「${r.enabled}」無法判讀，視為啟用`); en = true; }
    if (!en) { disabled++; continue; }
    if ([...title].length > 10) warnings.push(`${id}：標題超過 10 字，卡面字級會自動縮小`);
    const lines = text.split('\n');
    if (lines.length > 4 || lines.some(l => [...l].length > 16)) warnings.push(`${id}：文案超過建議長度（每行 ≤16 字、最多 4 行），卡面字級會自動縮小`);
    const key = norm(text);
    if (texts.has(key)) warnings.push(`${id}：文案與 ${texts.get(key)} 重複`);
    else texts.set(key, id);
    let audiences = null;   // null = 資料來源沒有「適用對象」欄
    if (r.audiences !== undefined) {
      const tags = parseAud(r.audiences);
      const bad = tags.filter(t => !AUDIENCES.includes(t));
      if (bad.length) warnings.push(`${id}：適用對象「${bad.join('、')}」不是固定標籤，已忽略`);
      audiences = tags.filter(t => AUDIENCES.includes(t));
      if (!audiences.length) warnings.push(`${id}：未設定適用對象，只會在「不限對象」時出現`);
    }
    ok.push({ id, category, title, text, audiences, created: String(r.created ?? '').trim() });
  }
  // 依固定分類順序排列，分類內維持資料順序
  ok.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));
  return { cards: ok, errors, warnings, disabled, total: ok.length + disabled };
}

function fetchWithTimeout(url, ms, opts = {}) {
  const ctl = 'AbortController' in window ? new AbortController() : null;
  const t = setTimeout(() => ctl && ctl.abort(), ms);
  return fetch(url, { ...opts, signal: ctl && ctl.signal }).finally(() => clearTimeout(t));
}
async function loadBuiltin() {
  const res = await fetchWithTimeout('cards.json', 10000, { cache: 'no-cache' });
  if (!res.ok) throw new Error('cards.json ' + res.status);
  const j = await res.json();
  return { raw: j.cards, updated: j.updated || '' };
}
async function loadSheet() {
  const url = CFG.sheetCsvUrl + (CFG.sheetCsvUrl.includes('?') ? '&' : '?') + 't=' + Date.now();
  const res = await fetchWithTimeout(url, (CFG.sheetTimeoutSec || 8) * 1000, { cache: 'no-store' });
  if (!res.ok) throw new Error('試算表回應 ' + res.status);
  const text = await res.text();
  if (/^\s*</.test(text)) throw new Error('試算表回傳的不是 CSV（請確認已「發佈到網路」並選擇 CSV）');
  return rowsToObjects(parseCSV(text));
}
function apply(result, source, updated) {
  if (result.cards.some(c => c.audiences === null)) {
    for (const c of result.cards) if (c.audiences === null) c.audiences = builtinAud.get(c.id) || [];
    result.warnings.unshift('資料來源沒有「適用對象」欄，暫時使用網站內建的對象分類（請在試算表加上 H 欄「適用對象」）');
  }
  cards = result.cards;
  byId = new Map(cards.map(c => [c.id, c]));
  report = { source, updated, errors: result.errors, warnings: result.warnings, total: result.total, disabled: result.disabled };
  if (result.errors.length || result.warnings.length) console.warn('[卡片檢查]', source, result.errors, result.warnings);
}

async function init() {
  $('ver').textContent = 'V' + VERSION;
  if (NATIVE) { await NATIVE.ready; fav = new Set(store.get(LS.fav, [])); recent = store.get(LS.recent, []); }
  const saved = store.get(LS.state, {});
  // 1) 先用最近一次成功同步的試算表資料（若有），否則用內建 cards.json，讓畫面立刻可用
  const cache = CFG.sheetCsvUrl ? store.get(LS.cache, null) : null;
  let usedCache = false, builtin = null;
  try { builtin = await loadBuiltin(); builtinAud = new Map(builtin.raw.map(c => [c.id, parseAud(c.audiences)])); }
  catch (e) { console.warn('內建 cards.json 讀取失敗', e); }
  if (cache && cache.url === CFG.sheetCsvUrl && Array.isArray(cache.raw)) {
    const v = validate(cache.raw);
    if (v.cards.length) { apply(v, '最近同步', cache.time); usedCache = true; }
  }
  if (!usedCache) {
    if (builtin) apply(validate(builtin.raw), '內建', builtin.updated);
    else { status('卡片資料讀取失敗，請檢查網路後重新整理。'); return; }
  }
  setupThemeOptions(saved.listKey);
  restore(saved);
  // 2) 背景讀取 Google 試算表，成功就更新並存到本機
  if (CFG.sheetCsvUrl) {
    try {
      const raw = await loadSheet();
      const v = validate(raw);
      if (!v.cards.length) throw new Error('試算表中沒有可用的卡片');
      const sig = () => cards.map(c => c.id + c.title + c.text + c.audiences.join('|')).join('/');
      const before = sig();
      apply(v, 'Google 試算表', new Date().toLocaleString('zh-TW'));
      store.set(LS.cache, { url: CFG.sheetCsvUrl, time: report.updated, raw: raw.map(({ _row, ...o }) => o) });
      if (before !== sig()) {
        const id = current && current.id;
        setupThemeOptions(listKey);
        restore({ listKey, cardId: id });
        if (usedCache) status(`卡片已更新，目前共 ${cards.length} 張。`);
      } else updateCount();
    } catch (e) {
      console.warn('試算表讀取失敗，改用' + report.source + '卡片：', e);
      report.sheetError = String(e.message || e);
      updateCount();
    }
  }
  if (new URLSearchParams(location.search).has('check')) showCheck();
}

/* ---------- 範圍與導覽 ---------- */
// 第一層：感謝對象（完整標籤比對）；第二層：感謝主題／收藏／最近使用
const fits = c => !aud || c.audiences.includes(aud);
function listFor(key) {
  const base = cards.filter(fits);
  if (key === 'all') return base;
  if (key === 'fav') return base.filter(c => fav.has(c.id));
  if (key === 'recent') return recent.map(id => byId.get(id)).filter(c => c && fits(c));
  return base.filter(c => c.category === key);
}
function setupThemeOptions(selected) {
  const sel = $('theme');
  const prev = selected || sel.value || 'all';
  sel.innerHTML = '';
  sel.add(new Option(`全部卡片（${listFor('all').length}）`, 'all'));
  for (const c of CATEGORIES) { const n = listFor(c).length, o = new Option(`${c}（${n}）`, c); o.disabled = n === 0; sel.add(o); }
  sel.add(new Option(`♥ 我的收藏（${listFor('fav').length}）`, 'fav'));
  sel.add(new Option(`最近使用（${listFor('recent').length}）`, 'recent'));
  sel.value = [...sel.options].some(o => o.value === prev && !o.disabled) ? prev : 'all';
  updateCount();
}
function refreshOptionCounts() { setupThemeOptions($('theme').value); }
function updateCount() {
  // 總數與各分類數已顯示在「感謝主題」選單與張數列；這裡只在主控台記錄
  console.info(`共 ${cards.length} 張：` + CATEGORIES.map(c => `${c} ${listFor(c).length}`).join('、'));
}
// 版面配置：桌機 → 抽卡列在左欄頂端（V2.0 原位置）；手機 → 抽卡列緊接卡片下方（單手操作），張數列在其下
const mq = window.matchMedia('(max-width:680px)');
function placeControls() {
  if (mq.matches) { canvas.after($('nav')); $('nav').after($('meta')); }
  else { $('controls').prepend($('meta')); $('controls').prepend($('nav')); }
}
placeControls();
mq.addEventListener ? mq.addEventListener('change', placeControls) : mq.addListener(placeControls);
function setList(key, cardId) {
  let l = listFor(key);
  if (!l.length) {
    status(key === 'fav' ? '還沒有收藏的卡片，看到喜歡的卡片按「♡ 收藏」就會出現在這裡。' : '還沒有使用紀錄，分享、儲存或複製過的卡片會出現在這裡。');
    key = 'all'; l = listFor('all');
  }
  listKey = key; list = l; $('theme').value = key;
  let i = cardId ? l.findIndex(c => c.id === cardId) : 0;
  show(i < 0 ? 0 : i);
}
function restore(saved) { setList(saved.listKey || 'all', saved.cardId); }
function show(i) {
  if (!list.length) return;
  pos = (i + list.length) % list.length;
  current = list[pos];
  store.set(LS.state, { listKey, cardId: current.id });
  const label = listKey === 'all' ? '全部' : listKey === 'fav' ? '收藏' : listKey === 'recent' ? '最近使用' : listKey;
  $('position').textContent = `${label}・第 ${pos + 1} / ${list.length} 張`;
  const isFav = fav.has(current.id);
  $('fav').setAttribute('aria-pressed', isFav);
  $('fav').textContent = isFav ? '♥ 已收藏' : '♡ 收藏';
  draw();
}
// 同一輪不重複：每個範圍各自有一副洗好的牌，抽完才重新洗牌
function drawRandom() {
  if (list.length < 2) { status('這個範圍只有一張卡片。'); return; }
  const decks = store.get(LS.deck, {});
  const ids = new Set(list.map(c => c.id));
  const dk = (aud || '*') + '/' + listKey;   // 每個「對象 × 範圍」各一副牌
  const hadDeck = Array.isArray(decks[dk]);
  let deck = (decks[dk] || []).filter(id => ids.has(id) && id !== current.id);
  let reshuffled = false;
  if (!deck.length) {
    deck = list.map(c => c.id).filter(id => id !== current.id);
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    reshuffled = true;
  }
  const id = deck.pop();
  decks[dk] = deck; store.set(LS.deck, decks);
  show(list.findIndex(c => c.id === id));
  status(reshuffled && hadDeck ? '這一輪的卡片都抽過了，已重新洗牌。' : '');
}

/* ---------- 卡面繪製（與 V2.0 相同的版型） ---------- */
// 中文換行：每一行（文案中的手動分行）若放不下，就切成寬度相近的幾段；
// 不讓「，。、！？」等標點出現在行首，也不讓最後一段只剩 1–2 個字。
const NO_START = '，。、！？；：,.!?;:」』）》〉…—～';
const PUNCT_BREAK = '，、。！？；：';
function wrap(str, max, font) {
  ctx.font = font;
  const W = s => ctx.measureText(s).width;
  const out = [];
  for (const part of str.split('\n')) {
    const ch = Array.from(part);
    if (W(part) <= max) { out.push(part); continue; }
    for (let n = Math.ceil(W(part) / max); n <= ch.length; n++) {
      const segs = []; let start = 0, ok = true;
      for (let k = 1; k < n && ok; k++) {
        const ideal = start + (ch.length - start) / (n - k + 1);
        let best = -1, bestScore = Infinity;
        for (let b = start + 2; b <= ch.length - 2; b++) {
          if (W(ch.slice(start, b).join('')) > max) break;
          if (NO_START.includes(ch[b])) continue;
          const score = Math.abs(b - ideal) - (PUNCT_BREAK.includes(ch[b - 1]) ? 1.5 : 0);
          if (score < bestScore) { bestScore = score; best = b; }
        }
        if (best < 0) ok = false; else { segs.push(ch.slice(start, best).join('')); start = best; }
      }
      const rest = ch.slice(start).join('');
      if (ok && W(rest) <= max && Array.from(rest.replace(/[，。、！？；：]/g, '')).length >= 3) { out.push(...segs, rest); break; }
      if (n === ch.length) { let line = ''; for (const c of ch) { if (line && W(line + c) > max) { out.push(line); line = c; } else line += c; } out.push(line); } // 保底：逐字換行
    }
  }
  return out;
}
const serif = '"Noto Serif TC","Songti TC","PMingLiU",serif', sans = '"PingFang TC","Microsoft JhengHei",sans-serif';
function text(t, x, y, font, color) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); }
function rr(x, y, w, h, r, color) { ctx.fillStyle = color; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); } ctx.fill(); }
// 對象標籤：淺色圓角膠囊，位於卡片標題上方；顏色取自該卡分類的外框色（不另設色系）
// 有標籤時：英文小標 y 175→122（移到上方留白），標籤置於 y 182，緊接標題（y 258）之上；其餘元素位置不變
const TAG_Y = 182, TAG_H = 50, TAG_FONT = '500 30px "PingFang TC","Microsoft JhengHei",sans-serif';
function drawTag(t, border, ink) {
  ctx.font = TAG_FONT;
  const w = ctx.measureText(t).width + 52, x = 540 - w / 2, y = TAG_Y - TAG_H / 2;
  ctx.save(); ctx.globalAlpha = .24; rr(x, y, w, TAG_H, TAG_H / 2, border); ctx.restore();
  text(t, 540, TAG_Y + 1, TAG_FONT, ink);
}
function draw() {
  if (!current) return;
  const rev = ++revision; file = null;
  const [border, paper] = PALETTE[current.category];
  ctx.fillStyle = border; ctx.fillRect(0, 0, 1080, 1440); rr(54, 54, 972, 1332, 30, paper);
  ctx.strokeStyle = border; ctx.lineWidth = 2; ctx.strokeRect(85, 85, 910, 1270); ctx.globalAlpha = .45; ctx.strokeRect(94, 94, 892, 1252); ctx.globalAlpha = 1;
  const ink = '#35473F';
  text('S O M E T H I N G   T O   T H A N K   Y O U   F O R', 540, 175, '20px ' + sans, ink);
  const h = current.title; let hs = 58; while (hs > 27 && (ctx.font = `600 ${hs}px ${serif}`, ctx.measureText(h).width > 780)) hs--;
  text(h, 540, 258, `600 ${hs}px ${serif}`, ink);
  ctx.strokeStyle = border; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(425, 321); ctx.lineTo(655, 321); ctx.stroke();
  ctx.save(); ctx.translate(540, 422); ctx.strokeStyle = border; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath();
  ctx.moveTo(-85, 22); ctx.quadraticCurveTo(0, 38, 86, -43); ctx.moveTo(-40, 22); ctx.quadraticCurveTo(-80, -42, -32, -31); ctx.quadraticCurveTo(-5, -8, -40, 22);
  ctx.moveTo(13, 8); ctx.quadraticCurveTo(-8, -60, 46, -47); ctx.quadraticCurveTo(68, -17, 13, 8); ctx.moveTo(18, 7); ctx.quadraticCurveTo(84, 34, 96, -10); ctx.quadraticCurveTo(66, -24, 18, 7);
  ctx.stroke(); ctx.restore();
  // 「想送給誰」只用來篩選卡片，不印在卡面上（使用者 2026-12-04 決定）；drawTag 保留備用
  // 收件人（選填，自行填寫）：沿用 V2.0 位置與字級（34px、y=520，內文區上緣改為 585）
  const who = $('who').value.trim(), msg = current.text, sender = $('sender').value.trim();
  if (who) { let z = 34; while (z > 20 && (ctx.font = `${z}px ${sans}`, ctx.measureText(who).width > 780)) z--; text(who, 540, 520, `${z}px ${sans}`, ink); }
  let fs = 54, lines = [], lh = 0; const top = who ? 585 : 535, bottom = 1110;
  // 字級沿用 V2.0（54px 起、放不下才縮）。V3 只改「換行方式」：
  // 1) 稍長的句子先微縮保持原本分行（每行 ≤14 字 54px、≤16 字 ≥49px、17–18 字約 43–46px），不把詞語切斷；
  // 2) 更長的句子才均衡斷行，不讓標點或最後一兩個字單獨成行。
  for (let f = 54; f >= 43; f--) { const l = wrap(msg, 790, `${f}px ${serif}`); if (l.length === msg.split('\n').length && l.length * f * 1.53 <= bottom - top) { fs = f; break; } }
  do { const font = `${fs}px ${serif}`; lines = wrap(msg, 790, font); lh = fs * 1.53; if (lines.length * lh <= bottom - top || fs <= 20) break; fs--; } while (true);
  let y = (top + bottom - (lines.length - 1) * lh) / 2; lines.forEach(l => { text(l, 540, y, `${fs}px ${serif}`, ink); y += lh; });
  if (sender) { let z = 32; while (z > 20 && (ctx.font = `${z}px ${sans}`, ctx.measureText(sender).width > 780)) z--; text(sender, 540, 1190, `${z}px ${sans}`, ink); }
  text('W I T H   L O V E   &   G R A T I T U D E', 540, 1285, '21px ' + sans, ink);
  // 預先產生 PNG，讓 iPhone 在點「分享」的當下就能直接分享（避免使用者手勢逾時）
  canvas.toBlob(b => { if (b && rev === revision) file = new File([b], `thank-you-${current.id}.png`, { type: 'image/png' }); }, 'image/png');
}

/* ---------- 收藏 / 最近使用 ---------- */
function toggleFav() {
  if (!current) return;
  if (fav.has(current.id)) { fav.delete(current.id); status('已取消收藏。'); }
  else { fav.add(current.id); status('已加入收藏，可在「感謝主題 → ♥ 我的收藏」找到。'); }
  store.set(LS.fav, [...fav]);
  refreshOptionCounts();
  if (listKey === 'fav') { const id = current.id; list = listFor('fav'); if (!list.length) setList('all', id); else show(Math.min(pos, list.length - 1)); }
  else show(pos);
}
function markUsed() {
  if (!current) return;
  recent = [current.id, ...recent.filter(id => id !== current.id)].slice(0, RECENT_MAX);
  store.set(LS.recent, recent);
  if (listKey !== 'recent') refreshOptionCounts();
}

/* ---------- 分享 / 儲存 / 複製 ---------- */
function status(s) { $('status').textContent = s; }
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isMobile = isIOS || /Android/i.test(navigator.userAgent);
function filename() { return `thank-you-${current.id}.png`; }
function openSheet() {
  const url = canvas.toDataURL('image/png');
  $('sheet-img').src = url; $('sheet-dl').href = url; $('sheet-dl').download = filename();
  $('sheet').hidden = false;
}
function download() {
  const a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = filename();
  document.body.append(a); a.click(); a.remove();
}
async function save() {
  if (NATIVE) {
    try { await NATIVE.saveToPhotos(canvas.toDataURL('image/png')); markUsed(); status('已存到「照片」。'); }
    catch (e) { console.warn(e); status('無法存到照片。請到「設定 → 謝謝你真好 → 照片」選擇「僅加入照片」後再試一次。'); }
    return;
  }
  markUsed();
  // 手機上直接下載會存進「檔案」而不是相簿，因此改顯示圖片讓使用者長按存到相簿
  if (isMobile) { openSheet(); status(''); }
  else { download(); status('已下載圖片，可在 LINE 或 Email 中附加。'); }
}
async function share() {
  if (!current) return;
  if (NATIVE) {
    try { if (await NATIVE.shareImage(canvas.toDataURL('image/png'), filename())) { markUsed(); status('分享完成。'); } }
    catch (e) { console.warn(e); status('無法分享，請改用「儲存 PNG」存到照片。'); }
    return;
  }
  if (!file) await new Promise(r => canvas.toBlob(b => { file = new File([b], filename(), { type: 'image/png' }); r(); }, 'image/png'));
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
      markUsed(); status('分享完成。');
    } else {
      save(); status('這個瀏覽器不支援直接分享圖片，請先儲存圖片，再到 LINE 或 Email 附加。');
    }
  } catch (e) {
    if (e.name !== 'AbortError') { save(); status('無法直接分享，請改用儲存圖片。'); }
  }
}
async function copyText(s) {
  if (navigator.clipboard && window.isSecureContext) { try { await navigator.clipboard.writeText(s); return true; } catch (e) {} }
  const a = document.createElement('textarea'); a.value = s; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); return ok;
}

/* ---------- 維護用檢查頁（網址加 ?check） ---------- */
function showCheck() {
  const el = $('check'); el.hidden = false;
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const counts = CATEGORIES.map(c => `${c}：${cards.filter(x => x.category === c).length}`).join('　') + '<br>適用對象　' +
    AUDIENCES.map(a => `${a}：${cards.filter(x => x.audiences.includes(a)).length}`).join('　');
  el.innerHTML = `<h3>卡片資料檢查</h3>
  <p>資料來源：${esc(report.source)}（${esc(report.updated || '')}）${report.sheetError ? `<br><span class="err">試算表讀取失敗：${esc(report.sheetError)}</span>` : ''}<br>
  資料筆數 ${report.total}，啟用 ${cards.length}，停用 ${report.disabled}<br>${counts}<br>
  試算表設定：${CFG.sheetCsvUrl ? '已設定' : '未設定（使用內建 cards.json）'}・網站版本 V${esc(VERSION)}</p>
  <p class="err">${report.errors.length ? report.errors.map(esc).join('<br>') : '✓ 沒有錯誤'}</p>
  <p class="warn">${report.warnings.length ? report.warnings.map(esc).join('<br>') : '✓ 沒有警告'}</p>
  <table><tr><th>編號</th><th>分類</th><th>標題</th><th>文案</th><th>適用對象</th></tr>${cards.map(c => `<tr><td>${esc(c.id)}</td><td>${esc(c.category)}</td><td>${esc(c.title)}</td><td>${esc(c.text).replace(/\n/g, '<br>')}</td><td>${esc(c.audiences.join('｜'))}</td></tr>`).join('')}</table>`;
}

/* ---------- 事件 ---------- */
$('theme').onchange = () => setList($('theme').value);
$('prev').onclick = () => { show(pos - 1); status(''); };
$('next').onclick = () => { show(pos + 1); status(''); };
$('random').onclick = drawRandom;
$('fav').onclick = toggleFav;
$('save').onclick = save;
$('share').onclick = share;
$('copy').onclick = async () => {
  if (!current) return;
  const s = [$('who').value, current.title, current.text, $('sender').value].filter(Boolean).join('\n\n');
  if (await copyText(s)) { markUsed(); status('已複製卡片文字。'); } else status('目前瀏覽器無法複製文字，請使用圖片分享或儲存。');
};
['who', 'sender'].forEach(k => $(k).addEventListener('input', draw));
$('audience').onchange = () => {
  aud = $('audience').value;
  const id = current && current.id, who = aud ? `「${aud}」` : '';
  let key = listKey, msg = '';
  if (key !== 'fav' && key !== 'recent' && !listFor(key).length) {
    msg = `「${key}」沒有適合${who}的卡片，已切換到全部卡片。`; key = 'all';
  }
  setupThemeOptions(key);
  setList(key, id);   // 目前這張若仍符合就留著，否則顯示第一張
  status(msg || (aud ? `共有 ${listFor('all').length} 張適合${who}的卡片。` : `顯示全部 ${listFor('all').length} 張卡片。`));
};
$('sheet-close').onclick = () => { $('sheet').hidden = true; };
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').hidden = true; });
document.addEventListener('keydown', e => {
  if (e.target.matches('input,select,textarea')) return;
  if (e.key === 'ArrowLeft') show(pos - 1); else if (e.key === 'ArrowRight') show(pos + 1); else if (e.key === 'Escape') $('sheet').hidden = true;
});
// 卡片左右滑動切換
let sx = null, sy = null;
canvas.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
canvas.addEventListener('touchend', e => {
  if (sx === null) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { show(pos + (dx < 0 ? 1 : -1)); status(''); }
}, { passive: true });
if (document.fonts) document.fonts.ready.then(draw);

/* ---------- PWA：離線快取與版本更新提示 ---------- */
function toast(msg, btn, onClick) {
  $('toast-text').textContent = msg; $('toast').hidden = false;
  const b = $('toast-btn'); b.hidden = !btn; if (btn) { b.textContent = btn; b.onclick = onClick; }
}
if (!NATIVE && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  let reloading = false;
  const hadController = !!navigator.serviceWorker.controller; // 第一次安裝時不重新整理，只有「按更新」才重新整理
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloading) { reloading = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const prompt = w => toast('有新版本可以使用', '更新', () => w.postMessage('SKIP_WAITING'));
    if (reg.waiting && navigator.serviceWorker.controller) prompt(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) prompt(w); });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(e => console.warn('Service worker 註冊失敗', e));
}

init();
})();
