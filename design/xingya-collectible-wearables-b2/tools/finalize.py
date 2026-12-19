#!/usr/bin/env python3
"""Validate deliverables, write acceptance summary and SHA256SUMS."""
from pathlib import Path
from PIL import Image
import csv, hashlib, json, datetime

ROOT = Path(__file__).resolve().parents[1]
items_doc = json.loads((ROOT / 'items.json').read_text(encoding='utf-8'))
items = items_doc['items']
probe_path = ROOT / 'qa/intersection-probes.json'
probes = json.loads(probe_path.read_text(encoding='utf-8')) if probe_path.exists() else {'results': []}
probe_by_id = {row['id']: row for row in probes.get('results', [])}
rows = list(csv.DictReader((ROOT / 'candidates/screening.csv').open(encoding='utf-8-sig')))
assert len(rows) == 100, len(rows)
assert len(items) == 12
assert sum(row['decision'] == 'FIRST_12' for row in rows) == 12

summary = []
for item in items:
    iid = item['id']
    model = ROOT / item['assets']['model']
    data = model.read_bytes()
    assert data[:4] == b'glTF' and len(data) < 1048576
    json_len = int.from_bytes(data[12:16], 'little')
    gltf = json.loads(data[20:20 + json_len])
    assert gltf.get('meshes') and gltf.get('nodes')
    assert hashlib.sha256(data).hexdigest() == item['validation']['glbSha256']
    thumb = Image.open(ROOT / item['assets']['thumbnail176'])
    assert thumb.size == (176, 176) and thumb.mode == 'RGBA'
    assert thumb.getchannel('A').getextrema()[0] == 0
    for size in (430, 375):
        assert Image.open(ROOT / item['assets'][f'tryOn{size}']).size == (size, size)
    if item['validation']['avatarSizes']:
        for size in (36, 48, 64):
            avatar = Image.open(ROOT / item['assets'][f'avatar{size}'])
            assert avatar.size == (size, size)
            assert Image.open(ROOT / item['assets'][f'avatar{size}@2x']).size == (size * 2, size * 2)
    probe = probe_by_id.get(iid, {}).get('probe')
    summary.append({
        'id': iid,
        'sourceId': item['source']['id'],
        'slot': item['slot'],
        'glbBytes': len(data),
        'triangles': item['validation']['triangles'],
        'under1MiB': True,
        'thumbnail176Alpha': True,
        'tryOn430': True,
        'tryOn375': True,
        'avatar36_48_64': bool(item['validation']['avatarSizes']),
        'headSafetyZone': item['validation']['quizSafe'],
        'hero327Safety': item['validation']['hero327Safe'],
        'visualReview': 'pass-static-base-hood-front-quarter-side-back-for-back-tool',
        'fitStatus': 'conditional-static-pass',
        'dynamicOrAlternateHairTested': False,
        'sampledBodyIntersection': {
            'method': probe['method'] if probe else 'not-run-in-final-rebuild',
            'sourceInsideSamples': probe['sourceInside'] if probe else None,
            'sourceSampled': probe['sourceSampled'] if probe else None,
            'connectorInsideSamples': probe['connectorInside'] if probe else None,
            'connectorSampled': probe['connectorSampled'] if probe else None,
            'interpretation': 'Ray parity can count closed hood/hair volumes and intentional hidden connector seating. Counts are risk indices, not proof of visible mesh penetration. Review named rows and screenshots; runtime/alternate-outfit regression remains required.'
        },
        'residualRisk': item['knownRisks']
    })

report = {
    'schema': 'xingya-wearable-acceptance/v1',
    'generatedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'scope': 'Static design deliverable validation on v1 normalized base with default yellow hood/coat. Not production integration.',
    'sourceScreening': {'rows': 100, 'FIRST_12': 12, 'NEXT': sum(r['decision'] == 'NEXT' for r in rows), 'HOLD': sum(r['decision'] == 'HOLD' for r in rows), 'REJECT': sum(r['decision'] == 'REJECT' for r in rows)},
    'counts': {'items': 12, 'glb': 12, 'transparent176Webp': 12, 'tryOn430': 12, 'tryOn375': 12, 'avatarPng': 54},
    'maxGlbBytes': max(row['glbBytes'] for row in summary),
    'notClaimed': [
        'No full triangle-level continuous collision proof.',
        'No skeletal animation, hand articulation, alternate hairstyle, glasses/hat/cape combination or mobile runtime test.',
        'No formal catalog, price, unlock, mutex or commerce registration.',
        'Current repository PartnerAvatar is the 2D layered implementation; these 3D images are design/harness renders, not screenshots of that Vue component.'
    ],
    'items': summary
}
(ROOT / 'qa/acceptance.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

# Hash all delivery files except transient dependencies and the checksum itself.
files = sorted(p for p in ROOT.rglob('*') if p.is_file() and 'node_modules' not in p.parts and 'dist' not in p.parts and p.name != 'SHA256SUMS.txt')
lines = []
for path in files:
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    lines.append(f'{digest}  {path.relative_to(ROOT).as_posix()}')
(ROOT / 'SHA256SUMS.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(json.dumps(report['counts'], ensure_ascii=False))
print('screening', report['sourceScreening'])
print('max GLB', report['maxGlbBytes'])
print('hashed files', len(files))
