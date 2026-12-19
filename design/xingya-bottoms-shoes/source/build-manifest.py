#!/usr/bin/env python3
"""Build items.json and fit-parameters.csv from shipped GLBs and catalog.mjs data.
Catalog data is duplicated as JSON input through a tiny Node dump to avoid a JS parser dependency.
"""
import csv
import json
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def glb_info(path):
    raw = path.read_bytes()
    length = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20 + length])
    triangles = 0
    vertices = 0
    for mesh in doc.get('meshes', []):
        for prim in mesh['primitives']:
            if 'indices' in prim:
                triangles += doc['accessors'][prim['indices']]['count'] / 3
            else:
                triangles += doc['accessors'][prim['attributes']['POSITION']]['count'] / 3
            vertices += doc['accessors'][prim['attributes']['POSITION']]['count']
    root_index = doc['scenes'][0]['nodes'][0]
    root = doc['nodes'][root_index]
    identity = not any(k in root for k in ('matrix', 'translation', 'rotation', 'scale'))
    return {
        'triangles': round(triangles),
        'vertices': vertices,
        'rootNode': root.get('name'),
        'rootTransform': 'identity' if identity else 'see GLB node',
        'textures': len(doc.get('images', [])),
        'animations': len(doc.get('animations', [])),
        'skins': len(doc.get('skins', []))
    }


def main():
    specs = json.loads(subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import {ITEM_SPECS} from './source/catalog.mjs'; console.log(JSON.stringify(ITEM_SPECS))"
    ], cwd=ROOT, text=True))
    geometry = {x['id']: x for x in json.loads((ROOT / 'qa/geometry-report.json').read_text())['items']}
    items = []
    for spec in specs:
        item_id = spec['id']
        info = glb_info(ROOT / 'models' / f'{item_id}.glb')
        bounds = geometry[item_id]['bounds']
        is_bottom = spec['slot'] == 'bottom'
        items.append({
            'id': item_id,
            'name': spec['name'],
            'slot': spec['slot'],
            'anchor': 'normalized-v1-avatar-root',
            'legacyFormalId': spec['legacy'],
            'sourceId': spec.get('sourceId', item_id),
            'price': spec['price'],
            'priceStatus': spec['priceStatus'],
            'model': f'models/{item_id}.glb',
            'productPng176': f'products/{item_id}-176.png',
            'thumbnailWebp176': f'thumbnails/{item_id}.webp',
            'preview700': f'previews/{item_id}-quarter-700.png',
            'tryonFull': {str(size): f'tryon/full/{item_id}-quarter-{size}.png' for size in (430, 375)},
            'tryonLower': {str(size): f'tryon/lower/{item_id}-quarter-{size}.png' for size in (430, 375)},
            'transform': {'position': [0, 0, 0], 'rotationEulerXYZ': [0, 0, 0], 'scale': [1, 1, 1], 'applyTransformAgain': False},
            'fit': {
                'units': 'normalized-v1-root',
                'boundsMin': [round(x, 5) for x in bounds['min']],
                'boundsMax': [round(x, 5) for x in bounds['max']],
                'waistY': 0.944 if is_bottom else None,
                'hemY': (0.657 if item_id == 'b7-bottom-star-shorts' else 0.315) if is_bottom else None,
                'soleBottomY': None if is_bottom else round(bounds['min'][1], 4),
                'legCenterX': 0.285,
                'footCenterX': 0.320,
                'footForwardZ': 0.565,
                'notes': spec['hook']
            },
            'baseRecolor': spec.get('baseRecolor'),
            'exposeThighs': spec.get('exposeThighs', False),
            'coversBootShaft': spec.get('coversBootShaft', False),
            'bootRegionWithShorts': spec.get('bootRegionWithShorts'),
            'palette': spec['palette'],
            'geometry': info,
            'mutualExclusion': {'sameSlot': True, 'bottomShoes': 'independent; both may coexist'},
            'renderOrderHint': 'opaque accessory after base/top; bare-leg shell polygonOffset -2; no transparency sorting required',
            'status': 'static-v1-design-candidate; runtime registration and device/animation QA pending',
            'knownLimits': ['v1 has no skeleton; item follows avatar root only', 'all tops, hairstyles, walking and expressions require integration QA']
        })
    doc = {
        'schema': 'xingya.bottoms-shoes-integration-package/v1',
        'exportedAt': '2026-12-19',
        'source': {
            'repository': 'space-time-explorer',
            'designBranch': 'design/xingya-bottoms-shoes',
            'baseCommit': '4a546c7',
            'referenceRuntimeBranch': 'origin/feat/xingya-beta8 @ e13d8dd',
            'legacyPriceSource': 'src/utils/partnerItems.js @ 4a546c7',
            'baseGlbSha256': 'c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51',
            'originalMaskSha256': 'ab3e2dc808cc9492d111b19c8282f1f330b0b73fd9b06bd96d1d308e216ab2f8'
        },
        'status': 'Design handoff only. No formal catalog, price, ownership, payment, hair-color or base-GLB changes.',
        'coordinateSystem': {
            'units': 'normalized v1 avatar units; feet y=0',
            'axes': '+Y up, +Z face, +X character-left, right-handed',
            'root': 'identity named root; geometry already in v1 root coordinates; do not reapply transform'
        },
        'contents': {'items': 8, 'bottoms': 4, 'shoes': 4, 'legacyFormalIds': 5, 'newDesignIds': 3},
        'uv': {
            'originalMask': 'not modified; supplied as source reference in docs only',
            'supplementMask': 'uv/xingya-lower-mask.png',
            'partIds': {'coat': 1, 'pants': 2, 'boots': 3, 'iris': 4},
            'note': 'Supplement reclassifies measured lower-body triangles and original blue/red mislabeled pixels; yellow coat pixels are protected. Validate against all current tops before production adoption.'
        },
        'avatarImages': 'No head-only 36/48/64 avatars: pants/shoes are unrecognizable in circular head crop. Full-avatar cache keys must include bottom and shoes.',
        'batchAdvice': {
            'batch1': '4 bottoms + 4 shoes in this package',
            'batch2': ['skirt / overall shorts', 'subject-themed lower hems only after top z audit', 'two everyday shoe colors after telemetry'],
            'later': ['dresses require top/bottom conflict policy', 'animation/socket follow if v1 motion is introduced'],
            'doNotStart': 'hair color pending development conclusion'
        },
        'items': items
    }
    (ROOT / 'items.json').write_text(json.dumps(doc, ensure_ascii=False, indent=2) + '\n')

    with (ROOT / 'parameters/fit-parameters.csv').open('w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['id', 'slot', 'anchor', 'posX', 'posY', 'posZ', 'rotX', 'rotY', 'rotZ', 'scaleX', 'scaleY', 'scaleZ', 'boundsMinY', 'boundsMaxY', 'waistY', 'hemOrSoleY', 'legOrFootCenterX', 'triangles'])
        for item in items:
            fit = item['fit']
            writer.writerow([item['id'], item['slot'], 'root', 0, 0, 0, 0, 0, 0, 1, 1, 1, fit['boundsMin'][1], fit['boundsMax'][1], fit['waistY'] or '', fit['hemY'] or fit['soleBottomY'], fit['legCenterX'] if item['slot'] == 'bottom' else fit['footCenterX'], item['geometry']['triangles']])
    print('wrote items.json and parameters/fit-parameters.csv')


if __name__ == '__main__':
    main()
