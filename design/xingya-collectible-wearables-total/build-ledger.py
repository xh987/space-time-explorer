#!/usr/bin/env python3
"""Build the 100-source ledger from actual batch items and explicit exclusions."""
from pathlib import Path
import csv, json, hashlib, datetime, html, shutil, subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
DESIGN = ROOT.parent
WORKSPACE = DESIGN.parent
SHARED = Path('/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15')
BATCHES = ['b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8']
KNOWN_COMMITS = {
 'b2': '296c45908ecd36d5c4c7066d4d8b7b144bb267ee',
 'b3': 'bc5997bcb3b89397d2f0e7e34d9db4b38a35042a',
 'b4': '5359bf03baf98e20cfcec27f43a6ea19ced3f3a5',
 'b5': '1d56e9c2f1e03b0379d667667a64af10dbed8236',
 'b6': 'd90918990b9cb3c1bdc3fe0e4f15706a0ad9dfeb',
 'b7': 'd60fa99f51a75c9fbbf790a19e7f932481dd137d',
 'b8': '5f554467c6eedcb263617703166fdc937ec8dd39'
}
SCREEN = DESIGN / 'xingya-collectible-wearables-b4/candidates/screening.csv'
source_rows = list(csv.DictReader(SCREEN.open(encoding='utf-8-sig')))
sources = {r['sourceId']: r for r in source_rows}

# These are the final structural/duplicate exclusions after the second review.
# Original REJECT reasons remain visible in screening.csv; this is the reviewed conclusion.
EXCLUSIONS = {
 'his-001': ('火源/取火', '燧石火种的点火和燃料暗示无法通过缩尺消除，不做点燃或燃料玩法。'),
 'his-014': ('大型船舶', '郑和宝船的桅杆、帆面和船体横向展开，穿戴尺度、细杆与穿插无法安全处理。'),
 'his-015': ('大型机械', '蒸汽机包含底座、管路、飞轮和复杂机械结构，不能自然拆成佩戴件。'),
 'geo-011': ('大型建筑', '风车依赖完整建筑、支架和旋转帆叶，不适合头饰、背部或手持。'),
 'mor-008': ('信息展板', '社区地图是平面信息载体，缩到佩戴尺寸道路与文字不可读，背板过大。'),
 'bio-018': ('大型骨骼', '恐龙骨骼、金属支架和底座体量与长尾范围过大，不做骨骼服饰。'),
 'bio-019': ('人体骨骼', '完整人体骨骼及医学教学/死亡意象不适合星芽商品，不做局部骨骼化替代。'),
 'che-006': ('火源/实验加热', '酒精灯仍保留燃料、点火和加热联想，去火焰也无法消除功能暗示。'),
 'che-007': ('点火物/尖锐杆', '火柴与擦火盒具有直接点火暗示，斜伸长杆也有尖锐风险。'),
 'che-012': ('电解装置', '涉及电、液体、接线、支架和流程示意，按用户指定类别排除。'),
 'che-013': ('蒸馏/加热装置', '玻璃管路、加热和支架构成完整实验装置，不能安全去功能化。'),
 'che-015': ('化学品/药品容器', '试剂瓶仍有化学品与药剂误用联想，且与沙瓶、炼金瓶轮廓重复。'),
 'che-016': ('燃烧实验器具', '燃烧匙的细长金属杆、浅碗和燃烧功能明确，圆钝后仍有戳刺与功能暗示。'),
 'che-017': ('过滤实验装置', '支架、夹具、漏斗和玻璃容器结构分散，依赖底座，无法形成清楚佩戴轮廓。'),
 'che-018': ('周期表/信息展板', '周期表属于大型信息展板，微小元素格无法阅读，按用户指定类别排除。'),
 'che-019': ('大型工业装置', '侯氏制碱模型是塔器、管道和流程组成的工业场景，不适合穿戴。'),
 'bio-011': ('重复珊瑚方向', '与 geo-014 大堡礁珊瑚的枝杈轮廓和佩戴风险重复；本批只保留 geo-014，避免同款多色。'),
 'che-003': ('重复药瓶/实验器皿', '烧瓶仍有未知药液、加热和实验联想，且与 che-020 装饰瓶及 che-015 容器方向重复。')
}

records = []
seen = {}
package_rows = []
contact_dir = ROOT / 'contact-sheets'
contact_dir.mkdir(exist_ok=True)
for batch in BATCHES:
    local_directory = DESIGN / f'xingya-collectible-wearables-{batch}'
    shared_directory = SHARED / f'xingya-collectible-wearables-{batch}'
    directory = shared_directory if (shared_directory / 'items.json').exists() else local_directory
    items_path = directory / 'items.json'
    if not items_path.exists():
        raise SystemExit(f'missing required {items_path} locally or in {shared_directory}')
    doc = json.loads(items_path.read_text(encoding='utf-8'))
    commit_path = directory / 'qa/delivery-commit.txt'
    commit = commit_path.read_text().strip() if commit_path.exists() else KNOWN_COMMITS.get(batch, '')
    commit_present = False
    if commit:
        commit_present = subprocess.run(
            ['git', 'cat-file', '-e', f'{commit}^{{commit}}'], cwd=WORKSPACE,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        ).returncode == 0
    expected_batch_number = int(batch[1:])
    actual_batch = doc.get('batch')
    if actual_batch is None:
        item_batches = {item.get('batch') for item in doc['items']}
        collection_batches = {item.get('collectionBatch') for item in doc['items']}
        if item_batches != {expected_batch_number}:
            raise AssertionError(f'{batch}: item batches={item_batches}')
        if collection_batches != {f'xingya-collectible-wearables-{batch}'}:
            raise AssertionError(f'{batch}: collection batches={collection_batches}')
    elif actual_batch != expected_batch_number:
        raise AssertionError(f'{batch}: items.json batch={actual_batch}')
    for item in doc['items']:
        if not item['id'].startswith(f'cw{expected_batch_number}-'):
            raise AssertionError(f'{batch}: foreign item ID {item["id"]}')
        if item.get('batch', expected_batch_number) != expected_batch_number:
            raise AssertionError(f'{batch}: foreign item batch in {item["id"]}')
        model_path = directory / item['assets']['model']
        if not model_path.exists():
            raise AssertionError(f'{batch}: missing model {model_path}')
        actual_hash = hashlib.sha256(model_path.read_bytes()).hexdigest()
        if actual_hash != item['validation']['glbSha256']:
            raise AssertionError(f'{batch}: stale GLB hash for {item["id"]}')
        sid = item['source']['id']
        if sid in seen:
            raise AssertionError(f'duplicate source {sid}: {seen[sid]} and {batch}')
        seen[sid] = batch
        src = sources[sid]
        contact_name = f'{batch}-products.jpg'
        records.append({
            'sourceId': sid, 'sourceName': src['sourceName'], 'originalDecision': src['decision'],
            'status': 'MADE', 'itemId': item['id'], 'productName': item['name'], 'slot': item['slot'],
            'batch': batch, 'commit': commit + ('' if commit_present else ' (object absent in current shallow clone; see package manifest)'), 'glbBytes': item['validation']['glbBytes'],
            'triangles': item['validation']['triangles'], 'contentReview': item['source'].get('contentReview') or '',
            'reasonOrConversion': item['source']['conversion'],
            'itemsJson': f'batch-specs/{batch}-items.json',
            'contactSheet': f'contact-sheets/{contact_name}'
        })
    shared_dir = SHARED / f'xingya-collectible-wearables-{batch}'
    zip_path = SHARED / f'xingya-collectible-wearables-{batch}.zip'
    contact_source = directory / 'qa/products-contact-final.jpg'
    if batch not in KNOWN_COMMITS and not commit_path.exists():
        raise SystemExit(f'{batch}: commit is not recorded yet')
    if not contact_source.exists():
        raise AssertionError(f'{batch}: missing final product contact sheet')
    shutil.copyfile(contact_source, contact_dir / f'{batch}-products.jpg')
    specs_dir = ROOT / 'batch-specs'
    specs_dir.mkdir(exist_ok=True)
    for spec_name in ['items.json', 'fit-parameters.json', 'compatibility-rules.json']:
        spec_path = shared_dir / spec_name
        if spec_path.exists():
            shutil.copyfile(spec_path, specs_dir / f'{batch}-{spec_name}')
    if not shared_dir.exists() or not zip_path.exists():
        raise SystemExit(f'missing shared package for {batch}')
    files = [p for p in shared_dir.rglob('*') if p.is_file()]
    sums_path = shared_dir / 'SHA256SUMS.txt'
    if not sums_path.exists():
        raise AssertionError(f'{batch}: missing shared SHA256SUMS.txt')
    checked = 0
    for line in sums_path.read_text(encoding='utf-8').splitlines():
        if not line.strip():
            continue
        expected, rel = line.split('  ', 1)
        packaged_file = shared_dir / rel
        if not packaged_file.exists():
            raise AssertionError(f'{batch}: missing checksummed file {rel}')
        if hashlib.sha256(packaged_file.read_bytes()).hexdigest() != expected:
            raise AssertionError(f'{batch}: package checksum mismatch {rel}')
        checked += 1
    with ZipFile(zip_path) as zf:
        if zf.testzip() is not None:
            raise AssertionError(f'{batch}: corrupt ZIP member')
        zip_names = {n for n in zf.namelist() if not n.endswith('/')}
        expected_names = {p.relative_to(SHARED).as_posix() for p in files}
        if zip_names != expected_names:
            raise AssertionError(f'{batch}: ZIP file list differs from directory')
        for p in files:
            if zf.read(p.relative_to(SHARED).as_posix()) != p.read_bytes():
                raise AssertionError(f'{batch}: ZIP content differs at {p}')
    package_rows.append({
        'batch': batch, 'directory': str(shared_dir),
        'directoryBytes': sum(p.stat().st_size for p in files), 'directoryFiles': len(files),
        'zipPath': str(zip_path), 'zipBytes': zip_path.stat().st_size,
        'zipSha256': hashlib.sha256(zip_path.read_bytes()).hexdigest(),
        'checksummedFiles': checked,
        'commit': commit,
        'commitObjectPresentInCurrentClone': commit_present,
        'commitVerificationNote': (
            'git object verified in current clone' if commit_present else
            'commit recorded from delivery history/package references; object absent in this shallow clone; package bytes independently verified'
        )
    })

for sid, src in sources.items():
    if sid in seen:
        continue
    if sid not in EXCLUSIONS:
        raise SystemExit(f'unaccounted source {sid} {src["sourceName"]}')
    category, reason = EXCLUSIONS[sid]
    records.append({
        'sourceId': sid, 'sourceName': src['sourceName'], 'originalDecision': src['decision'],
        'status': 'EXCLUDED', 'itemId': '', 'productName': '', 'slot': '', 'batch': '', 'commit': '',
        'glbBytes': '', 'triangles': '', 'contentReview': '', 'reasonOrConversion': f'{category}：{reason}',
        'itemsJson': '', 'contactSheet': ''
    })

assert len(records) == 100
assert len(seen) + len(EXCLUSIONS) == 100
source_order = {sid: index for index, sid in enumerate(sources)}
records.sort(key=lambda row: source_order[row['sourceId']])
fields = ['sourceId','sourceName','originalDecision','status','itemId','productName','slot','batch','commit','glbBytes','triangles','contentReview','reasonOrConversion','itemsJson','contactSheet']
with (ROOT / 'xingya-100-ledger.csv').open('w', newline='', encoding='utf-8-sig') as f:
    w = csv.DictWriter(f, fieldnames=fields); w.writeheader(); w.writerows(records)
with (ROOT / 'package-manifest.json').open('w', encoding='utf-8') as f:
    json.dump({'generatedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'packages': package_rows}, f, ensure_ascii=False, indent=2)

made = [r for r in records if r['status'] == 'MADE']
excluded = [r for r in records if r['status'] == 'EXCLUDED']
slots = {}
for r in made: slots[r['slot']] = slots.get(r['slot'], 0) + 1
by_batch = {}
for r in made: by_batch[r['batch']] = by_batch.get(r['batch'], 0) + 1

rows_html = []
for r in records:
    cls = 'made' if r['status'] == 'MADE' else 'excluded'
    link = f'<a href="{html.escape(r["contactSheet"])}">联系表</a>' if r['contactSheet'] else ''
    spec_link = f'<a href="{html.escape(r["itemsJson"])}">items</a>' if r['itemsJson'] else ''
    rows_html.append(f'<tr class="{cls}" data-status="{r["status"]}" data-batch="{r["batch"]}" data-slot="{r["slot"]}"><td>{r["sourceId"]}</td><td>{html.escape(r["sourceName"])}</td><td>{r["originalDecision"]}</td><td>{"已制作" if r["status"]=="MADE" else "排除"}</td><td>{r["batch"]}</td><td>{r["slot"]}</td><td>{html.escape(r["productName"])}</td><td>{html.escape(str(r["glbBytes"]))}</td><td>{html.escape(str(r["triangles"]))}</td><td>{html.escape(r["reasonOrConversion"])}</td><td>{spec_link} {link}</td></tr>')
packages_html = ''.join(f'<tr><td>{p["batch"]}</td><td>{p["directoryBytes"]:,} B / {p["directoryFiles"]} files</td><td>{p["zipBytes"]:,} B</td><td><code>{p["zipSha256"]}</code></td><td><code>{p["commit"]}</code></td></tr>' for p in package_rows)
doc = f'''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>星芽 100 件藏品改配饰总台账</title><style>
body{{font:14px/1.55 system-ui,-apple-system,"Noto Sans CJK SC",sans-serif;margin:32px;color:#34352f;background:#f6f4ec}}h1{{font-size:28px}}h2{{margin-top:34px}}.cards{{display:flex;gap:12px;flex-wrap:wrap}}.card{{background:#fffdf7;padding:14px 18px;border-radius:12px;min-width:120px}}.card b{{font-size:24px;display:block}}input,select{{padding:9px;margin:12px 8px 12px 0;border:1px solid #cbc6b8;border-radius:8px;background:white}}table{{border-collapse:collapse;width:100%;background:#fffdf7}}th,td{{padding:9px 10px;border-bottom:1px solid #e7e2d6;vertical-align:top;text-align:left}}th{{position:sticky;top:0;background:#e9efdf;z-index:1}}tr.excluded{{color:#777165;background:#faf8f2}}code{{font-size:12px;word-break:break-all}}.note{{background:#fff4d8;padding:12px 16px;border-radius:10px;max-width:1100px}}a{{color:#38684b}}.wrap{{overflow:auto;max-height:72vh}}#count{{margin-left:8px;color:#6c665b}}</style>
<h1>星芽 100 件藏品改配饰总台账</h1><p>基于实际 items.json 汇总；同一原藏品 ID 只出现一次。未修改正式商品配置，未 push。</p>
<div class="cards"><div class="card"><b>100</b>原藏品</div><div class="card"><b>{len(made)}</b>已设计</div><div class="card"><b>{len(excluded)}</b>排除</div><div class="card"><b>{len(by_batch)}</b>交付批次</div></div>
<p>{' · '.join(f'{k} {v}' for k,v in sorted(slots.items()))}</p><p>{' · '.join(f'{k}: {v}件' for k,v in sorted(by_batch.items()))}</p>
<p class="note">国旗、历史纪念、官方主题、红色题材、文字/法条等内容审核项以各批 items.json 的 contentReview 为准；设计包不等于上架许可。组合规则是设计契约，未执行正式 resolver，也未完成所有发型/裤鞋/上衣/披风/骨骼动画的全量实测。</p>
<h2>共享盘包与 SHA256</h2><div class="wrap"><table><thead><tr><th>批次</th><th>目录</th><th>ZIP</th><th>ZIP SHA256</th><th>commit</th></tr></thead><tbody>{packages_html}</tbody></table></div>
<h2>逐件清单</h2><input id="q" placeholder="搜索 ID、名称、成品或原因"><select id="status"><option value="">全部状态</option><option value="MADE">已制作</option><option value="EXCLUDED">排除</option></select><select id="batch"><option value="">全部批次</option>{''.join(f'<option>{b}</option>' for b in BATCHES)}</select><span id="count"></span>
<div class="wrap"><table><thead><tr><th>原ID</th><th>原名</th><th>初筛</th><th>状态</th><th>批次</th><th>槽位</th><th>成品名</th><th>GLB B</th><th>面数</th><th>改造/排除原因</th><th>参数/图</th></tr></thead><tbody>{''.join(rows_html)}</tbody></table></div>
<script>const q=document.querySelector('#q'),s=document.querySelector('#status'),b=document.querySelector('#batch');const rows=[...document.querySelectorAll('tbody tr[data-status]')];function filter(){{let n=0;for(const r of rows){{const show=(!q.value||r.innerText.toLowerCase().includes(q.value.toLowerCase()))&&(!s.value||r.dataset.status===s.value)&&(!b.value||r.dataset.batch===b.value);r.hidden=!show;if(show)n++}}document.querySelector('#count').textContent=n+' 项'}}[q,s,b].forEach(x=>x.addEventListener('input',filter));filter()</script></html>'''
(ROOT / 'index.html').write_text(doc, encoding='utf-8')

md = ['# 星芽 100 件藏品改配饰总台账', '', f'- 原藏品：100；已设计：{len(made)}；排除：{len(excluded)}。', f'- 槽位：{slots}', f'- 批次：{by_batch}', '- 明细见 `xingya-100-ledger.csv`，可浏览筛选版见 `index.html`。', '- 每批商品联系表已复制到 `contact-sheets/`，总目录单独拷贝后仍可查看。', '', '## 已制作', '', '| 原ID | 原藏品 | 成品 | 槽位 | 批次 | commit |', '|---|---|---|---|---|---|']
for r in made:
    md.append(f'| {r["sourceId"]} | {r["sourceName"]} | {r["productName"]} (`{r["itemId"]}`) | {r["slot"]} | {r["batch"]} | `{r["commit"]}` |')
md += ['', '## 排除', '', '| 原ID | 原藏品 | 初筛 | 排除原因 |', '|---|---|---|---|']
for r in excluded:
    md.append(f'| {r["sourceId"]} | {r["sourceName"]} | {r["originalDecision"]} | {r["reasonOrConversion"]} |')
md += ['', '## 包路径与哈希', '', '| 批次 | 目录 | 目录大小/文件 | ZIP | ZIP大小 | SHA256 | commit |', '|---|---|---|---|---|---|---|']
for p in package_rows:
    commit_note = '' if p['commitObjectPresentInCurrentClone'] else '<br>⚠ 当前浅克隆无此对象；按交付记录/包内引用登记，包字节已验证。'
    md.append(f'| {p["batch"]} | `{p["directory"]}` | {p["directoryBytes"]} B / {p["directoryFiles"]} | `{p["zipPath"]}` | {p["zipBytes"]} B | `{p["zipSha256"]}` | `{p["commit"]}`{commit_note} |')
(ROOT / 'TOTAL-LEDGER.md').write_text('\n'.join(md) + '\n', encoding='utf-8')
print(f'ledger: {len(made)} made, {len(excluded)} excluded, {len(package_rows)} packages')
