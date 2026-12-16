/* 謝謝你，真好。／Glad You're Here — 主程式（V3.5 多語言）
 * 卡片資料來源（依序）：Google 試算表（config.js 設定）→ 最近一次成功同步（本機）→ 內建 cards.json
 * 語言：介面語言（ui）與卡片語言（card）分開設定，存在 localStorage「ty.lang.v1」；語言與字串見 i18n.js。
 * 收藏、最近使用、抽卡進度只存在使用者自己的裝置（localStorage），不上傳。
 */
(() => {
'use strict';
const CFG = window.TY_CONFIG || {};
const I18N = window.TY_I18N;
const VERSION = CFG.version || '3';
// 固定五大主題：程式內部用代碼，資料沿用中文名稱（試算表相容）；配色沿用 V2.0 色碼，不開放手動選色
const THEME_CODES = Object.keys(I18N.THEMES);                       // presence, thoughtfulness, …
const THEME_BY_ZH = Object.fromEntries(Object.entries(I18N.THEMES).map(([k, v]) => [v, k]));
const PALETTE = {
  presence: ['#82ABA3', '#F4F2E9'],       // 陪伴 鼠尾草綠
  thoughtfulness: ['#D6A1A7', '#FFF2EE'], // 體貼 玫瑰粉
  encouragement: ['#96B3C9', '#F0F6F8'],  // 鼓勵 霧藍
  appreciation: ['#D5BA81', '#FFFAEC'],   // 欣賞 暖杏
  teamwork: ['#B6A3C1', '#F7F0F7']        // 合作 淡紫
};
// 感謝對象：固定 8 個代碼；資料可用中文完整標籤或代碼，以半形「|」分隔，完整比對、不做模糊比對
const AUD_CODES = Object.keys(I18N.AUDIENCES);
const AUD_BY_ZH = Object.fromEntries(Object.entries(I18N.AUDIENCES).map(([k, v]) => [v, k]));
const toAud = t => AUD_BY_ZH[t] || (AUD_CODES.includes(t) ? t : null);
const toTheme = t => THEME_BY_ZH[t] || (THEME_CODES.includes(t) ? t : null);
const splitTags = v => String(v ?? '').split('|').map(s => s.trim()).filter(Boolean);
const BASE_LANG = 'zh-Hant';                                        // 原始文案語言（試算表「標題」「文案」欄）
const OTHER_LANGS = I18N.LANGS.map(l => l.code).filter(c => c !== BASE_LANG);
const LS = { cache: 'ty.cards.cache.v1', fav: 'ty.fav.v1', recent: 'ty.recent.v1', deck: 'ty.deck.v1', state: 'ty.state.v1' };
const RECENT_MAX = 30;

// App（iOS）版才有的原生功能轉接（app/src/native.js）；網站上為 null，行為不變
const NATIVE = window.TY_NATIVE || null;
const $ = s => document.getElementById(s);
const canvas = $('card'), mainCtx = canvas.getContext('2d');
let ctx = mainCtx;          // 繪圖目標：平常是卡片 canvas；畫風格預覽時暫時換成預覽用 canvas
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} if (NATIVE) NATIVE.persist(k, v); }
};

let lang = I18N.load() || { ui: I18N.suggest(), card: I18N.suggest() };
let S = I18N.STR[lang.ui];                // 目前介面字串
let cards = [];            // 啟用中的卡片：{ id, theme, category, audiences[], t: { lang: {title,text} }, aud: { lang: [] } }
let byId = new Map();
let report = { source: '', errors: [], warnings: [], total: 0, disabled: 0, updated: '' };
let aud = '';              // 想送給誰（代碼）：'' = 不限對象
let builtin = null;        // 內建 cards.json（試算表缺少某些欄位時的備援）
let listKey = 'all';       // all | 主題代碼 | fav | recent
let list = [];
let pos = 0;
let current = null;
let file = null, revision = 0;
let fav = new Set(store.get(LS.fav, []));
let recent = store.get(LS.recent, []);
// 卡片風格（simple 簡約＝原有設計、classic 經典）：沒有設定時一律簡約，既有使用者外觀不變
const STY = window.TY_STYLES;
const LAY = window.TY_LAYOUT;
// 卡面字級（標題 44–84、內文 36–68，每次 2px）：簡約、經典分開儲存；null＝該風格的推薦字級
const SIZE_KEY = 'ty.textSize.v2';
const PARTS = ['title', 'body', 'who', 'sender'];      // 標題、內文、收件人、署名
const readSizes = () => {
  const v = store.get(SIZE_KEY, null) || {};
  const one = x => Object.fromEntries(PARTS.map(p => [p, x && x[p] ? LAY.clampSize(p, x[p]) : null]));
  return { simple: one(v.simple), classic: one(v.classic) };
};
let sizes = readSizes();
let lastLayout = null;                 // 目前卡面的實際字級（放不下而縮小時用來提示）
const readStyle = () => { const v = store.get(STY.STYLE_KEY, null); return STY.supported(v) ? v : 'simple'; };
let style = readStyle();
let drawn = Promise.resolve();   // 目前卡面繪製完成（經典風格需先載入背景）；分享、儲存前會等它

/* ---------- 介面語言 ---------- */
function applyUI() {
  S = I18N.STR[lang.ui];
  document.documentElement.lang = S.htmlLang;
  document.title = S.docTitle;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = S[el.dataset.i18n]; });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = S[el.dataset.i18nPh]; });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', S[el.dataset.i18nAria]); });
  document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = S[el.dataset.i18nTitle]; });
  $('lang-btn').setAttribute('aria-label', S.langButton); $('lang-btn').title = S.langButton;
  const a = $('audience'), prev = a.value || aud;
  a.innerHTML = ''; a.add(new Option(S.anyone, ''));
  for (const c of AUD_CODES) a.add(new Option(S.aud[c], c));
  a.value = prev;
  updateStyleButton();
}
const tx = (c, l = lang.card) => c.t[l];                 // 卡片在某語言的文案（沒有則 undefined）
const audOf = (c, l = lang.card) => (c.aud[l] && c.aud[l].length ? c.aud[l] : c.audiences);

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
// 欄位名稱：繁中原文沿用中文欄名；其他語言為 title_<代碼>、text_<代碼>、status_<代碼>、audiences_<代碼>
const HEADERS = {
  id: ['卡片編號', '編號', 'id'],
  category: ['分類', '主題', 'category', 'theme'],
  title: ['標題', '中文標題', 'title'],
  text: ['文案', '中文文案', 'text'],
  enabled: ['啟用', '啟用狀態', 'enabled'],
  created: ['建立日期', 'created'],
  note: ['備註', 'note'],
  audiences: ['適用對象', '對象', 'audiences']
};
for (const l of OTHER_LANGS) {
  HEADERS['title_' + l] = ['title_' + l]; HEADERS['text_' + l] = ['text_' + l];
  HEADERS['status_' + l] = ['status_' + l]; HEADERS['audiences_' + l] = ['audiences_' + l];
}
HEADERS.title_en.push('英文標題'); HEADERS.text_en.push('英文文案');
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
const cleanText = v => String(v ?? '').replace(/\r/g, '').replace(/\\n|｜/g, '\n').split('\n').map(s => s.trim()).filter(Boolean).join('\n');
const norm = s => String(s).replace(/[\s，。、！？,.!?「」『』：；]/g, '').toLowerCase();
function parseAudList(v, id, warnings, label) {
  const tags = splitTags(v), codes = [], bad = [];
  for (const t of tags) { const c = toAud(t); if (c) { if (!codes.includes(c)) codes.push(c); } else bad.push(t); }
  if (bad.length) warnings.push(`${id}：${label}「${bad.join('、')}」不是固定標籤，已忽略`);
  return codes;
}
function validate(raw) {
  const errors = [], warnings = [], ids = new Set(), texts = new Map(), ok = [];
  let disabled = 0;
  for (const r of raw) {
    const where = r._row ? `第 ${r._row} 列` : (r.id || '?');
    const id = String(r.id ?? '').trim();
    const category = String(r.category ?? '').trim();
    const title = String(r.title ?? '').trim();
    const text = cleanText(r.text);
    if (!id && !title && !text) continue;
    if (!id) { errors.push(`${where}：卡片編號空白，已略過`); continue; }
    if (ids.has(id)) { errors.push(`${where}：卡片編號 ${id} 重複，已略過`); continue; }
    ids.add(id);
    const theme = toTheme(category);
    if (!theme) { errors.push(`${where}（${id}）：分類「${category}」不是五大分類之一，已略過`); continue; }
    if (!title) { errors.push(`${where}（${id}）：標題空白，已略過`); continue; }
    if (!text) { errors.push(`${where}（${id}）：文案空白，已略過`); continue; }
    let en = parseEnabled(r.enabled);
    if (en === null) { warnings.push(`${where}（${id}）：啟用欄位「${r.enabled}」無法判讀，視為啟用`); en = true; }
    if (!en) { disabled++; continue; }
    if ([...title].length > 10) warnings.push(`${id}：標題超過 10 字，卡面字級會自動縮小`);
    const lines = text.split('\n');
    if (lines.length > 4 || lines.some(l => [...l].length > 16)) warnings.push(`${id}：文案超過建議長度（每行 ≤16 字、最多 4 行），卡面字級會自動縮小`);
    const key = norm(text);
    if (texts.has(key)) warnings.push(`${id}：文案與 ${texts.get(key)} 重複`); else texts.set(key, id);
    const card = { id, theme, category: I18N.THEMES[theme], audiences: null, t: { [BASE_LANG]: { title, text } }, aud: {}, created: String(r.created ?? '').trim() };
    if (r.audiences !== undefined) {
      card.audiences = parseAudList(r.audiences, id, warnings, '適用對象');
      if (!card.audiences.length) warnings.push(`${id}：未設定適用對象，只會在「不限對象」時出現`);
    }
    for (const l of OTHER_LANGS) {
      const tt = r['title_' + l], tv = r['text_' + l];
      if (tt === undefined && tv === undefined) { card.t[l] = null; continue; }     // null = 資料來源沒有這個語言的欄位
      const lt = String(tt ?? '').trim(), lx = cleanText(tv);
      if (lt && lx) {
        card.t[l] = { title: lt, text: lx };
        if (l === 'en' && (lt.length > 28 || lx.length > 150)) warnings.push(`${id}：英文文案超過建議長度（標題 ≤28 字元、文案 ≤150 字元），卡面字級會縮小`);
      } else if (lt || lx) warnings.push(`${id}：${l} 版標題或文案只填了一個，此語言暫不顯示這張卡`);
      if (r['audiences_' + l]) card.aud[l] = parseAudList(r['audiences_' + l], id, warnings, `${l} 版適用對象`);
    }
    ok.push(card);
  }
  // 依固定主題順序排列，主題內維持資料順序
  ok.sort((a, b) => THEME_CODES.indexOf(a.theme) - THEME_CODES.indexOf(b.theme));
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
  return { raw: j.cards, updated: j.updated || '', parsed: validate(j.cards) };
}
/* WEB-ONLY */
async function loadSheet() {
  const url = CFG.sheetCsvUrl + (CFG.sheetCsvUrl.includes('?') ? '&' : '?') + 't=' + Date.now();
  const res = await fetchWithTimeout(url, (CFG.sheetTimeoutSec || 8) * 1000, { cache: 'no-store' });
  if (!res.ok) throw new Error('試算表回應 ' + res.status);
  const text = await res.text();
  if (/^\s*</.test(text)) throw new Error('試算表回傳的不是 CSV（請確認已「發佈到網路」並選擇 CSV）');
  return rowsToObjects(parseCSV(text));
}
/* /WEB-ONLY */
// 試算表尚未加上「適用對象」或某語言欄位時，暫用內建 cards.json 的資料（同一張卡以編號對應）
function fillFromBuiltin(result) {
  if (!builtin) return;
  const b = new Map(builtin.parsed.cards.map(c => [c.id, c]));
  if (result.cards.some(c => c.audiences === null)) {
    for (const c of result.cards) if (c.audiences === null) c.audiences = (b.get(c.id) || {}).audiences || [];
    result.warnings.unshift('資料來源沒有「適用對象」欄，暫時使用網站內建的對象分類（請在試算表加上 H 欄「適用對象」）');
  }
  for (const l of OTHER_LANGS) {
    if (!result.cards.some(c => c.t[l] === null)) continue;
    for (const c of result.cards) if (c.t[l] === null) { const bc = b.get(c.id); c.t[l] = bc && bc.t[l] ? bc.t[l] : undefined; if (bc && bc.aud[l] && !c.aud[l]) c.aud[l] = bc.aud[l]; }
    result.warnings.unshift(`資料來源沒有 ${l} 版欄位（title_${l}、text_${l}），暫時使用網站內建的 ${l} 文案`);
  }
}
function apply(result, source, updated) {
  fillFromBuiltin(result);
  for (const c of result.cards) if (c.audiences === null) c.audiences = [];
  for (const l of OTHER_LANGS) { const miss = result.cards.filter(c => !c.t[l]).map(c => c.id); if (miss.length) result.warnings.push(`${miss.length} 張卡片沒有 ${l} 版文案，卡片語言為 ${l} 時不會出現：${miss.slice(0, 20).join('、')}${miss.length > 20 ? '…' : ''}`); }
  cards = result.cards;
  byId = new Map(cards.map(c => [c.id, c]));
  report = { source, updated, errors: result.errors, warnings: result.warnings, total: result.total, disabled: result.disabled };
  if (result.errors.length || result.warnings.length) console.warn('[卡片檢查]', source, result.errors, result.warnings);
}

async function init() {
  $('ver').textContent = 'V' + VERSION;
  if (NATIVE) {
    await NATIVE.ready; fav = new Set(store.get(LS.fav, [])); recent = store.get(LS.recent, []); lang = I18N.load() || lang; style = readStyle(); sizes = readSizes();
    if (I18N.load()) document.documentElement.classList.remove('first-run');   // 語言設定由原生端還原後才讀到
  }
  applyUI();
  const saved = store.get(LS.state, {});
  aud = AUD_CODES.includes(saved.aud) ? saved.aud : ''; $('audience').value = aud;
  // 1) 先用最近一次成功同步的試算表資料（若有），否則用內建 cards.json，讓畫面立刻可用
  //    iOS App 只用內建 cards.json（App 打包時會移除 WEB-ONLY 區塊；卡片隨 App 版本更新）
  let usedCache = false;
  try { builtin = await loadBuiltin(); } catch (e) { console.warn('內建 cards.json 讀取失敗', e); }
  /* WEB-ONLY */
  const cache = CFG.sheetCsvUrl ? store.get(LS.cache, null) : null;
  if (cache && cache.url === CFG.sheetCsvUrl && Array.isArray(cache.raw)) {
    const v = validate(cache.raw);
    if (v.cards.length) { apply(v, '最近同步', cache.time); usedCache = true; }
  }
  /* /WEB-ONLY */
  if (!usedCache) {
    if (builtin) apply(validate(builtin.raw), '內建', builtin.updated);
    else { status(S.loadFail); return; }
  }
  setupThemeOptions(toTheme(saved.listKey) || saved.listKey);
  restore({ listKey: toTheme(saved.listKey) || saved.listKey, cardId: saved.cardId });
  /* WEB-ONLY */
  // 2) 背景讀取 Google 試算表，成功就更新並存到本機（只有網站版）
  if (CFG.sheetCsvUrl) {
    try {
      const raw = await loadSheet();
      const v = validate(raw);
      if (!v.cards.length) throw new Error('試算表中沒有可用的卡片');
      const sig = () => cards.map(c => c.id + JSON.stringify(c.t) + c.audiences.join('|') + JSON.stringify(c.aud)).join('/');
      const before = sig();
      apply(v, 'Google 試算表', new Date().toLocaleString('zh-TW'));
      store.set(LS.cache, { url: CFG.sheetCsvUrl, time: report.updated, raw: raw.map(({ _row, ...o }) => o) });
      if (before !== sig()) {
        const id = current && current.id;
        setupThemeOptions(listKey);
        restore({ listKey, cardId: id });
        if (usedCache) status(S.cardsUpdated(listFor('all').length));
      }
    } catch (e) {
      console.warn('試算表讀取失敗，改用' + report.source + '卡片：', e);
      report.sheetError = String(e.message || e);
    }
  }
  if (new URLSearchParams(location.search).has('check')) showCheck();
  /* /WEB-ONLY */
}

/* ---------- 範圍與導覽 ---------- */
// 第零層：卡片語言要有文案；第一層：感謝對象（完整代碼比對）；第二層：感謝主題／收藏／最近使用
const fits = c => !!tx(c) && (!aud || audOf(c).includes(aud));
function listFor(key) {
  const base = cards.filter(fits);
  if (key === 'all') return base;
  if (key === 'fav') return base.filter(c => fav.has(c.id));
  if (key === 'recent') return recent.map(id => byId.get(id)).filter(c => c && fits(c));
  return base.filter(c => c.theme === key);
}
function setupThemeOptions(selected) {
  const sel = $('theme');
  const prev = selected || sel.value || 'all';
  sel.innerHTML = '';
  sel.add(new Option(S.all + S.count(listFor('all').length), 'all'));
  for (const c of THEME_CODES) { const n = listFor(c).length, o = new Option(S.themes[c] + S.count(n), c); o.disabled = n === 0; sel.add(o); }
  sel.add(new Option(S.favs + S.count(listFor('fav').length), 'fav'));
  sel.add(new Option(S.recent + S.count(listFor('recent').length), 'recent'));
  sel.value = [...sel.options].some(o => o.value === prev && !o.disabled) ? prev : 'all';
}
function refreshOptionCounts() { setupThemeOptions($('theme').value); }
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
    if (key === 'fav') status(S.noFav); else if (key === 'recent') status(S.noRecent);
    key = 'all'; l = listFor('all');
  }
  listKey = key; list = l; $('theme').value = key;
  let i = cardId ? l.findIndex(c => c.id === cardId) : 0;
  show(i < 0 ? 0 : i);
}
function restore(saved) { setList(saved.listKey || 'all', saved.cardId); }
function show(i) {
  if (!list.length) { current = null; $('position').textContent = ''; return; }
  pos = (i + list.length) % list.length;
  current = list[pos];
  store.set(LS.state, { listKey, cardId: current.id, aud });
  const label = listKey === 'all' ? S.posAll : listKey === 'fav' ? S.posFav : listKey === 'recent' ? S.posRecent : S.themes[listKey];
  $('position').textContent = S.pos(label, pos + 1, list.length);
  const isFav = fav.has(current.id);
  $('fav').setAttribute('aria-pressed', isFav);
  $('fav').textContent = isFav ? S.faved : S.fav;
  draw();
}
// 同一輪不重複：每個「卡片語言 × 對象 × 範圍」各自有一副洗好的牌，抽完才重新洗牌
function drawRandom() {
  if (list.length < 2) { status(S.oneCard); return; }
  const decks = store.get(LS.deck, {});
  const ids = new Set(list.map(c => c.id));
  const dk = (lang.card === BASE_LANG ? '' : lang.card + ':') + (aud || '*') + '/' + listKey;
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
  status(reshuffled && hadDeck ? S.reshuffled : '');
}

/* ---------- 卡面繪製 ---------- */
// 換行與字級計算在 card-layout.js（簡約、經典共用；依實際字寬與語意斷句，見該檔說明）
const wrapZh = (str, max, font) => LAY.wrapZh(ctx, str, max, font);
const wrapEn = (str, max, font) => LAY.wrapEn(ctx, str, max, font);
const sans = '"PingFang TC","Microsoft JhengHei",sans-serif';
// 各語言卡面排版規則（卡片尺寸、色彩、元素位置共用；只有字體、字級範圍、行高、換行方式不同）
const TYPE = {
  'zh-Hant': { serif: '"Noto Serif TC","Songti TC","PMingLiU",serif', titleWeight: 600, title: 58, titleMin: 27,
               body: 54, who: 34, sender: 32, lh: 1.53, titleLh: 1.25, wrap: wrapZh },
  en: { serif: 'Georgia,"Times New Roman","Noto Serif",serif', titleWeight: 400, title: 60, titleMin: 34,
        body: 50, who: 34, sender: 32, lh: 1.42, titleLh: 1.2, wrap: wrapEn }
};
const typeFor = l => TYPE[l] || TYPE.en;
function text(t, x, y, font, color) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); }
function rr(x, y, w, h, r, color) { ctx.fillStyle = color; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); } ctx.fill(); }
// 推薦字級（恢復預設用）與目前使用的字級
const recommended = (st, L) => st === 'classic' ? (STY.CLASSIC.type[L] || STY.CLASSIC.type.en) : typeFor(L);
const sizeOf = (st, part, L = lang.card) => sizes[st][part] || recommended(st, L)[part];
function draw() {
  if (!current) return;
  const rev = ++revision; file = null;
  const who = $('who').value.trim(), sender = $('sender').value.trim();
  updateStyleButton();
  if (style === 'classic') {
    drawn = STY.ready('classic', current.theme)
      .then(([bg]) => { if (rev === revision) { paintClassic(current, lang.card, who, sender, bg); finish(rev); } })
      .catch(e => { console.warn(e); if (rev === revision) { paintSimple(current, lang.card, who, sender); finish(rev); status(S.classicFail); } });
    return;
  }
  paintSimple(current, lang.card, who, sender); finish(rev); drawn = Promise.resolve();
}
function finish(rev) {
  $('size-note').textContent = lastLayout && lastLayout.reduced ? S.sizeReduced(lastLayout.ts, lastLayout.fs) : '';
  // 預先產生 PNG，讓 iPhone 在點「分享」的當下就能直接分享（避免使用者手勢逾時）
  canvas.toBlob(b => { if (b && rev === revision) file = new File([b], filename(), { type: 'image/png' }); }, 'image/png');
}
function paintClassic(card, L, who, sender, bg) {
  const c = tx(card, L);
  const r = STY.drawClassic(ctx, { theme: card.theme, lang: L, title: c.title, text: c.text, who, sender,
    titleSize: sizeOf('classic', 'title', L), bodySize: sizeOf('classic', 'body', L), whoSize: sizeOf('classic', 'who', L), senderSize: sizeOf('classic', 'sender', L) }, bg);
  if (ctx === mainCtx) { canvas.dataset.layout = `classic/${r.fs}/${r.lines.length}/${r.ts}`; lastLayout = r; }   // 測試用＋縮小提示
}
// Simple（簡約）：V2.0 版型與配色；V3.7 起文字依實際高度排列
//   標題中心約在卡片高度 18%（y≈262）→ 分隔線 → 植物插畫 → 收件人 → 內文（區塊中心約 55%，y≈795）→ 署名 y=1190
const SIMPLE = { titleCy: 262, titleTop: 205, titleW: 780, bodyW: 790, bodyCy: 795, whoY: 520, senderY: 1190 };
function paintSimple(card, L, who, sender) {
  const T = typeFor(L), c = tx(card, L), SZ = LAY.SIZE, P = SIMPLE;
  const [border, paper] = PALETTE[card.theme];
  ctx.fillStyle = border; ctx.fillRect(0, 0, 1080, 1440); rr(54, 54, 972, 1332, 30, paper);
  ctx.strokeStyle = border; ctx.lineWidth = 2; ctx.strokeRect(85, 85, 910, 1270); ctx.globalAlpha = .45; ctx.strokeRect(94, 94, 892, 1252); ctx.globalAlpha = 1;
  const ink = '#35473F';
  text('S O M E T H I N G   T O   T H A N K   Y O U   F O R', 540, 175, '20px ' + sans, ink);
  // 標題（最多 2 行）
  const tl = LAY.fit(ctx, { text: c.title, lang: L, family: T.serif, weight: T.titleWeight, size: sizeOf('simple', 'title', L),
    min: SZ.title.min, step: SZ.title.step, width: P.titleW, maxH: 260, lh: T.titleLh, maxLines: 2 });
  const tTop = Math.max(P.titleTop, P.titleCy - tl.h / 2), tlh = tl.fs * T.titleLh;
  tl.lines.forEach((l, i) => text(l, 540, tTop + tl.fs / 2 + i * tlh, `${T.titleWeight} ${tl.fs}px ${T.serif}`, ink));
  const ruleY = tTop + tl.h + 30;
  ctx.strokeStyle = border; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(425, ruleY); ctx.lineTo(655, ruleY); ctx.stroke();
  const plantY = ruleY + 101;
  ctx.save(); ctx.translate(540, plantY); ctx.strokeStyle = border; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath();
  ctx.moveTo(-85, 22); ctx.quadraticCurveTo(0, 38, 86, -43); ctx.moveTo(-40, 22); ctx.quadraticCurveTo(-80, -42, -32, -31); ctx.quadraticCurveTo(-5, -8, -40, 22);
  ctx.moveTo(13, 8); ctx.quadraticCurveTo(-8, -60, 46, -47); ctx.quadraticCurveTo(68, -17, 13, 8); ctx.moveTo(18, 7); ctx.quadraticCurveTo(84, 34, 96, -10); ctx.quadraticCurveTo(66, -24, 18, 7);
  ctx.stroke(); ctx.restore();
  const shift = plantY - 422;                    // 標題變高時，下方元素一起往下
  // 「想送給誰」只用來篩選卡片，不印在卡面上（使用者 2026-12-04 決定）
  // 收件人（選填）：34px，預設 y=520
  const whoY = P.whoY + shift;
  // 收件人、署名字級可調（V3.7.2）；名字太長才依寬度縮小（並提示）
  const whoReq = sizeOf('simple', 'who', L), senderReq = sizeOf('simple', 'sender', L);
  let whoZ = whoReq, senderZ = senderReq;
  if (who) { while (whoZ > 20 && (ctx.font = `${whoZ}px ${sans}`, ctx.measureText(who).width > 780)) whoZ--; text(who, 540, whoY, `${whoZ}px ${sans}`, ink); }
  if (sender) { while (senderZ > 20 && (ctx.font = `${senderZ}px ${sans}`, ctx.measureText(sender).width > 780)) senderZ--; }
  const top = (who ? whoY + whoZ / 2 + 48 : whoY + 15), bottom = sender ? P.senderY - senderZ / 2 - 50 : 1200;
  const bd = LAY.fit(ctx, { text: c.text, lang: L, family: T.serif, size: sizeOf('simple', 'body', L),
    min: SZ.body.min, step: SZ.body.step, width: P.bodyW, maxH: bottom - top, lh: T.lh });
  const fs = bd.fs, lines = bd.lines, lh = fs * T.lh;
  let y0 = Math.min(Math.max(P.bodyCy - bd.h / 2, top), bottom - bd.h);
  if (ctx === mainCtx) { canvas.dataset.layout = `${fs}/${lines.length}/${tl.fs}`; lastLayout = { fs, ts: tl.fs, reduced: bd.reduced || tl.reduced || (who && whoZ < whoReq) || (sender && senderZ < senderReq), overflow: bd.overflow || tl.overflow }; }   // 測試用：內文字級／行數／標題字級
  lines.forEach((l, i) => text(l, 540, y0 + fs / 2 + i * lh, `${fs}px ${T.serif}`, ink));
  if (sender) text(sender, 540, P.senderY, `${senderZ}px ${sans}`, ink);
  text('W I T H   L O V E   &   G R A T I T U D E', 540, 1285, '21px ' + sans, ink);
}

/* ---------- 收藏 / 最近使用 ---------- */
function toggleFav() {
  if (!current) return;
  if (fav.has(current.id)) { fav.delete(current.id); status(S.favRemoved); }
  else { fav.add(current.id); status(S.favAdded); }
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
function filename() { return `thank-you-${current.id}${lang.card === BASE_LANG ? '' : '-' + lang.card}.png`; }
/* WEB-ONLY */
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isMobile = isIOS || /Android/i.test(navigator.userAgent);
function openSheet() {
  const url = canvas.toDataURL('image/png');
  $('sheet-img').src = url; $('sheet-dl').href = url; $('sheet-dl').download = filename();
  $('sheet').hidden = false;
}
function download() {
  const a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = filename();
  document.body.append(a); a.click(); a.remove();
}
/* /WEB-ONLY */
async function save() {
  await drawn;
  if (NATIVE) {
    try { await NATIVE.saveToPhotos(canvas.toDataURL('image/png')); markUsed(); status(S.savedPhotos); }
    catch (e) { console.warn(e); status(S.saveFail); }
    return;
  }
  /* WEB-ONLY */
  markUsed();
  // 手機上直接下載會存進「檔案」而不是相簿，因此改顯示圖片讓使用者長按存到相簿
  if (isMobile) { openSheet(); status(''); }
  else { download(); status(S.downloaded); }
  /* /WEB-ONLY */
}
async function share() {
  if (!current) return;
  await drawn;
  if (NATIVE) {
    try { if (await NATIVE.shareImage(canvas.toDataURL('image/png'), filename())) { markUsed(); status(S.shared); } }
    catch (e) { console.warn(e); status(S.shareFailApp); }
    return;
  }
  /* WEB-ONLY */
  if (!file) await new Promise(r => canvas.toBlob(b => { file = new File([b], filename(), { type: 'image/png' }); r(); }, 'image/png'));
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
      markUsed(); status(S.shared);
    } else {
      save(); status(S.noShare);
    }
  } catch (e) {
    if (e.name !== 'AbortError') { save(); status(S.shareFail); }
  }
  /* /WEB-ONLY */
}
async function copyText(s) {
  if (navigator.clipboard && window.isSecureContext) { try { await navigator.clipboard.writeText(s); return true; } catch (e) {} }
  const a = document.createElement('textarea'); a.value = s; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); return ok;
}

/* ---------- 語言：首次啟動歡迎畫面、語言設定 ---------- */
function showWelcome() {
  let pick = lang.ui;
  const suggested = I18N.suggest();
  const box = $('w-langs');
  const render = () => {
    const W = I18N.STR[pick];
    $('w-brand').textContent = W.brand; $('w-tagline').textContent = W.tagline;
    $('w-welcome').textContent = W.welcome; $('w-choose').textContent = W.chooseLang; $('w-start').textContent = W.start;
    document.documentElement.lang = W.htmlLang;
    box.innerHTML = '';
    for (const l of I18N.LANGS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'w-lang'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', l.code === pick);
      b.lang = l.code; b.innerHTML = `<span class="w-name"></span>${l.code === suggested ? `<span class="w-badge"></span>` : ''}<span class="w-check" aria-hidden="true">✓</span>`;
      b.querySelector('.w-name').textContent = l.name;
      if (l.code === suggested) b.querySelector('.w-badge').textContent = W.suggested;
      b.onclick = () => { pick = l.code; render(); };
      box.append(b);
    }
  };
  render();
  $('welcome').hidden = false;
  $('w-start').onclick = () => {
    lang = { ui: pick, card: pick }; I18N.save(lang);
    if (NATIVE) NATIVE.persist(I18N.LANG_KEY, lang);
    $('welcome').hidden = true; document.documentElement.classList.remove('first-run');
    afterLangChange(true);
    booted.then(() => openStyleSheet(true));   // 首次使用：選完語言接著選卡片風格
  };
}
function openLangSheet() {
  for (const id of ['ui-lang', 'card-lang']) {
    const s = $(id); s.innerHTML = '';
    for (const l of I18N.LANGS) { const o = new Option(l.name, l.code); o.lang = l.code; s.add(o); }
  }
  $('ui-lang').value = lang.ui; $('card-lang').value = lang.card;
  $('langsheet').hidden = false;
}
function setLang(next) {
  const cardChanged = next.card !== lang.card;
  lang = next; I18N.save(lang);
  if (NATIVE) NATIVE.persist(I18N.LANG_KEY, lang);
  afterLangChange(cardChanged);
  if (cardChanged) status(S.cardLangChanged(I18N.name(lang.card)));
}
function afterLangChange(cardChanged) {
  const id = current && current.id;
  applyUI();
  if (window.TY_NATIVE_LANG) window.TY_NATIVE_LANG(lang);   // App：通知原生端更新提醒文字等
  if (!cards.length) return;
  if (cardChanged) { const key = listFor(listKey).length ? listKey : 'all'; setupThemeOptions(key); setList(key, id); }
  else { setupThemeOptions(listKey); show(pos); }
}

/* ---------- 卡片風格（簡約／經典） ---------- */
const STYLE_INTRO_KEY = 'ty.styleIntro.v1';
let onboarding = false;
const styleName = st => st === 'classic' ? S.styleClassic : S.styleSimple;
function updateStyleButton() { $('style-btn').textContent = S.styleBtn(styleName(style)); }
// 在預覽用的小 canvas 畫出目前這張卡的某個風格（與正式卡面同一套繪圖程式，文字、收件人、署名都相同）
async function paintPreview(cv, st) {
  if (!current) return;
  const card = current, L = lang.card, who = $('who').value.trim(), sender = $('sender').value.trim();
  let bg = null;
  if (st === 'classic') { try { [bg] = await STY.ready('classic', card.theme); } catch (e) { console.warn(e); return; } }
  const saved = ctx; ctx = cv.getContext('2d');
  try {
    ctx.setTransform(cv.width / 1080, 0, 0, cv.height / 1440, 0, 0);
    if (st === 'classic') paintClassic(card, L, who, sender, bg); else paintSimple(card, L, who, sender);
  } finally { ctx = saved; }
}
function renderStylePick() {
  document.querySelectorAll('.style-opt').forEach(b => b.setAttribute('aria-checked', b.dataset.style === style));
  const n = $('sz-open-v'); if (n) n.textContent = S.sizeSummary(sizeOf(style, 'title'), sizeOf(style, 'body'));
}
/* ---------- 卡面文字大小（滑桿＋即時預覽；簡約、經典分開儲存） ---------- */
function renderSizePanel() {
  for (const part of PARTS) { const v = sizeOf(style, part); $('sz-' + part).value = v; $('sz-' + part + '-v').textContent = v + ' px'; }
  $('sz-name-hint').hidden = !!($('who').value.trim() || $('sender').value.trim());
  $('sz-style').textContent = styleName(style);
  $('sz-reset').disabled = !PARTS.some(p => sizes[style][p]);
  Promise.all([drawn, paintPreview($('sz-cv'), style)]).then(sizeNote);
}
// 放不下而縮小時，明確告訴使用者這張卡實際用的字級（不偷偷縮小）
function sizeNote() {
  const r = lastLayout;
  $('sz-note').textContent = r && r.reduced ? S.sizeReduced(r.ts, r.fs) : '';
}
function setSizeVal(part, v) {
  v = LAY.clampSize(part, +v);
  const next = Object.assign({}, sizes[style], { [part]: v });
  // 標題一律比內文大（至少 4px）：拉動其中一條時，另一條跟著移動（畫面上看得到，不偷偷改）
  const t = next.title || sizeOf(style, 'title'), b = next.body || sizeOf(style, 'body');
  if (t < b + 4) { if (part === 'body') next.title = LAY.clampSize('title', b + 4); else next.body = LAY.clampSize('body', t - 4); }
  sizes = Object.assign({}, sizes, { [style]: next });
  store.set(SIZE_KEY, sizes);
  draw(); renderSizePanel(); renderStylePick();
}
function resetSize() {
  sizes = Object.assign({}, sizes, { [style]: { title: null, body: null, who: null, sender: null } }); store.set(SIZE_KEY, sizes);
  draw(); renderSizePanel(); renderStylePick(); status(S.sizeResetDone(styleName(style)));
}
function showSizePanel(on) {
  $('ss-main').hidden = on; $('ss-size').hidden = !on;
  if (on) renderSizePanel(); else for (const st of STY.STYLES) paintPreview($('ss-cv-' + st), st);
}
function openStyleSheet(first) {
  onboarding = !!first;
  $('ss-done').textContent = first ? S.start : S.done;
  $('style-intro').hidden = true;
  STY.preload();
  $('ss-main').hidden = false; $('ss-size').hidden = true; $('sz-back').hidden = false;
  for (const st of STY.STYLES) paintPreview($('ss-cv-' + st), st);
  renderStylePick();
  $('stylesheet').hidden = false;
}
function closeStyleSheet() {
  $('stylesheet').hidden = true;
  if (onboarding) { store.set(STY.STYLE_KEY, style); onboarding = false; }   // 首次使用：記下選擇（含簡約）
}
// 切換風格：只換卡面外觀，目前的卡片、語言、對象、主題、收件人、署名、收藏都不變
function setStyle(st) {
  if (!STY.supported(st)) return;
  const changed = st !== style;
  style = st; store.set(STY.STYLE_KEY, st); renderStylePick();
  if (changed) { draw(); status(S.styleChanged(styleName(st))); }
}
// 既有使用者更新後：維持簡約，只顯示一次「新功能」提示
function maybeStyleIntro() {
  if (!I18N.load() || store.get(STY.STYLE_KEY, null) !== null || store.get(STYLE_INTRO_KEY, false)) return;
  store.set(STYLE_INTRO_KEY, true);
  $('style-intro').hidden = false;
}

/* ---------- 維護用檢查頁（網址加 ?check，只有網站版） ---------- */
/* WEB-ONLY */
function showCheck() {
  const el = $('check'); el.hidden = false;
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const zh = I18N.STR[BASE_LANG];
  const counts = THEME_CODES.map(c => `${zh.themes[c]}：${cards.filter(x => x.theme === c).length}`).join('　') + '<br>適用對象　' +
    AUD_CODES.map(a => `${zh.aud[a]}：${cards.filter(x => x.audiences.includes(a)).length}`).join('　') + '<br>各語言文案　' +
    I18N.LANGS.map(l => `${l.name}：${cards.filter(x => x.t[l.code]).length}`).join('　');
  el.innerHTML = `<h3>卡片資料檢查</h3>
  <p>資料來源：${esc(report.source)}（${esc(report.updated || '')}）${report.sheetError ? `<br><span class="err">試算表讀取失敗：${esc(report.sheetError)}</span>` : ''}<br>
  資料筆數 ${report.total}，啟用 ${cards.length}，停用 ${report.disabled}<br>${counts}<br>
  試算表設定：${CFG.sheetCsvUrl ? '已設定' : '未設定（使用內建 cards.json）'}・網站版本 V${esc(VERSION)}・介面 ${esc(lang.ui)}・卡片 ${esc(lang.card)}</p>
  <p class="err">${report.errors.length ? report.errors.map(esc).join('<br>') : '✓ 沒有錯誤'}</p>
  <p class="warn">${report.warnings.length ? report.warnings.map(esc).join('<br>') : '✓ 沒有警告'}</p>
  <table><tr><th>編號</th><th>主題</th><th>標題</th><th>文案</th>${OTHER_LANGS.map(l => `<th>${l}</th>`).join('')}<th>適用對象</th></tr>${cards.map(c => `<tr><td>${esc(c.id)}</td><td>${esc(c.category)}</td><td>${esc(c.t[BASE_LANG].title)}</td><td>${esc(c.t[BASE_LANG].text).replace(/\n/g, '<br>')}</td>${OTHER_LANGS.map(l => `<td>${c.t[l] ? `<b>${esc(c.t[l].title)}</b><br>${esc(c.t[l].text).replace(/\n/g, '<br>')}` : '<span class="err">（缺）</span>'}${c.aud[l] ? `<br><small>對象：${esc(c.aud[l].map(a => zh.aud[a]).join('｜'))}</small>` : ''}</td>`).join('')}<td>${esc(c.audiences.map(a => zh.aud[a]).join('｜'))}</td></tr>`).join('')}</table>`;
}
/* /WEB-ONLY */

/* ---------- 事件 ---------- */
for (const part of PARTS) $('sz-' + part).oninput = e => setSizeVal(part, e.target.value);
$('sz-open').onclick = () => showSizePanel(true);
$('sz-back').onclick = () => showSizePanel(false);
$('sz-reset').onclick = resetSize;
$('theme').onchange = () => setList($('theme').value);
$('prev').onclick = () => { show(pos - 1); status(''); };
$('next').onclick = () => { show(pos + 1); status(''); };
$('random').onclick = drawRandom;
$('fav').onclick = toggleFav;
$('save').onclick = save;
$('share').onclick = share;
$('copy').onclick = async () => {
  if (!current) return;
  const c = tx(current);
  const s = [$('who').value, c.title, c.text, $('sender').value].filter(Boolean).join('\n\n');
  if (await copyText(s)) { markUsed(); status(S.copied); } else status(S.copyFail);
};
['who', 'sender'].forEach(k => $(k).addEventListener('input', draw));
$('audience').onchange = () => {
  aud = $('audience').value;
  const id = current && current.id, who = aud ? S.aud[aud] : '';
  let key = listKey, msg = '';
  if (key !== 'fav' && key !== 'recent' && !listFor(key).length) { msg = S.themeEmpty(S.themes[key], who); key = 'all'; }
  setupThemeOptions(key);
  setList(key, id);   // 目前這張若仍符合就留著，否則顯示第一張
  status(msg || (aud ? S.audCount(listFor('all').length, who) : S.allCount(listFor('all').length)));
};
$('lang-btn').onclick = openLangSheet;
$('ls-done').onclick = () => { $('langsheet').hidden = true; };
$('style-btn').onclick = () => openStyleSheet(false);
// 主畫面「文字大小」：直接打開文字大小頁（不必先進卡片風格）
$('size-btn').onclick = () => { openStyleSheet(false); showSizePanel(true); $('sz-back').hidden = true; };
document.querySelectorAll('.style-opt').forEach(b => { b.onclick = () => setStyle(b.dataset.style); });
$('ss-done').onclick = closeStyleSheet;
$('stylesheet').addEventListener('click', e => { if (e.target === $('stylesheet')) closeStyleSheet(); });
$('si-open').onclick = () => openStyleSheet(false);
$('si-close').onclick = () => { $('style-intro').hidden = true; };
$('ui-lang').onchange = () => setLang({ ui: $('ui-lang').value, card: lang.card });
$('card-lang').onchange = () => setLang({ ui: lang.ui, card: $('card-lang').value });
$('langsheet').addEventListener('click', e => { if (e.target === $('langsheet')) $('langsheet').hidden = true; });
/* WEB-ONLY */
$('sheet-close').onclick = () => { $('sheet').hidden = true; };
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').hidden = true; });
/* /WEB-ONLY */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('sheet')) $('sheet').hidden = true; $('langsheet').hidden = true; if (!$('stylesheet').hidden) closeStyleSheet(); return; }
  if (e.target.matches('input,select,textarea') || !$('welcome').hidden || !$('stylesheet').hidden) return;
  if (e.key === 'ArrowLeft') show(pos - 1); else if (e.key === 'ArrowRight') show(pos + 1);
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

/* ---------- PWA：離線快取與版本更新提示（只有網站版） ---------- */
/* WEB-ONLY */
function toast(msg, btn, onClick) {
  $('toast-text').textContent = msg; $('toast').hidden = false;
  const b = $('toast-btn'); b.hidden = !btn; if (btn) { b.textContent = btn; b.onclick = onClick; }
}
if (!NATIVE && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  let reloading = false;
  const hadController = !!navigator.serviceWorker.controller; // 第一次安裝時不重新整理，只有「按更新」才重新整理
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloading) { reloading = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const prompt = w => toast(S.newVersion, S.update, () => w.postMessage('SKIP_WAITING'));
    if (reg.waiting && navigator.serviceWorker.controller) prompt(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) prompt(w); });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(e => console.warn('Service worker 註冊失敗', e));
}
/* /WEB-ONLY */

// 第一次使用（或從舊版更新、還沒選過語言）：先顯示歡迎與語言選擇；既有收藏與紀錄不受影響
/* WEB-ONLY */
// 維護用（網址加 ?test）：讓 tools/ 的測試程式直接指定卡片、語言、風格、文字大小繪製卡面
if (/[?&]test\b/.test(location.search)) window.TY_TEST = {
  count: () => cards.length, ids: L => cards.filter(c => c.t[L]).map(c => c.id),
  async render(id, L, st, sz, who, sender) {
    lang = Object.assign({}, lang, { card: L }); style = st; sizes = Object.assign({}, sizes, { [st]: Object.assign({ title: null, body: null, who: null, sender: null }, sz) }); current = cards.find(c => c.id === id);
    $('who').value = who || ''; $('sender').value = sender || ''; draw(); await drawn;
    return [canvas.toDataURL('image/png'), canvas.dataset.layout, lastLayout && lastLayout.reduced];
  },
  async layout(id, L, st, sz, who, sender) {             // 只排版不輸出圖片（全卡統計用）
    lang = Object.assign({}, lang, { card: L }); style = st; sizes = Object.assign({}, sizes, { [st]: Object.assign({ title: null, body: null, who: null, sender: null }, sz) }); current = cards.find(c => c.id === id);
    $('who').value = who || ''; $('sender').value = sender || ''; draw(); await drawn;
    return Object.assign({ layout: canvas.dataset.layout }, lastLayout);
  }
};
/* /WEB-ONLY */
if (!I18N.load() && !NATIVE) showWelcome();
const booted = init();
booted.then(() => { if (NATIVE && !I18N.load()) showWelcome(); else maybeStyleIntro(); });
})();
