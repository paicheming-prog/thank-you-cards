/* 「謝謝你，真好。」多語言設定
 * - LANGS：正式支援的語言（只有文案、介面翻譯與卡面排版都完成測試的語言才能列在這裡）。
 * - 語言代碼用 BCP 47（zh-Hant、en、ja、ko、zh-Hans…）；卡片資料欄位用 title_<代碼>／text_<代碼>（繁中為原始「標題」「文案」欄）。
 * - 主題、對象一律用固定代碼判斷，顯示文字只從這裡取。
 * 新增語言：見 CLAUDE.md「新增語言流程」。
 */
(() => {
'use strict';
// 正式支援的語言（顯示於語言選單）；name 一律用該語言自己的名稱，不用國旗
const LANGS = [
  { code: 'zh-Hant', name: '繁體中文' },
  { code: 'en', name: 'English' }
];
// 尚未完成、不可顯示的語言（規劃順序）：ja 日本語、ko 한국어、zh-Hans 简体中文、es、fr、de、pt、it

// 固定代碼 ↔ 資料中的中文值（試算表與 cards.json 沿用中文，程式內部一律用代碼）
const THEMES = { presence: '陪伴', thoughtfulness: '體貼', encouragement: '鼓勵', appreciation: '欣賞', teamwork: '合作' };
const AUDIENCES = { partner: '伴侶', child: '孩子', parents: '父母', family: '家人', friend: '朋友', colleague: '同事', manager: '主管', self: '自己' };

const STR = {
  'zh-Hant': {
    htmlLang: 'zh-Hant',
    brand: '謝謝你，真好。',
    tagline: '把那些沒說出口的感謝，送給重要的人。',
    docTitle: '謝謝你，真好。',
    welcome: '一張卡片，把感謝好好說出口。',
    chooseLang: '選擇語言',
    suggested: '建議',
    start: '開始使用',
    langSettings: '語言設定',
    uiLang: '介面語言',
    cardLang: '卡片語言',
    cardLangHint: '卡片語言決定圖片上的文字，可以和介面語言不同。',
    done: '完成',
    langButton: '語言設定',
    prev: '‹ 上一張', next: '下一張 ›', random: '✦ 隨機抽卡',
    prevAria: '上一張', nextAria: '下一張',
    fav: '♡ 收藏', faved: '♥ 已收藏', favTitle: '收藏這張卡片',
    audience: '想送給誰', anyone: '不限對象',
    theme: '感謝主題', all: '全部卡片', favs: '♥ 我的收藏', recent: '最近使用',
    who: '收件人', whoPh: '選填，例如：親愛的媽媽',
    sender: '署名', senderPh: '選填，例如：一直感謝你的我',
    share: '分享圖片', save: '儲存 PNG', copy: '複製卡片文字',
    cardAria: '感謝卡預覽',
    footer1: '原創感謝文案・內容在目前網頁處理，不會自動上傳。', footer2: '建議使用 Safari 或 Chrome 開啟。',
    sheetTitle: '長按圖片即可儲存或分享',
    sheetHint: 'iPhone：長按 →「加入照片」或「分享」。Android：長按 →「下載圖片」。',
    download: '下載檔案', close: '關閉',
    newVersion: '有新版本可以使用', update: '更新',
    count: n => `（${n}）`,
    pos: (label, i, n) => `${label}・第 ${i} / ${n} 張`,
    posAll: '全部', posFav: '收藏', posRecent: '最近使用',
    aud: { partner: '伴侶', child: '孩子', parents: '父母', family: '家人', friend: '朋友', colleague: '同事', manager: '主管', self: '自己' },
    themes: { presence: '陪伴', thoughtfulness: '體貼', encouragement: '鼓勵', appreciation: '欣賞', teamwork: '合作' },
    noFav: '還沒有收藏的卡片，看到喜歡的卡片按「♡ 收藏」就會出現在這裡。',
    noRecent: '還沒有使用紀錄，分享、儲存或複製過的卡片會出現在這裡。',
    oneCard: '這個範圍只有一張卡片。',
    reshuffled: '這一輪的卡片都抽過了，已重新洗牌。',
    favAdded: '已加入收藏，可在「感謝主題 → ♥ 我的收藏」找到。', favRemoved: '已取消收藏。',
    downloaded: '已下載圖片，可在 LINE 或 Email 中附加。',
    shared: '分享完成。',
    noShare: '這個瀏覽器不支援直接分享圖片，請先儲存圖片，再到 LINE 或 Email 附加。',
    shareFail: '無法直接分享，請改用儲存圖片。',
    shareFailApp: '無法分享，請改用「儲存 PNG」存到照片。',
    savedPhotos: '已存到「照片」。',
    saveFail: '無法存到照片。請到「設定 → 謝謝你真好 → 照片」選擇「僅加入照片」後再試一次。',
    copied: '已複製卡片文字。', copyFail: '目前瀏覽器無法複製文字，請使用圖片分享或儲存。',
    themeEmpty: (theme, who) => `「${theme}」沒有適合「${who}」的卡片，已切換到全部卡片。`,
    audCount: (n, who) => `共有 ${n} 張適合「${who}」的卡片。`,
    allCount: n => `顯示全部 ${n} 張卡片。`,
    cardsUpdated: n => `卡片已更新，目前共 ${n} 張。`,
    loadFail: '卡片資料讀取失敗，請檢查網路後重新整理。',
    cardLangChanged: name => `卡片語言：${name}。`,
    style: '卡片風格', styleHint: '兩種風格使用相同的卡片文字，隨時可以切換。',
    styleSimple: '簡約', styleSimpleDesc: '簡單純粹，讓心意自然呈現。',
    styleClassic: '經典', styleClassicDesc: '以藝術承載文字，讓每一份感謝值得收藏。',
    styleBtn: name => `卡片風格・${name}`, styleChanged: name => `已換成「${name}」風格。`,
    sizeBtn: '文字大小', textSize: '卡面文字大小', whoSize: '收件人', senderSize: '署名', sizeNameHint: '填寫收件人或署名後，卡片上才會看到。', titleSize: '標題', bodySize: '內文', back: '‹ 返回', sizeReset: '恢復預設',
    sizeSummary: (t, b) => `標題 ${t}・內文 ${b}`, sizeResetDone: name => `「${name}」已恢復推薦字級。`,
    sizeReduced: (t, b) => `這張卡文字較多，以標題 ${t} px、內文 ${b} px 顯示，才能完整放進卡片。`,
    styleIntro: '新功能：經典卡片風格', styleIntroBtn: '看看',
    classicFail: '經典風格的背景載入失敗，暫時以簡約風格顯示，請連上網路後再試一次。'
  },
  en: {
    htmlLang: 'en',
    brand: "Glad You're Here",
    tagline: "A little appreciation can make someone's day.",
    docTitle: "Glad You're Here",
    welcome: 'Thank-you cards for the people who matter.',
    chooseLang: 'Choose your language',
    suggested: 'Suggested',
    start: 'Get started',
    langSettings: 'Language',
    uiLang: 'App language',
    cardLang: 'Card language',
    cardLangHint: 'The card language is the language printed on the image. It can differ from the app language.',
    done: 'Done',
    langButton: 'Language settings',
    prev: '‹ Back', next: 'Next ›', random: '✦ Draw a card',
    prevAria: 'Previous card', nextAria: 'Next card',
    fav: '♡ Save', faved: '♥ Saved', favTitle: 'Add to favorites',
    audience: 'Who is it for?', anyone: 'Anyone',
    theme: 'Theme', all: 'All cards', favs: '♥ Favorites', recent: 'Recently used',
    who: 'To', whoPh: 'Optional, e.g. Dear Sam',
    sender: 'From', senderPh: 'Optional, e.g. With love, Alex',
    share: 'Share image', save: 'Save PNG', copy: 'Copy card text',
    cardAria: 'Thank-you card preview',
    footer1: 'Original card messages. Everything stays on this page and is never uploaded.', footer2: 'Works best in Safari or Chrome.',
    sheetTitle: 'Press and hold the image to save or share',
    sheetHint: 'iPhone: press and hold → "Add to Photos" or "Share". Android: press and hold → "Download image".',
    download: 'Download', close: 'Close',
    newVersion: 'A new version is available', update: 'Update',
    count: n => ` (${n})`,
    pos: (label, i, n) => `${label} · ${i} of ${n}`,
    posAll: 'All', posFav: 'Favorites', posRecent: 'Recent',
    aud: { partner: 'Partner', child: 'Child', parents: 'Parents', family: 'Family', friend: 'Friend', colleague: 'Colleague', manager: 'Manager', self: 'Myself' },
    themes: { presence: 'Being there', thoughtfulness: 'Thoughtfulness', encouragement: 'Encouragement', appreciation: 'Admiration', teamwork: 'Teamwork' },
    noFav: 'No favorites yet. Tap "♡ Save" on a card you like and it will appear here.',
    noRecent: 'Nothing here yet. Cards you share, save or copy will appear here.',
    oneCard: 'There is only one card here.',
    reshuffled: "You've seen every card in this set, so the deck has been reshuffled.",
    favAdded: 'Saved. Find it under Theme → ♥ Favorites.', favRemoved: 'Removed from favorites.',
    downloaded: 'Image downloaded. You can attach it in a message or email.',
    shared: 'Shared.',
    noShare: "This browser can't share images directly. Save the image first, then attach it in a message or email.",
    shareFail: "Couldn't share. Please save the image instead.",
    shareFailApp: "Couldn't share. Use \"Save PNG\" to save it to Photos.",
    savedPhotos: 'Saved to Photos.',
    saveFail: 'Couldn\'t save to Photos. Go to Settings → Glad You\'re Here → Photos and choose "Add Photos Only", then try again.',
    copied: 'Card text copied.', copyFail: "This browser can't copy text. Please share or save the image instead.",
    themeEmpty: (theme, who) => `No "${theme}" cards for "${who}", so all cards are shown.`,
    audCount: (n, who) => `${n} cards for "${who}".`,
    allCount: n => `Showing all ${n} cards.`,
    cardsUpdated: n => `Cards updated. ${n} cards available.`,
    loadFail: "Couldn't load the cards. Please check your connection and reload.",
    cardLangChanged: name => `Card language: ${name}.`,
    style: 'Card Style', styleHint: 'Both styles use the same card text. You can switch anytime.',
    styleSimple: 'Simple', styleSimpleDesc: 'Simple, timeless, and heartfelt.',
    styleClassic: 'Classic', styleClassicDesc: 'Artfully designed, thoughtfully expressed.',
    styleBtn: name => `Card style · ${name}`, styleChanged: name => `Card style: ${name}.`,
    sizeBtn: 'Text Size', textSize: 'Text size on card', whoSize: 'To', senderSize: 'From', sizeNameHint: 'Add a recipient or signature to see it on the card.', titleSize: 'Title', bodySize: 'Message', back: '‹ Back', sizeReset: 'Reset',
    sizeSummary: (t, b) => `Title ${t} · Message ${b}`, sizeResetDone: name => `${name}: text size reset.`,
    sizeReduced: (t, b) => `This card has more text, so it's shown at title ${t} px and message ${b} px to fit.`,
    styleIntro: 'New: Classic card style', styleIntroBtn: 'Take a look',
    classicFail: "Couldn't load the Classic background, so the Simple style is shown. Please connect to the internet and try again."
  }
};

const LANG_KEY = 'ty.lang.v1';
const supported = code => LANGS.some(l => l.code === code);
// 依裝置語言推薦：繁中（台灣／香港／澳門）與簡中都推薦繁體中文（使用者 2026-12-04 決定）；其他未支援的語言推薦英文
function suggest() {
  const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']).map(s => String(s).toLowerCase());
  for (const l of list) {
    if (l.startsWith('zh')) return 'zh-Hant';
    if (l.startsWith('en')) return 'en';
    const base = l.split('-')[0];
    const hit = LANGS.find(x => x.code.toLowerCase() === l || x.code.toLowerCase() === base);
    if (hit) return hit.code;
  }
  return 'en';
}
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(LANG_KEY) || 'null');
    if (v && supported(v.ui) && supported(v.card)) return v;
  } catch (e) {}
  return null;
}
function save(v) { try { localStorage.setItem(LANG_KEY, JSON.stringify(v)); } catch (e) {} }

window.TY_I18N = { LANGS, THEMES, AUDIENCES, STR, LANG_KEY, suggest, load, save, supported,
  name: code => (LANGS.find(l => l.code === code) || {}).name || code };
})();
