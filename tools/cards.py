"""卡片資料庫工具（與網站 app.js 使用相同的檢查規則）

  python tools/cards.py check                    檢查 docs/cards.json（重複編號、分類、適用對象、空白、長度、重複文案）
  python tools/cards.py export                   匯出 data/cards.csv 與 data/cards.xlsx（給 Google 試算表匯入）
  python tools/cards.py pull <CSV網址或檔案>      從 Google 試算表（發佈的 CSV）同步回 docs/cards.json（備份/內建資料）
  python tools/cards.py add <新卡片.csv>          把新卡片（欄位同試算表）檢查後加入 docs/cards.json，並輸出 data/new_cards_*.csv 供貼到試算表
  python tools/cards.py nextid                   顯示下一個可用卡片編號
  python tools/cards.py import-en <檔案.xlsx|csv>  依卡片編號匯入英文標題／文案（title_en、text_en 或「英文標題」「英文文案」欄），不動中文與其他欄位

多語言欄位：繁中原文在「標題」「文案」；其他語言用 title_<代碼>、text_<代碼>（例：title_en、text_en），以卡片編號對應。
"""
import csv, io, json, re, sys, datetime, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JSON = ROOT / 'docs' / 'cards.json'
DATA = ROOT / 'data'
CATEGORIES = ['陪伴', '體貼', '鼓勵', '欣賞', '合作']
COLUMNS = [('id', '卡片編號'), ('category', '分類'), ('title', '標題'), ('text', '文案'),
           ('enabled', '啟用'), ('created', '建立日期'), ('note', '備註'), ('audiences', '適用對象'),
           ('title_en', 'title_en'), ('text_en', 'text_en')]
LANG_FIELDS = ['title_en', 'text_en']
# 適用對象：固定 8 個完整標籤，以半形「|」分隔，可多選；比對時以完整標籤為準
AUDIENCES = ['伴侶', '孩子', '父母', '家人', '朋友', '同事', '主管', '自己']
ALIASES = {'卡片編號': 'id', '編號': 'id', '分類': 'category', '標題': 'title', '中文標題': 'title',
           '文案': 'text', '中文文案': 'text', '啟用': 'enabled', '啟用狀態': 'enabled', '建立日期': 'created', '備註': 'note',
           '適用對象': 'audiences', '對象': 'audiences', '英文標題': 'title_en', '英文文案': 'text_en'}
TITLE_MAX, LINE_MAX, LINES_MAX = 10, 16, 4
EN_TITLE_MAX, EN_TEXT_MAX = 28, 150   # 英文：網站以完整單字自動換行，字級不低於 34px

sys.stdout.reconfigure(encoding='utf-8')


def load():
    return json.loads(JSON.read_text(encoding='utf-8'))


def save(doc):
    doc['updated'] = datetime.date.today().isoformat()
    JSON.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n')


def to_bool(v):
    if isinstance(v, bool):
        return v
    s = str(v or '').strip().lower()
    if s in ('false', '0', 'n', 'no', '否', '停用', 'x'):
        return False
    return True


def norm_text(t):
    t = str(t or '').replace('\r', '').replace('\\n', '\n').replace('｜', '\n')
    return '\n'.join(s.strip() for s in t.split('\n') if s.strip())


def norm_en(t):
    return ' '.join(str(t or '').split()) if t is not None else ''


def parse_aud(v):
    return [t.strip() for t in str(v or '').split('|') if t.strip()]


def key(t):
    return re.sub(r'[\s，。、！？,.!?「」『』：；]', '', t)


def check(cards, existing=()):
    """回傳 (errors, warnings)。existing：既有卡片，用於檢查新卡是否與舊卡重複。"""
    errors, warnings = [], []
    ids, texts, titles = {}, {}, {}
    for c in existing:
        ids[c['id']] = c; texts[key(c['text'])] = c['id']; titles[c['title']] = c['id']
    seen = set(ids)
    for c in cards:
        cid = str(c.get('id', '')).strip()
        if not cid:
            errors.append(f'{c.get("title", "?")}：卡片編號空白'); continue
        if cid in seen:
            errors.append(f'{cid}：卡片編號重複')
        seen.add(cid)
        if c.get('category') not in CATEGORIES:
            errors.append(f'{cid}：分類「{c.get("category")}」不是 {"、".join(CATEGORIES)}')
        if not str(c.get('title', '')).strip():
            errors.append(f'{cid}：標題空白')
        if not str(c.get('text', '')).strip():
            errors.append(f'{cid}：文案空白'); continue
        tags = parse_aud(c.get('audiences', ''))
        if not tags:
            errors.append(f'{cid}：未設定適用對象（請逐張判斷，以「|」分隔，例如 伴侶|家人）')
        bad = [t for t in tags if t not in AUDIENCES]
        if bad:
            errors.append(f'{cid}：適用對象「{"、".join(bad)}」不是 {"、".join(AUDIENCES)} 之一')
        if len(tags) != len(set(tags)):
            warnings.append(f'{cid}：適用對象有重複標籤')
        if existing and set(tags) >= set(AUDIENCES) - {'自己'}:  # 只對新增卡片提醒
            warnings.append(f'{cid}：幾乎適用所有對象，請確認是否真的逐張判斷過')
        if len(c['title']) > TITLE_MAX:
            warnings.append(f'{cid}：標題 {len(c["title"])} 字（建議 ≤{TITLE_MAX}）')
        lines = c['text'].split('\n')
        if len(lines) > LINES_MAX or any(len(l) > LINE_MAX for l in lines):
            warnings.append(f'{cid}：文案 {len(lines)} 行、最長 {max(map(len, lines))} 字（建議每行 ≤{LINE_MAX}、≤{LINES_MAX} 行）')
        k = key(c['text'])
        if k in texts and texts[k] != cid:
            errors.append(f'{cid}：文案與 {texts[k]} 重複')
        texts.setdefault(k, cid)
        if c['title'] in titles and titles[c['title']] != cid:
            warnings.append(f'{cid}：標題「{c["title"]}」與 {titles[c["title"]]} 相同')
        titles.setdefault(c['title'], cid)
        te, xe = c.get('title_en', ''), c.get('text_en', '')
        if bool(te) != bool(xe):
            errors.append(f'{cid}：英文標題與英文文案要一起填')
        elif te:
            if len(te) > EN_TITLE_MAX:
                warnings.append(f'{cid}：英文標題 {len(te)} 字元（建議 ≤{EN_TITLE_MAX}）')
            if len(xe) > EN_TEXT_MAX:
                warnings.append(f'{cid}：英文文案 {len(xe)} 字元（建議 ≤{EN_TEXT_MAX}，太長會縮小字級）')
            if re.search(r'[㐀-鿿]', te + xe):
                errors.append(f'{cid}：英文欄位含中文字')
    return errors, warnings


def report(errors, warnings):
    for e in errors:
        print('✗ 錯誤', e)
    for w in warnings:
        print('△ 提醒', w)
    if not errors and not warnings:
        print('✓ 檢查通過')
    return not errors


def read_csv_rows(text):
    rows = list(csv.reader(io.StringIO(text.lstrip('﻿'))))
    head = [ALIASES.get(h.strip(), h.strip().lower()) for h in rows[0]]
    if 'enabled' not in head:  # 標題列「啟用」被誤設成核取方塊時會變成 TRUE/FALSE
        head = ['enabled' if h in ('true', 'false') else h for h in head]
    out = []
    for r in rows[1:]:
        d = dict(zip(head, r))
        if not any(str(d.get(k, '')).strip() for k in ('id', 'title', 'text')):
            continue  # 空白列（可能只有未勾選的核取方塊）
        out.append(dict(id=d.get('id', '').strip(), category=d.get('category', '').strip(), title=d.get('title', '').strip(),
                        text=norm_text(d.get('text', '')), enabled=to_bool(d.get('enabled', 'TRUE')),
                        created=d.get('created', '').strip(), note=d.get('note', '').strip(),
                        audiences='|'.join(parse_aud(d.get('audiences', ''))),
                        **{k: norm_en(d[k]) for k in LANG_FIELDS if k in d}))
    return out


def read_source(src):
    if re.match(r'https?://', src):
        with urllib.request.urlopen(src, timeout=20) as r:
            return r.read().decode('utf-8')
    return Path(src).read_text(encoding='utf-8-sig')


def write_csv(cards, path):
    path.parent.mkdir(exist_ok=True)
    with open(path, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        cols = COLUMNS[:8]   # 給試算表匯入：只有 A–H 欄（試算表沒有英文欄時，網站使用內建英文；加了空白英文欄反而會讓英文消失）
        w.writerow([h for _, h in cols])
        for c in cards:
            w.writerow([('TRUE' if c.get('enabled', True) else 'FALSE') if k == 'enabled' else c.get(k, '') for k, _ in cols])


def write_xlsx(cards, path):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.worksheet.datavalidation import DataValidation
    wb = Workbook(); ws = wb.active; ws.title = 'cards'
    ws.append([h for _, h in COLUMNS])
    for c in cards:
        ws.append([c.get('enabled', True) if k == 'enabled' else c.get(k, '') for k, _ in COLUMNS])
    for cell in ws[1]:
        cell.font = Font(bold=True); cell.fill = PatternFill('solid', fgColor='E6EEE9')
    for col, w in zip('ABCDEFGH', (10, 8, 16, 46, 8, 12, 16, 30)):
        ws.column_dimensions[col].width = w
    for row in ws.iter_rows(min_row=2):
        row[3].alignment = Alignment(wrap_text=True, vertical='top')
    dv = DataValidation(type='list', formula1='"' + ','.join(CATEGORIES) + '"', allow_blank=False)
    ws.add_data_validation(dv); dv.add(f'B2:B2000')
    ws.freeze_panes = 'A2'
    wb.save(path)


def next_id(cards):
    n = max((int(m.group(1)) for c in cards if (m := re.match(r'TY(\d+)$', c['id']))), default=0)
    return f'TY{n + 1:03d}'


def main(argv):
    cmd = argv[1] if len(argv) > 1 else 'check'
    doc = load(); cards = doc['cards']
    if cmd == 'check':
        ok = report(*check(cards))
        en = [c for c in cards if c.get('enabled', True)]
        print(f'共 {len(cards)} 筆，啟用 {len(en)}：' + '、'.join(f'{k} {sum(c["category"] == k for c in en)}' for k in CATEGORIES))
        print('適用對象：' + '、'.join(f'{a} {sum(a in parse_aud(c.get("audiences")) for c in en)}' for a in AUDIENCES))
        return 0 if ok else 1
    if cmd == 'export':
        DATA.mkdir(exist_ok=True)
        write_csv(cards, DATA / 'cards.csv'); write_xlsx(cards, DATA / 'cards.xlsx')
        print('已輸出 data/cards.csv、data/cards.xlsx'); return 0
    if cmd == 'pull':
        new = read_csv_rows(read_source(argv[2]))
        if not report(*check(new)):
            print('試算表有錯誤，未覆寫 cards.json'); return 1
        old = {c['id']: c for c in cards}
        for c in new:   # 試算表還沒有英文欄時，保留 cards.json 既有的英文
            for k in LANG_FIELDS:
                if k not in c and old.get(c['id'], {}).get(k):
                    c[k] = old[c['id']][k]
        doc['cards'] = new; save(doc)
        print(f'已同步 {len(new)} 筆到 docs/cards.json'); return 0
    if cmd == 'add':
        new = read_csv_rows(read_source(argv[2]))
        for i, c in enumerate(new):         # 沒填編號的自動配號
            if not c['id']:
                c['id'] = next_id(cards + new[:i])
            c['created'] = c['created'] or datetime.date.today().isoformat()
        if not report(*check(new, existing=cards)):
            print('有錯誤，未加入'); return 1
        doc['cards'] = cards + new; save(doc)
        out = DATA / f'new_cards_{datetime.date.today():%Y%m%d}_{new[0]["id"]}-{new[-1]["id"]}.csv'
        write_csv(new, out)
        print(f'已加入 {len(new)} 張（{new[0]["id"]}–{new[-1]["id"]}），試算表用檔案：{out.relative_to(ROOT)}'); return 0
    if cmd == 'import-en':
        src = Path(argv[2])
        if src.suffix.lower() in ('.xlsx', '.xlsm'):
            from openpyxl import load_workbook
            ws = load_workbook(src, data_only=True).worksheets[0]
            rows = [['' if v is None else str(v) for v in r] for r in ws.iter_rows(values_only=True)]
        else:
            rows = list(csv.reader(io.StringIO(src.read_text(encoding='utf-8-sig'))))
        head = [ALIASES.get(str(h).strip(), str(h).strip().lower()) for h in rows[0]]
        if not {'id', 'title_en', 'text_en'} <= set(head):
            print('檔案需要「卡片編號」「英文標題」「英文文案」（或 title_en、text_en）欄位'); return 1
        by = {c['id']: c for c in cards}; done, skip = [], []
        for r in rows[1:]:
            d = dict(zip(head, r)); cid = d.get('id', '').strip()
            if cid not in by:
                skip.append(cid); continue
            by[cid]['title_en'] = norm_en(d['title_en']); by[cid]['text_en'] = norm_en(d['text_en']); done.append(cid)
        if not report(*check(cards)):
            print('有錯誤，未寫入'); return 1
        save(doc)
        print(f'已更新 {len(done)} 張英文；資料庫中沒有的編號（未匯入）：{"、".join(x for x in skip if x) or "無"}'); return 0
    if cmd == 'nextid':
        print(next_id(cards)); return 0
    print(__doc__); return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv))
