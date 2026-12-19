#!/usr/bin/env python3
"""Validate final GLB budgets, images, manifest and asset hashes.

Also writes PACKAGE.json / FILELIST.tsv / SHA256SUMS when --seal is passed.
The seal excludes the three generated checksum/manifest files themselves to
avoid self-referential hashes; PACKAGE.json records every other payload file.
"""
import argparse
import hashlib
import json
import struct
import sys
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
EXCLUDED = {'PACKAGE.json', 'FILELIST.tsv', 'SHA256SUMS'}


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


def validate():
    manifest = json.loads((ROOT / 'items.json').read_text())
    errors, results = [], []
    if len(manifest['items']) != 18:
        errors.append('manifest must contain 18 items')
    counts = {}
    for item in manifest['items']:
        item_id = item['id']
        counts[item['slot']] = counts.get(item['slot'], 0) + 1
        try:
            if item['slot'] == 'top':
                if item['model'] is not None or item['independentMesh'] is not False or item['coatRole'] != 1:
                    errors.append(f'{item_id}: top must be coat-UV role 1 with model=null')
                for key in ('patternUv', 'colorCard'):
                    if not (ROOT / item[key]).is_file():
                        errors.append(f'{item_id}: missing {key} {item[key]}')
                with Image.open(ROOT / item['patternUv']) as im:
                    if im.size != (2048, 2048) or im.mode != 'RGBA':
                        errors.append(f'{item_id}: overlay must be 2048 RGBA, got {im.size}/{im.mode}')
            else:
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
                size = glb.stat().st_size
                if triangles > 8000:
                    errors.append(f'{item_id}: {triangles} triangles > 8000')
                if size > 1024 * 1024:
                    errors.append(f'{item_id}: {size} bytes > 1 MiB')
                if round(triangles) != item['geometry']['triangles'] or size != item['geometry']['bytes']:
                    errors.append(f'{item_id}: manifest geometry stale')
                if item['geometry']['textures'] != 0:
                    errors.append(f'{item_id}: expected no external/embedded texture dependency')
                results.append({'id': item_id, 'triangles': round(triangles), 'bytes': size, 'status': 'pass'})
            for key, expected_size in [('productPng176', (176, 176)), ('preview700', (700, 700))]:
                with Image.open(ROOT / item[key]) as im:
                    if im.size != expected_size:
                        errors.append(f'{item_id} {key}: {im.size} != {expected_size}')
                    if key == 'productPng176' and (im.mode != 'RGBA' or im.getchannel('A').getbbox() is None):
                        errors.append(f'{item_id}: product is not non-empty RGBA')
            with Image.open(ROOT / item['thumbnailWebp176']) as im:
                if im.size != (176, 176):
                    errors.append(f'{item_id}: webp is not 176')
            for size in ('430', '375'):
                with Image.open(ROOT / item['tryonFull'][size]) as im:
                    if im.size != (int(size), int(size)):
                        errors.append(f'{item_id} full {size}: {im.size}')
                if item['tryonLower']:
                    with Image.open(ROOT / item['tryonLower'][size]) as im:
                        if im.size != (int(size), int(size)):
                            errors.append(f'{item_id} lower {size}: {im.size}')
        except Exception as exc:
            errors.append(f'{item_id}: {type(exc).__name__}: {exc}')
    if counts != {'top': 6, 'bottom': 4, 'shoes': 4, 'back': 2, 'tool': 2}:
        errors.append(f'slot counts wrong: {counts}')
    if sha256(ROOT / 'uv/xingya-lower-mask.png') != manifest['source']['lowerMaskSha256']:
        errors.append('lower mask hash differs from manifest')
    report = {
        'validatedAt': datetime.now(timezone.utc).isoformat(),
        'scope': '18 manifest entries; 12 GLB parse/root/triangle/byte budgets; coat overlay/card paths; PNG/WebP dimensions and product alpha; mask hash. Does not validate app registration, device rendering, animation or every outfit combination.',
        'counts': counts,
        'glbs': results,
        'errors': errors,
        'status': 'pass' if not errors else 'fail',
    }
    (ROOT / 'qa/validation-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    return report


def seal():
    files = sorted(p for p in ROOT.rglob('*') if p.is_file() and p.relative_to(ROOT).as_posix() not in EXCLUDED and '__pycache__' not in p.parts and 'node_modules' not in p.parts)
    entries = []
    for path in files:
        rel = path.relative_to(ROOT).as_posix()
        entries.append({'path': rel, 'bytes': path.stat().st_size, 'sha256': sha256(path)})
    package = {
        'schema': 'xingya.design-package-seal/v1',
        'batch': 'xingya-apparel-body-b1',
        'createdAt': datetime.now(timezone.utc).isoformat(),
        'fileCountExcludingSealFiles': len(entries),
        'payloadBytes': sum(x['bytes'] for x in entries),
        'excludedFromHashList': ['SHA256SUMS'],
        'sealNote': 'PACKAGE.json and FILELIST.tsv are included in SHA256SUMS; only the sums file itself is excluded.',
        'files': entries,
    }
    package_path = ROOT / 'PACKAGE.json'
    filelist_path = ROOT / 'FILELIST.tsv'
    sums_path = ROOT / 'SHA256SUMS'
    package_path.write_text(json.dumps(package, ensure_ascii=False, indent=2) + '\n')
    package_entry = {'path': package_path.name, 'bytes': package_path.stat().st_size, 'sha256': sha256(package_path)}
    filelist_entries = [*entries, package_entry]
    filelist_path.write_text('path\tbytes\tsha256\n' + ''.join(f"{x['path']}\t{x['bytes']}\t{x['sha256']}\n" for x in filelist_entries))
    filelist_entry = {'path': filelist_path.name, 'bytes': filelist_path.stat().st_size, 'sha256': sha256(filelist_path)}
    sums_entries = [*filelist_entries, filelist_entry]
    sums_path.write_text(''.join(f"{x['sha256']}  {x['path']}\n" for x in sums_entries))
    package['checksummedFileCount'] = len(sums_entries)
    return package


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--seal', action='store_true')
    args = parser.parse_args()
    report = validate()
    print(json.dumps({'status': report['status'], 'counts': report['counts'], 'glbs': len(report['glbs']), 'errors': report['errors']}, ensure_ascii=False, indent=2))
    if report['errors']:
        sys.exit(1)
    if args.seal:
        package = seal()
        print(f"sealed {package['fileCountExcludingSealFiles']} files, {package['payloadBytes']} bytes payload")


if __name__ == '__main__':
    main()
