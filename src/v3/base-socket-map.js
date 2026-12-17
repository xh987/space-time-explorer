// 由 design/xingya-base-v2/build-socket-map.cjs 生成，请勿手改。
export default {
  "schema": "xingya.base-socket-map/v2-draft",
  "status": "blocked-by-source-mesh; no nodes or bones were written to xingya-base.glb",
  "coordinateSystem": {
    "units": "model-unit; not asserted as meter",
    "root": "feet center y=0",
    "forward": "+Z",
    "up": "+Y",
    "characterLeft": "+X",
    "handedness": "right-handed three.js",
    "rotation": "Euler XYZ radians; all bind rotations identity",
    "scale": "socket nodes must remain [1,1,1]; item scale belongs to item root",
    "worldPosition": "reference in normalized-avatar root at height 4.15; not parent-local",
    "localPosition": "translation relative to virtual parent in bind pose",
    "nominalLandmarks": {
      "pupilY": 3.1,
      "shoulderY": 2.7,
      "hoodTopNominalY": 4.09,
      "glbMeshTopAfterCurrentNormalizationY": 4.15
    },
    "discrepancy": "handoff hood top 4.09 and current GLB mesh max 4.15 differ by 0.06; source owner must confirm measurement landmark/version."
  },
  "parentRules": {
    "head/face/hat/hair/sprout/ears/glasses/mouth": "head; facial surface anchors may be direct head-mesh measurements but runtime representation is an empty node",
    "chest/back/necklace/shoulders": "spine/chest or chest surface; never parent accessories to geometry vertices",
    "arm chain": "shoulder -> upperArm -> elbow -> wrist -> hand -> ring/handheld",
    "leg chain": "hip -> thigh -> knee -> ankle -> foot",
    "back chain": "chest -> back -> backpack/cape",
    "v1": "all sockets may be baked as root-space empty transforms only for the current static pose; do not claim skeletal following"
  },
  "mutexRules": {
    "eyewear": "glasses and full-face masks must resolve one visible face-wear layer; mask hidesGlasses declaration alone is insufficient",
    "back-accessory": "backpack and cape share back space; default one unless explicit layering approval",
    "headwear": "hat and hood/hair visibility must be resolved per item; sprout is independent and never hidden implicitly by hat socket",
    "handheld": "one item per hand; ring and handheld may coexist only after grip/finger validation",
    "expression": "mouth, beard and full-face mask share expression/jaw policy; not a transform-only mutex"
  },
  "sourceRequirements": [
    "Original .blend preferred, or FBX/glTF with separately named Head/Hair/Hood/Body/UpperClothes/LowerClothes/HandL/R/FootL/R objects and exact bind transforms.",
    "For animation: skin weights and at least head/neck, upper/lower arm, hand, thigh/shin/foot bones; for ring and grip, individual finger bones or explicit hand-root fallback approval.",
    "For ears: separate external ear geometry or an explicitly approved hood/ear attachment surface; current estimated ear points are not anatomy.",
    "Keep original UVs and 2048 diffuse/ORM/normal textures unless new UVs/material slots are delivered; any cut must be on a real hidden seam with cap/inner surface, not a guessed triangle boundary.",
    "Confirm whether hood top is 4.09 or 4.15 and confirm eye/mouth landmarks; current values are design-contract/reference values."
  ],
  "counts": {
    "sockets": 47,
    "required": 43,
    "actualBonesIncluded": 0,
    "actualNodesWrittenToGlb": 0
  },
  "sockets": {
    "root": {
      "parent": null,
      "kind": "empty",
      "localPosition": [
        0,
        0,
        0
      ],
      "worldPosition": [
        0,
        0,
        0
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        0,
        0
      ],
      "mutexGroup": null,
      "confidence": "measured",
      "source": null,
      "note": "脚底中心；当前 normalizeAvatar 后 y=0。"
    },
    "feet": {
      "parent": "root",
      "kind": "empty",
      "localPosition": [
        0,
        0,
        0
      ],
      "worldPosition": [
        0,
        0,
        0
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        0,
        0
      ],
      "mutexGroup": null,
      "confidence": "measured",
      "source": null,
      "note": "成对鞋件兼容控制器；商品可分别读取 footL/footR。"
    },
    "hip": {
      "parent": "root",
      "kind": "bone",
      "localPosition": [
        0,
        1.36,
        0
      ],
      "worldPosition": [
        0,
        1.36,
        0
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        1.36,
        0
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "pelvis-or-hip-bone",
      "note": ""
    },
    "waist": {
      "parent": "hip",
      "kind": "surface",
      "localPosition": [
        0,
        0.08,
        0.02
      ],
      "worldPosition": [
        0,
        1.44,
        0.02
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        1.44,
        0.02
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "waist-mesh-or-bone",
      "note": ""
    },
    "spine": {
      "parent": "hip",
      "kind": "bone",
      "localPosition": [
        0,
        0.19,
        0
      ],
      "worldPosition": [
        0,
        1.55,
        0
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        1.55,
        0
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "spine-bone",
      "note": ""
    },
    "chest": {
      "parent": "spine",
      "kind": "bone",
      "localPosition": [
        0,
        0.63,
        0.02
      ],
      "worldPosition": [
        0,
        2.18,
        0.02
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        2.18,
        0.02
      ],
      "mutexGroup": null,
      "confidence": "nominal-body",
      "source": "chest-bone",
      "note": ""
    },
    "neck": {
      "parent": "chest",
      "kind": "bone",
      "localPosition": [
        0,
        0.54,
        0.06
      ],
      "worldPosition": [
        0,
        2.72,
        0.08
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        2.72,
        0.08
      ],
      "mutexGroup": null,
      "confidence": "nominal-body",
      "source": "neck-bone",
      "note": "肩线口径约 2.70；neck 是颈根，不是瞳孔。"
    },
    "head": {
      "parent": "neck",
      "kind": "bone",
      "localPosition": [
        0,
        0.1,
        -0.06
      ],
      "worldPosition": [
        0,
        2.82,
        0.02
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        2.82,
        0.02
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "head-bone-and-separate-head",
      "note": "头部旋转枢轴的候选值，并非瞳孔点。"
    },
    "hood": {
      "parent": "head",
      "kind": "empty",
      "localPosition": [
        0,
        1.06,
        -0.04
      ],
      "worldPosition": [
        0,
        3.88,
        -0.02
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        3.88,
        -0.02
      ],
      "mutexGroup": null,
      "confidence": "blocked-source",
      "source": "separate-hood-mesh",
      "note": "只有帽兜成为独立网格并可独立显隐后才可使用。"
    },
    "hat": {
      "parent": "head",
      "kind": "empty",
      "localPosition": [
        0,
        1.18,
        0
      ],
      "worldPosition": [
        0,
        4,
        0.02
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        4,
        0.02
      ],
      "mutexGroup": null,
      "confidence": "nominal-head",
      "source": null,
      "note": "帽饰根；旧帽的帽顶/帽檐尺寸需按此点重烘焙。"
    },
    "hair": {
      "parent": "head",
      "kind": "empty",
      "localPosition": [
        0,
        0.74,
        0.04
      ],
      "worldPosition": [
        0,
        3.56,
        0.06
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        3.56,
        0.06
      ],
      "mutexGroup": null,
      "confidence": "blocked-source",
      "source": "separate-hair-mesh",
      "note": "发型挂载/显隐点，不是发丝骨骼。"
    },
    "sprout": {
      "parent": "head",
      "kind": "empty",
      "localPosition": [
        0.02,
        1.22,
        -0.04
      ],
      "worldPosition": [
        0.02,
        4.04,
        -0.02
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.02,
        4.04,
        -0.02
      ],
      "mutexGroup": null,
      "confidence": "measured-runtime-group",
      "source": null,
      "note": "与现有 star-accessories/sprout 一致；应独立于 hat，便于帽子声明避让。"
    },
    "face": {
      "parent": "head",
      "kind": "surface",
      "localPosition": [
        0,
        0.28,
        0.8
      ],
      "worldPosition": [
        0,
        3.1,
        0.82
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        3.1,
        0.82
      ],
      "mutexGroup": null,
      "confidence": "nominal-pupil",
      "source": "head-face-surface",
      "note": "面部配件基准；瞳孔 3.10 是既定口径，不是本次从贴图重新测得。"
    },
    "eyeL": {
      "parent": "head",
      "kind": "surface",
      "localPosition": [
        0.285,
        0.28,
        0.82
      ],
      "worldPosition": [
        0.285,
        3.1,
        0.84
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.285,
        3.1,
        0.84
      ],
      "mutexGroup": null,
      "confidence": "nominal-pupil",
      "source": "eye-surface-or-head-uv",
      "note": ""
    },
    "eyeR": {
      "parent": "head",
      "kind": "surface",
      "localPosition": [
        -0.285,
        0.28,
        0.82
      ],
      "worldPosition": [
        -0.285,
        3.1,
        0.84
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.285,
        3.1,
        0.84
      ],
      "mutexGroup": null,
      "confidence": "nominal-pupil",
      "source": "eye-surface-or-head-uv",
      "note": ""
    },
    "mouth": {
      "parent": "head",
      "kind": "surface",
      "localPosition": [
        0,
        -0.14,
        0.82
      ],
      "worldPosition": [
        0,
        2.68,
        0.84
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        2.68,
        0.84
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "mouth-node-or-expression-contract",
      "note": "现程序嘴约在 2.68；表情切换与下颌联动需另接。"
    },
    "earL": {
      "parent": "head",
      "kind": "surface",
      "localPosition": [
        0.64,
        0.3,
        0.41
      ],
      "worldPosition": [
        0.64,
        3.12,
        0.43
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.64,
        3.12,
        0.43
      ],
      "mutexGroup": null,
      "confidence": "blocked-source",
      "source": "external-ear-or-explicit-hood-anchor",
      "note": "当前 GLB 没有可辨认独立耳廓；数值是帽兜前外侧候选，不可当成真实耳骨。"
    },
    "earR": {
      "parent": "head",
      "kind": "surface",
      "localPosition": [
        -0.64,
        0.3,
        0.41
      ],
      "worldPosition": [
        -0.64,
        3.12,
        0.43
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.64,
        3.12,
        0.43
      ],
      "mutexGroup": null,
      "confidence": "blocked-source",
      "source": "external-ear-or-explicit-hood-anchor",
      "note": "当前 GLB 没有可辨认独立耳廓；数值是帽兜前外侧候选，不可当成真实耳骨。"
    },
    "glasses": {
      "parent": "head",
      "kind": "empty",
      "localPosition": [
        0,
        0.28,
        0.86
      ],
      "worldPosition": [
        0,
        3.1,
        0.88
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        3.1,
        0.88
      ],
      "mutexGroup": null,
      "confidence": "nominal-pupil",
      "source": null,
      "note": "位于双眼前方；镜片/镜腿子件仍需按脸和帽兜侧轮廓调整。"
    },
    "earringL": {
      "parent": "earL",
      "kind": "empty",
      "localPosition": [
        0.03,
        -0.04,
        0.03
      ],
      "worldPosition": [
        0.67,
        3.08,
        0.46
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.67,
        3.08,
        0.46
      ],
      "mutexGroup": "earring-L",
      "confidence": "blocked-source",
      "source": null,
      "note": "父节点是 earL/earR；局部偏移只用于吊坠，不复制耳点。"
    },
    "earringR": {
      "parent": "earR",
      "kind": "empty",
      "localPosition": [
        1.31,
        -0.04,
        0.03
      ],
      "worldPosition": [
        0.67,
        3.08,
        0.46
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.67,
        3.08,
        0.46
      ],
      "mutexGroup": "earring-R",
      "confidence": "blocked-source",
      "source": null,
      "note": "父节点是 earL/earR；局部偏移只用于吊坠，不复制耳点。"
    },
    "necklace": {
      "parent": "chest",
      "kind": "empty",
      "localPosition": [
        0,
        0.37,
        0.51
      ],
      "worldPosition": [
        0,
        2.55,
        0.53
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        2.55,
        0.53
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": null,
      "note": "胸前表面候选；需独立外套/胸部网格或表面射线复核。"
    },
    "shoulderL": {
      "parent": "chest",
      "kind": "bone",
      "localPosition": [
        0.55,
        0.5,
        0.04
      ],
      "worldPosition": [
        0.55,
        2.68,
        0.06
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.55,
        2.68,
        0.06
      ],
      "mutexGroup": null,
      "confidence": "nominal-body",
      "source": "clavicle-or-upperarm-bone",
      "note": ""
    },
    "shoulderR": {
      "parent": "chest",
      "kind": "bone",
      "localPosition": [
        -0.55,
        0.5,
        0.04
      ],
      "worldPosition": [
        -0.55,
        2.68,
        0.06
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.55,
        2.68,
        0.06
      ],
      "mutexGroup": null,
      "confidence": "nominal-body",
      "source": "clavicle-or-upperarm-bone",
      "note": ""
    },
    "upperArmL": {
      "parent": "shoulderL",
      "kind": "bone",
      "localPosition": [
        0,
        0,
        0
      ],
      "worldPosition": [
        0.55,
        2.68,
        0.06
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.55,
        2.68,
        0.06
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "upper-arm-bone",
      "note": "与 shoulder 同点，供商品明确绑在上臂而非锁骨。"
    },
    "upperArmR": {
      "parent": "shoulderR",
      "kind": "bone",
      "localPosition": [
        0,
        0,
        0
      ],
      "worldPosition": [
        -0.55,
        2.68,
        0.06
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.55,
        2.68,
        0.06
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "upper-arm-bone",
      "note": "与 shoulder 同点，供商品明确绑在上臂而非锁骨。"
    },
    "elbowL": {
      "parent": "upperArmL",
      "kind": "bone",
      "localPosition": [
        0.18,
        -0.6,
        0.08
      ],
      "worldPosition": [
        0.73,
        2.08,
        0.14
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.73,
        2.08,
        0.14
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "lower-arm-bone",
      "note": ""
    },
    "elbowR": {
      "parent": "upperArmR",
      "kind": "bone",
      "localPosition": [
        -0.18,
        -0.6,
        0.08
      ],
      "worldPosition": [
        -0.73,
        2.08,
        0.14
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.73,
        2.08,
        0.14
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "lower-arm-bone",
      "note": ""
    },
    "wristL": {
      "parent": "elbowL",
      "kind": "bone",
      "localPosition": [
        -0.1,
        -0.52,
        0.22
      ],
      "worldPosition": [
        0.63,
        1.56,
        0.36
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.63,
        1.56,
        0.36
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "hand-or-lower-arm-bone",
      "note": "当前双手在外套口袋附近，必须依据源骨架/真实手腕修正。"
    },
    "wristR": {
      "parent": "elbowR",
      "kind": "bone",
      "localPosition": [
        0.1,
        -0.52,
        0.22
      ],
      "worldPosition": [
        -0.63,
        1.56,
        0.36
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.63,
        1.56,
        0.36
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "hand-or-lower-arm-bone",
      "note": "当前双手在外套口袋附近，必须依据源骨架/真实手腕修正。"
    },
    "handL": {
      "parent": "wristL",
      "kind": "bone",
      "localPosition": [
        -0.03,
        -0.16,
        0.1
      ],
      "worldPosition": [
        0.6,
        1.4,
        0.46
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.6,
        1.4,
        0.46
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "hand-bone",
      "note": ""
    },
    "handR": {
      "parent": "wristR",
      "kind": "bone",
      "localPosition": [
        0.03,
        -0.16,
        0.1
      ],
      "worldPosition": [
        -0.6,
        1.4,
        0.46
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.6,
        1.4,
        0.46
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "hand-bone",
      "note": ""
    },
    "ringL": {
      "parent": "handL",
      "kind": "empty",
      "localPosition": [
        0,
        -0.01,
        0.15
      ],
      "worldPosition": [
        0.6,
        1.39,
        0.61
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.6,
        1.39,
        0.61
      ],
      "mutexGroup": "ring-L",
      "confidence": "blocked-source",
      "source": "finger-bone-or-accepted-hand-root",
      "note": "没有手指节点时只能作为手掌正面近似，不得声称戒指已正确戴在手指上。"
    },
    "ringR": {
      "parent": "handR",
      "kind": "empty",
      "localPosition": [
        0,
        -0.01,
        0.15
      ],
      "worldPosition": [
        -0.6,
        1.39,
        0.61
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.6,
        1.39,
        0.61
      ],
      "mutexGroup": "ring-R",
      "confidence": "blocked-source",
      "source": "finger-bone-or-accepted-hand-root",
      "note": "没有手指节点时只能作为手掌正面近似，不得声称戒指已正确戴在手指上。"
    },
    "handheldL": {
      "parent": "handL",
      "kind": "empty",
      "localPosition": [
        0.02,
        0.03,
        0.1
      ],
      "worldPosition": [
        0.62,
        1.43,
        0.56
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.62,
        1.43,
        0.56
      ],
      "mutexGroup": "handheld-L",
      "confidence": "estimated",
      "source": null,
      "note": "手持物根；握持旋转和手指姿态需按商品另行校准。"
    },
    "handheldR": {
      "parent": "handR",
      "kind": "empty",
      "localPosition": [
        -0.02,
        0.03,
        0.1
      ],
      "worldPosition": [
        -0.62,
        1.43,
        0.56
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.62,
        1.43,
        0.56
      ],
      "mutexGroup": "handheld-R",
      "confidence": "estimated",
      "source": null,
      "note": "手持物根；握持旋转和手指姿态需按商品另行校准。"
    },
    "thighL": {
      "parent": "hip",
      "kind": "bone",
      "localPosition": [
        0.285,
        -0.02,
        0.02
      ],
      "worldPosition": [
        0.285,
        1.34,
        0.02
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.285,
        1.34,
        0.02
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "thigh-bone",
      "note": ""
    },
    "thighR": {
      "parent": "hip",
      "kind": "bone",
      "localPosition": [
        -0.285,
        -0.02,
        0.02
      ],
      "worldPosition": [
        -0.285,
        1.34,
        0.02
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.285,
        1.34,
        0.02
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "thigh-bone",
      "note": ""
    },
    "kneeL": {
      "parent": "thighL",
      "kind": "bone",
      "localPosition": [
        0.015,
        -0.42,
        0.01
      ],
      "worldPosition": [
        0.3,
        0.92,
        0.03
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.3,
        0.92,
        0.03
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "shin-bone",
      "note": ""
    },
    "kneeR": {
      "parent": "thighR",
      "kind": "bone",
      "localPosition": [
        -0.015,
        -0.42,
        0.01
      ],
      "worldPosition": [
        -0.3,
        0.92,
        0.03
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.3,
        0.92,
        0.03
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "shin-bone",
      "note": ""
    },
    "ankleL": {
      "parent": "kneeL",
      "kind": "bone",
      "localPosition": [
        0.02,
        -0.58,
        0.05
      ],
      "worldPosition": [
        0.32,
        0.34,
        0.08
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.32,
        0.34,
        0.08
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "foot-bone",
      "note": ""
    },
    "ankleR": {
      "parent": "kneeR",
      "kind": "bone",
      "localPosition": [
        -0.02,
        -0.58,
        0.05
      ],
      "worldPosition": [
        -0.32,
        0.34,
        0.08
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.32,
        0.34,
        0.08
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "foot-bone",
      "note": ""
    },
    "footL": {
      "parent": "ankleL",
      "kind": "bone",
      "localPosition": [
        0,
        -0.24,
        0.06
      ],
      "worldPosition": [
        0.32,
        0.1,
        0.14
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0.32,
        0.1,
        0.14
      ],
      "mutexGroup": null,
      "confidence": "estimated-grounded",
      "source": "foot-bone",
      "note": "鞋件以 footL/footR 为根，鞋底几何最低仍必须为 y=0（站姿）。"
    },
    "footR": {
      "parent": "ankleR",
      "kind": "bone",
      "localPosition": [
        0,
        -0.24,
        0.06
      ],
      "worldPosition": [
        -0.32,
        0.1,
        0.14
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        -0.32,
        0.1,
        0.14
      ],
      "mutexGroup": null,
      "confidence": "estimated-grounded",
      "source": "foot-bone",
      "note": "鞋件以 footL/footR 为根，鞋底几何最低仍必须为 y=0（站姿）。"
    },
    "back": {
      "parent": "chest",
      "kind": "surface",
      "localPosition": [
        0,
        0.12,
        -0.49
      ],
      "worldPosition": [
        0,
        2.3,
        -0.47
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        2.3,
        -0.47
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": "back-surface-or-chest-bone",
      "note": "背面为 −Z；是背包贴合面，不是包体中心。"
    },
    "backpack": {
      "parent": "back",
      "kind": "empty",
      "localPosition": [
        0,
        -0.01,
        -0.23
      ],
      "worldPosition": [
        0,
        2.29,
        -0.7
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        2.29,
        -0.7
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": null,
      "note": "旧背包根参考；包体、口袋和肩带仍需分别适配。"
    },
    "cape": {
      "parent": "back",
      "kind": "empty",
      "localPosition": [
        0,
        0.32,
        -0.03
      ],
      "worldPosition": [
        0,
        2.62,
        -0.5
      ],
      "rotation": [
        0,
        0,
        0
      ],
      "scale": [
        1,
        1,
        1
      ],
      "orientation": "bind-identity; +Z forward; +Y up; +X character-left",
      "v1FallbackParent": "normalized-avatar-root",
      "v1FallbackPosition": [
        0,
        2.62,
        -0.5
      ],
      "mutexGroup": null,
      "confidence": "estimated",
      "source": null,
      "note": "披风肩背起点；布料/摆动不在首批静态契约内。"
    }
  }
}
