#!/usr/bin/env python3
"""Build items.json and parameters/fit-parameters.csv for the 18-item batch."""
import csv
import hashlib
import json
import struct
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE_COMMIT = '1ad29bc8724160ce22e636781daed32e915aa9b3'
REFERENCE_COMMIT = 'e13d8dde931fceaf268a45892a75245b39d9803c'
EXISTING_BACK = [
    'history-scrollpack', 'geography-backpack', 'morality-satchel',
    'biology-leafpack', 'chemistry-flaskpack',
]
EXISTING_TOOL = [
    'history-scroll', 'geography-compass', 'morality-book',
    'biology-lens', 'chemistry-flask', 'b6-tool-pencil',
]
ANCHORS = {
    'b7-back-orbit-pack': [0, 2.23, -0.585],
    'b7-back-cloud-cape': [0, 2.61, -0.535],
    'b7-tool-star-chart': [0.735, 1.155, 0.405],
    'b7-tool-field-lens': [0.735, 1.185, 0.405],
}
ROTATIONS = {
    'b7-tool-star-chart': [-0.10, -0.30, -0.12],
    'b7-tool-field-lens': [-0.28, 0.10, -0.20],
}


def sha256(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def glb_info(path):
    raw = path.read_bytes()
    if raw[:4] != b'glTF':
        raise ValueError(f'{path}: bad GLB magic')
    length = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20 + length])
    triangles = vertices = 0
    for mesh in doc.get('meshes', []):
        for prim in mesh['primitives']:
            if 'indices' in prim:
                triangles += doc['accessors'][prim['indices']]['count'] / 3
            else:
                triangles += doc['accessors'][prim['attributes']['POSITION']]['count'] / 3
            vertices += doc['accessors'][prim['attributes']['POSITION']]['count']
    root = doc['nodes'][doc['scenes'][0]['nodes'][0]]
    identity = not any(k in root for k in ('matrix', 'translation', 'rotation', 'scale'))
    return {
        'triangles': round(triangles),
        'vertices': vertices,
        'bytes': path.stat().st_size,
        'sha256': sha256(path),
        'rootNode': root.get('name'),
        'rootTransform': 'identity' if identity else 'see GLB node',
        'textures': len(doc.get('images', [])),
        'externalBufferViews': sum(1 for view in doc.get('bufferViews', []) if 'buffer' not in view),
        'animations': len(doc.get('animations', [])),
        'skins': len(doc.get('skins', [])),
    }


def main():
    specs = json.loads(subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import {ITEM_SPECS} from './source/catalog.mjs'; console.log(JSON.stringify(ITEM_SPECS))"
    ], cwd=ROOT, text=True))
    geometry = {x['id']: x for x in json.loads((ROOT / 'qa/geometry-report.json').read_text())['items']}
    items = []
    for spec in specs:
        item_id, slot = spec['id'], spec['slot']
        is_top = slot == 'top'
        info = None if is_top else glb_info(ROOT / 'models' / f'{item_id}.glb')
        bounds = None if is_top else geometry[item_id]['bounds']
        anchor = ANCHORS.get(item_id, [0, 0, 0])
        rotation = ROTATIONS.get(item_id, [0, 0, 0])
        same_slot_existing = EXISTING_BACK if slot == 'back' else EXISTING_TOOL if slot == 'tool' else []
        same_slot_new = [x['id'] for x in specs if x['slot'] == slot and x['id'] != item_id]
        item = {
            'id': item_id,
            'name': spec['name'],
            'slot': slot,
            'renderMethod': spec['renderMethod'] if is_top else 'independent-glb',
            'legacyFormalId': spec['legacy'],
            'price': spec['price'],
            'priceStatus': spec['priceStatus'],
            'productPng176': f'products/{item_id}-176.png',
            'thumbnailWebp176': f'thumbnails/{item_id}.webp',
            'preview700': f'previews/{item_id}-quarter-700.png',
            'tryonFull': {str(size): f'tryon/full/{item_id}-quarter-{size}.png' for size in (430, 375)},
            'tryonLower': {str(size): f'tryon/lower/{item_id}-quarter-{size}.png' for size in (430, 375)} if slot in ('bottom', 'shoes') else None,
            'qaViews': None if is_top else {view: f'qa/views/{item_id}-{view}.png' for view in ('front', 'side', 'back')},
            'transform': {
                'position': [0, 0, 0], 'rotationEulerXYZ': [0, 0, 0], 'scale': [1, 1, 1],
                'applyTransformAgain': False,
                'note': 'GLB root identity. Internal named anchor group listed separately for back/tool; do not move root.',
            },
            'internalAnchor': {
                'name': 'back-anchor' if slot == 'back' else 'right-hand-anchor' if slot == 'tool' else None,
                'position': anchor,
                'rotationEulerXYZ': rotation,
                'units': 'normalized-v1-root',
                'note': 'Informational as exported. The transform already exists inside the GLB; do not apply it a second time.',
            },
            'fit': {
                'units': 'normalized-v1-root',
                'boundsMin': [round(x, 5) for x in bounds['min']] if bounds else None,
                'boundsMax': [round(x, 5) for x in bounds['max']] if bounds else None,
                'waistY': 0.944 if slot == 'bottom' else None,
                'hemY': round(bounds['min'][1], 4) if slot == 'bottom' else None,
                'soleBottomY': round(bounds['min'][1], 4) if slot == 'shoes' else None,
                'legCenterX': 0.285 if slot == 'bottom' else None,
                'footCenterX': 0.320 if slot == 'shoes' else None,
                'backAnchorY': anchor[1] if slot == 'back' else None,
                'handAnchor': anchor if slot == 'tool' else None,
                'notes': spec['hook'],
            },
            'baseRecolor': spec.get('baseRecolor'),
            'exposeThighs': spec.get('exposeThighs', False),
            'coversBootShaft': spec.get('coversBootShaft', False),
            'bootRegionWithShorts': spec.get('bootRegionWithShorts'),
            'palette': spec.get('palette'),
            'geometry': info,
            'mutualExclusion': {
                'sameSlot': 'replace; never render two visible items from this slot',
                'excludesNewDesignIds': same_slot_new,
                'excludesReferenceRuntimeIds': same_slot_existing,
                'topBottomShoes': 'top, bottom and shoes are independent and may coexist',
                'backAndTool': 'back and tool are different slots and may coexist',
            },
            'status': 'static-v1-design-candidate; runtime registration, device and animation QA pending',
            'knownLimits': [
                'v1 has no skeleton; GLBs follow the avatar root only',
                'right-hand items are fixed to the measured hand pose, not finger-grip animation',
                'not validated with every existing top/back/tool or future animation',
                'UV motif seams need on-device close-up review after integration',
            ],
        }
        if is_top:
            item.update({
                'model': None,
                'independentMesh': False,
                'coatRole': 1,
                'coatColor': spec['coatColor'],
                'patternColor': spec['patternColor'],
                'motif': spec['motif'],
                'patternUv': spec['pattern'],
                'colorCard': spec['colorCard'],
                'knownLimits': [
                    'Texture design only; there is no independent top GLB in this batch',
                    'Role 1 coat composition must preserve skin, hair, white buttons and yellow seams',
                    'Long coats/dresses or future independent tops require a separate layer policy',
                    'UV motif seams need on-device close-up review after integration',
                ],
            })
        else:
            item['model'] = f'models/{item_id}.glb'
        items.append(item)

    mask_path = ROOT / 'uv/xingya-lower-mask.png'
    doc = {
        'schema': 'xingya.apparel-body-integration-package/v1',
        'exportedAt': datetime.now(timezone.utc).isoformat(),
        'source': {
            'repository': 'space-time-explorer',
            'designBranch': 'design/xingya-apparel-body-b1',
            'baseCommit': BASE_COMMIT,
            'referenceRuntimeBranch': 'origin/feat/xingya-beta8',
            'referenceRuntimeCommit': REFERENCE_COMMIT,
            'baseGlbSha256': 'c12e55bef08da55bd2fdd1103353551428619338b34cd3db4887582f26e9dd51',
            'originalMaskSha256': 'ab3e2dc808cc9492d111b19c8282f1f330b0b73fd9b06bd96d1d308e216ab2f8',
            'lowerMaskSha256': sha256(mask_path),
            'previousBatchDependency': 'design/xingya-bottoms-shoes @ 1ad29bc; only for rendering and combination tests, not counted in 18',
        },
        'status': 'Design handoff only. No formal catalog, price, ownership, payment, base-GLB or production-config changes. No push.',
        'coordinateSystem': {
            'units': 'normalized v1 avatar units; feet approximately y=0',
            'axes': '+Y up, +Z face, +X character-left, right-handed',
            'root': 'identity named root; geometry already in v1 root coordinates; do not reapply zero root transform',
            'uvOrientation': 'Reference GLTFLoader r160 + ImageBitmap/Canvas uses measured CPU row=V*height for diffuse, mask and overlay. Generators use that same convention; do not flip only one texture. Other loaders must be regression-tested for orientation.',
        },
        'contents': {'items': 18, 'topsCoatUv': 6, 'bottoms': 4, 'shoes': 4, 'backs': 2, 'tools': 2, 'independentGlbs': 12},
        'combinationRules': {
            'maskPartIds': {'coat': 1, 'pants': 2, 'boots': 3, 'iris': 4},
            'compositionOrder': ['clone original diffuse', 'recolor current top', 'apply coat accent overlay', 'paint lower regions last', 'assign canvas map to every material slot and set needsUpdate'],
            'longPantsAndLowShoes': {'pants': 'current pants color', 'boots': 'continue current pants color'},
            'longPantsAndBoots': {'pants': 'current pants color', 'boots': 'shoe/boot color when coversBootShaft=true'},
            'shortsAndLowShoes': {'pants': 'skin #f0c3a7', 'boots': 'sock or shoe-specific region color'},
            'shortsAndBoots': {'pants': 'skin #f0c3a7', 'boots': 'shoe/boot color'},
            'requiredVisualCases': ['b7-bottom-star-shorts + shoe-sneaker', 'bot-pants + shoe-sneaker', 'b7-bottom-wide-denim + shoe-sneaker', 'b7-bottom-side-track + b7-shoe-high-canvas', 'b7-bottom-star-shorts + b7-shoe-trail'],
            'note': 'The supplemental mask is a design candidate; regression-test all existing coat/top islands before production adoption.',
        },
        'slotPolicy': {
            'top': 'coat-uv role 1; same-slot replacement; no independent top mesh',
            'bottom': 'same-slot replacement; coexists with shoes/top/back/tool',
            'shoes': 'same-slot replacement; coexists with bottom/top/back/tool',
            'back': 'same-slot replacement with all existing back items; coexists with tool',
            'tool': 'same-slot replacement with all existing hand items; coexists with back',
            'cacheSlots': ['top', 'bottom', 'shoes', 'back', 'tool'],
        },
        'items': items,
    }
    (ROOT / 'items.json').write_text(json.dumps(doc, ensure_ascii=False, indent=2) + '\n')

    with (ROOT / 'parameters/fit-parameters.csv').open('w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['id', 'slot', 'renderMethod', 'rootPosX', 'rootPosY', 'rootPosZ', 'rootRotX', 'rootRotY', 'rootRotZ', 'rootScale', 'anchorName', 'anchorPosX', 'anchorPosY', 'anchorPosZ', 'anchorRotX', 'anchorRotY', 'anchorRotZ', 'boundsMinY', 'boundsMaxY', 'waistY', 'hemOrSoleY', 'legOrFootCenterX', 'triangles', 'bytes'])
        for item in items:
            fit, anchor = item['fit'], item['internalAnchor']
            rot = ROTATIONS.get(item['id'], [0, 0, 0])
            center = fit['legCenterX'] if item['slot'] == 'bottom' else fit['footCenterX'] if item['slot'] == 'shoes' else ''
            writer.writerow([
                item['id'], item['slot'], item['renderMethod'], 0, 0, 0, 0, 0, 0, 1,
                anchor['name'] or '', *anchor['position'], *rot,
                fit['boundsMin'][1] if fit['boundsMin'] else '', fit['boundsMax'][1] if fit['boundsMax'] else '',
                fit['waistY'] or '', fit['hemY'] if fit['hemY'] is not None else fit['soleBottomY'] or '',
                center or '', item['geometry']['triangles'] if item['geometry'] else '', item['geometry']['bytes'] if item['geometry'] else '',
            ])
    combinations = {
        'schema': 'xingya.apparel-combination-rules/v1',
        'mask': {'pants': 2, 'boots': 3, 'topRole': 1},
        'order': ['original diffuse copy', 'current coat recolor', 'coat pattern', 'lower regions last'],
        'rules': [
            {'bottomLength': 'shorts', 'shoeShaft': 'low', 'pants2': '#f0c3a7 skin', 'boots3': 'shoe.bootRegionWithShorts or #f3ecd9 socks', 'newExamples': ['b7-bottom-star-shorts + shoe-sneaker', 'b7-bottom-star-shorts + b7-shoe-mary-jane', 'b7-bottom-star-shorts + b7-shoe-loafer']},
            {'bottomLength': 'shorts', 'shoeShaft': 'covering', 'pants2': '#f0c3a7 skin', 'boots3': 'shoe.baseRecolor.boots', 'newExamples': ['b7-bottom-star-shorts + b7-shoe-high-canvas', 'b7-bottom-star-shorts + b7-shoe-trail']},
            {'bottomLength': 'long', 'shoeShaft': 'low', 'pants2': 'bottom.baseRecolor.pants', 'boots3': 'same as pants2', 'newExamples': ['b7-bottom-wide-denim + shoe-sneaker', 'b7-bottom-side-track + b7-shoe-mary-jane', 'b7-bottom-corduroy + b7-shoe-loafer', 'b7-bottom-winter-cargo + shoe-sneaker']},
            {'bottomLength': 'long', 'shoeShaft': 'covering', 'pants2': 'bottom.baseRecolor.pants', 'boots3': 'shoe.baseRecolor.boots', 'newExamples': ['b7-bottom-side-track + b7-shoe-high-canvas', 'b7-bottom-winter-cargo + b7-shoe-trail']},
        ],
        'exclusive': {
            'back': ['all existing back IDs', *[x['id'] for x in specs if x['slot'] == 'back']],
            'tool': ['all existing hand IDs', *[x['id'] for x in specs if x['slot'] == 'tool']],
            'note': 'Only one item per slot. Replacing must unload previous scene. Back/tool may coexist with each other and with top/bottom/shoes.'
        },
        'verifiedBy': 'source/lower-layers.test.mjs + source/outfit-slots.mjs; rendered spot checks are listed in qa/capture-report.json',
    }
    (ROOT / 'combinations.json').write_text(json.dumps(combinations, ensure_ascii=False, indent=2) + '\n')
    print(f'wrote items.json ({len(items)} items), combinations.json and parameters/fit-parameters.csv')


if __name__ == '__main__':
    main()
