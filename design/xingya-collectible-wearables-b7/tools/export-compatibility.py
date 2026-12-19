#!/usr/bin/env python3
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
p = ROOT / 'compatibility-rules.json'
d = json.loads(p.read_text())
d.pop('b3ItemRules', None)
d.pop('b4ContentGate', None)
d['schema'] = 'xingya-collectible-wearables-compatibility/v7'
d['batch'] = 'xingya-collectible-wearables-b7'
d['runtimeBaseline']['warning'] = 'b7 3D GLBs are design/harness renders, not current 2D PartnerAvatar screenshots.'
d['newSlots']['hairClip']['sameSlot'] = 'replace among all b2/b3/b4/b6/b7 hairClip items'
d['newSlots']['hairClip']['currentB7Notes'] = 'Five b7 clips use the left/right hair anchors. Covering hoods and full-coverage helmets suppress them; ordinary headwear requires per-ID depth review. No hairstyle or hairColor ownership changes.'
d['newSlots']['tool']['sameSlot'] = 'replace all b2/b3/b4/b6 tools; b7 adds no tool'
d['matrix'] = [
  {'with': 'b7 five hairClip + two headwear + three back', 'headwear': 'b7 camel/frog and all existing headwear same-slot replace; hideSprout=true for both b7 hats', 'hairClip': 'all clips same-slot replace across b2/b3/b4/b6/b7; independent from hairstyle', 'ear': 'coexist except helm-diver and documented coverage exceptions; no new b7 ear', 'mask': 'R1 glasses removal remains; no new b7 mask', 'back': 'three b7 backs replace all existing/b2/b3/b4/b6 backs; straps and outfitZ require regression', 'tool': 'independent; no new b7 tool'},
  {'with': 'all ordinary headwear and covering hoods/helmets', 'headwear': 'same-slot replacement; b7 hats hideSprout', 'hairClip': 'coexist except covering hood/helmet suppression and per-ID depth exceptions', 'ear': 'unchanged legacy rules', 'mask': 'R1 remains; helm-diver suppression unchanged', 'back': 'independent', 'tool': 'independent'},
  {'with': '8 hair colors + 9 hairstyles', 'headwear': 'visibility-only hide Sprout; ownership retained', 'hairClip': 'does not replace hair or hairColor; actual hairstyle depth needs QA', 'ear': 'independent; long hair may occlude hooks', 'mask': 'independent', 'back': 'back hair may need depth order', 'tool': 'independent'},
  {'with': 'all glasses/masks/ear items', 'headwear': 'helm-diver rules unchanged', 'hairClip': 'coexist away from eyes except coverage exceptions', 'ear': 'same-slot replacement for ears; no b7 ear', 'mask': 'R1 unequips glasses for any mask; R2 only for declared full coverage', 'back': 'independent', 'tool': 'independent'},
  {'with': '4 existing back + all earlier batch backs', 'headwear': 'independent', 'hairClip': 'independent', 'ear': 'independent', 'mask': 'independent', 'back': 'same-slot replace across all batches; b7 straps/default coat checked only', 'tool': 'independent'},
  {'with': '4 bottom + 4 shoes + b6 badge/iris', 'headwear': 'independent', 'hairClip': 'independent', 'ear': 'independent', 'mask': 'iris rules unchanged', 'back': 'outfitZ/top/cape review still required', 'tool': 'independent'}
]
d['b7ItemRules'] = [
  {'ids': ['cw7-clip-may-fourth', 'cw7-clip-class-scroll', 'cw7-clip-insect', 'cw7-clip-bronze-ding', 'cw7-clip-balance'], 'slot': 'hairClip', 'hideSprout': False, 'clearSlotsOnWear': [], 'suppressVisualSlots': [], 'notes': 'Same-slot replace all clips. No hair ownership change. Hide under covering hoods/full helmets; no automatic restoration of cleared gear.'},
  {'ids': ['cw7-hat-camel', 'cw7-hat-frog'], 'slot': 'headwear', 'hideSprout': True, 'clearSlotsOnWear': [], 'suppressVisualSlots': [], 'notes': 'Same-slot replace all headwear. Static prone hat seat; alternate hairstyles and enclosing hoods need regression.'},
  {'ids': ['cw7-back-bamboo-roll', 'cw7-back-civil-code-scroll', 'cw7-back-folded-carpet'], 'slot': 'back', 'clearSlotsOnWear': [], 'notes': 'Same-slot replace all backs. Fixed straps and pad; capes/tops/long hair and outfitZ require runtime regression.'}
]
d['representativeEvidence'] = [
  {'file': 'qa/screenshots-final.jpg', 'result': 'static-default-base-only', 'proves': 'Single-slot b7 front/quarter/side appearance; does not execute the production resolver.'},
  {'file': 'qa/avatars-final.jpg', 'result': 'static-default-hood-only', 'proves': 'Five clips and two hats at avatar sizes with hideSprout applied; not a hairstyle/helmet matrix.'},
  {'file': 'qa/back-contact-final.jpg', 'result': 'static-default-coat-back-view-only', 'proves': 'Three backs stay on the back with visible straps; same-slot replacement is a design contract, not an executed equip test.'}
]
d['notActuallyRendered'] = ['all alternate hairstyles and hair-color filters', '4 bottom and 4 shoe models', 'all legacy accessories/glasses/masks', 'all capes and alternate tops', 'skeletal poses and mobile runtime', 'production resolver state transitions']
d['b7ContentGate'] = {
  'cw7-clip-may-fourth': 'Preserve original visible historical print and red star; do not add/rewrite text. Content/compliance review before publication; suggested price 0 until approval.',
  'cw7-clip-class-scroll': 'Original class-convention title only; no added clauses/signatures. Civic/school-theme review before publish.',
  'cw7-back-civil-code-scroll': 'Original civil-code title and existing scales only; no added legal text or claims. Legal/civic content review before publish.',
  'cw7-back-bamboo-roll': 'No new, copied or interpreted bamboo text; decorative rolled strips only.',
  'cw7-clip-bronze-ding': 'No inscription or ritual-function claim; historical-theme review.'
}
p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + '\n')
print('compatibility v7 written; legacy groups', len(d['legacySets']))
