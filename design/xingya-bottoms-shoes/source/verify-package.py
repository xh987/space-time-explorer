#!/usr/bin/env python3
"""Validate final GLBs, image dimensions and manifest consistency.
Run after build-manifest.py. Does not require Three.js.
"""
import hashlib
import json
import struct
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def sha256(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def glb_doc(path):
    raw = path.read_bytes()
    if raw[:4] != b'glTF':
        raise AssertionError(f'{path}: bad GLB magic')
    length = struct.unpack_from('<I', raw, 12)[0]
    return json.loads(raw[20:20 + length])


def main():
    manifest = json.loads((ROOT / 'items.json').read_text())
    errors = []
    results = []
    if len(manifest['items']) != 8:
        errors.append('manifest must contain 8 items')
    for item in manifest['items']:
        item_id = item['id']
        try:
            glb = ROOT / item['model']
            doc = glb_doc(glb)
            if len(doc.get('animations', [])) != 0 or len(doc.get('skins', [])) != 0:
                errors.append(f'{item_id}: unexpected animation/skin')
            root = doc['nodes'][doc['scenes'][0]['nodes'][0]]
            if any(k in root for k in ('matrix', 'translation', 'rotation', 'scale')):
                errors.append(f'{item_id}: root is not identity')
            triangles = 0
            for mesh in doc['meshes']:
                for prim in mesh['primitives']:
                    ai = prim.get('indices')
                    count = doc['accessors'][ai]['count'] if ai is not None else doc['accessors'][prim['attributes']['POSITION']]['count']
                    triangles += count / 3
            if triangles > 8000:
                errors.append(f'{item_id}: {triangles} triangles > 8000')
            if round(triangles) != item['geometry']['triangles']:
                errors.append(f'{item_id}: manifest triangle count stale')
            for key, expected_size in [('productPng176', (176, 176)), ('preview700', (700, 700))]:
                with Image.open(ROOT / item[key]) as im:
                    if im.size != expected_size:
                        errors.append(f'{item_id} {key}: {im.size}')
                    if key == 'productPng176':
                        if im.mode != 'RGBA' or im.getchannel('A').getbbox() is None:
                            errors.append(f'{item_id}: product is not non-empty RGBA')
            with Image.open(ROOT / item['thumbnailWebp176']) as im:
                if im.size != (176, 176):
                    errors.append(f'{item_id}: webp is not 176')
            for size in ('430', '375'):
                for group in ('tryonFull', 'tryonLower'):
                    with Image.open(ROOT / item[group][size]) as im:
                        if im.size != (int(size), int(size)):
                            errors.append(f'{item_id} {group} {size}: {im.size}')
            results.append({'id': item_id, 'triangles': round(triangles), 'status': 'pass'})
        except Exception as exc:
            errors.append(f'{item_id}: {type(exc).__name__}: {exc}')
    report = {
        'validatedAt': '2026-12-19',
        'scope': 'GLB parse/root/triangles, PNG/WebP dimensions, product alpha, manifest counts. Does not validate device rendering, animation or all outfit combinations.',
        'items': results,
        'errors': errors,
        'status': 'pass' if not errors else 'fail'
    }
    (ROOT / 'qa/validation-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'status': report['status'], 'items': len(results), 'errors': errors}, ensure_ascii=False, indent=2))
    if errors:
        sys.exit(1)


if __name__ == '__main__':
    main()
