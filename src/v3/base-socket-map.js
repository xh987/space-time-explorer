// 由 design/xingya-base-v2/build-socket-map.cjs 生成，请勿手改。
export default {
  "schema": "xingya.base-socket-map/v2",
  "status": "procedural-rebuild; xingya-base-v2.glb contains 24 bones and 49 socket nodes; original v1 GLB unchanged",
  "coordinateSystem": {
    "units": "model-unit; not asserted as meter",
    "root": "feet center y=0",
    "forward": "+Z",
    "up": "+Y",
    "characterLeft": "+X",
    "handedness": "right-handed three.js",
    "rotation": "Euler XYZ radians; all bind rotations identity",
    "scale": "socket nodes must remain [1,1,1]; item scale belongs to item root",
    "worldPosition": "reference in normalized-avatar root; v1 normalized height 4.15 and v2 measured height 4.1586; not parent-local",
    "localPosition": "translation relative to parent in bind pose",
    "nominalLandmarks": {
      "pupilY": 3.1,
      "eyeCenterY": 3.115,
      "shoulderSocketY": 2.68,
      "shoulderMeshApproxY": 2.62,
      "v1MeshTopY": 4.15,
      "v2HoodTopY": 4.1359,
      "v2SproutTopY": 4.1586
    },
    "discrepancy": "历史交接口径帽兜顶4.09与v1总高4.15相差0.06；v2为视觉近似重建，以上坐标是固定设计契约和实测几何，不再声称已由原始骨骼或源模型确认。"
  },
  "parentRules": {
    "head/face/hat/hair/sprout/ears/glasses/mouth": "head; facial surface anchors may be direct head-mesh measurements but runtime representation is an empty node",
    "chest/back/necklace/shoulders": "spine/chest or chest surface; never parent accessories to geometry vertices",
    "arm chain": "shoulder -> upperArm -> elbow -> wrist -> hand -> fingerRing/ring/handheld",
    "leg chain": "hip -> thigh -> knee -> ankle -> foot",
    "back chain": "chest -> back -> backpack/cape",
    "v1": "all sockets may be baked as root-space empty transforms only for the current static pose; do not claim skeletal following"
  },
  "mutexRules": {
    "eyewear": "glasses and full-face masks must resolve one visible face-wear layer; mask hidesGlasses declaration alone is insufficient",
    "back-accessory": "backpack and cape share back space; default one unless explicit layering approval",
    "headwear": "hat/hood/hair visibility is item policy; cap/graduate pilots explicitly hide hood and sprout, while manual part toggles remain available",
    "handheld": "one item per hand; ring and handheld may coexist only after grip/finger validation",
    "expression": "mouth, beard and full-face mask share expression/jaw policy; not a transform-only mutex"
  },
  "futureSourceRefinement": [
    "若后续取得原始 .blend/FBX/命名 glTF，应核对真实骨骼 rest matrix、关节旋转和权重；不得用源文件覆盖已固定的商品 ID，除非同时提供迁移层。",
    "当前 v2 是刚性蒙皮、无动画；行走、抬臂、坐下和手指握持仍需动画与权重验收。fingerRingL/R 是 hand 骨下的指根空节点，不是独立指骨；手指不能单独弯曲。",
    "当前耳廓为程序化几何；正式商品若需耳垂/耳骨精确佩戴，应按最终美术模型复核 earringL/R。",
    "当前使用新建顶点色与无 UV 材质；旧 2048 手绘贴图、UV 染色和表情 morph 未迁移。若要求 v1 外观完全一致，需另做 UV/图集适配。",
    "帽饰试点通过隐藏 hood/sprout 避免穿插；正式帽子若保留帽兜或嫩芽，需要按每件商品做开孔、碰撞和显隐声明。"
  ],
  "counts": {
    "sockets": 49,
    "required": 45,
    "actualBonesIncluded": 24,
    "actualNodesWrittenToGlb": 49
  },
  "sockets": {
    "root": {
      "parent": null,
      "lineage": [
        "root"
      ],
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
      "lineage": [
        "root",
        "feet"
      ],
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
      "lineage": [
        "root",
        "hip"
      ],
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
      "lineage": [
        "root",
        "hip",
        "waist"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "hood"
      ],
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
      "confidence": "rebuilt-separated",
      "source": "independent-hood-mesh",
      "note": "v2 帽兜是独立节点；戴帽时由装备策略隐藏，不影响头发和脸。"
    },
    "hat": {
      "parent": "head",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "hat"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "hair"
      ],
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
      "confidence": "rebuilt-separated",
      "source": "independent-hair-mesh",
      "note": "发型挂载/显隐点，不是发丝骨骼。"
    },
    "sprout": {
      "parent": "head",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "sprout"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "face"
      ],
      "kind": "surface",
      "localPosition": [
        0,
        0.28,
        0.64
      ],
      "worldPosition": [
        0,
        3.1,
        0.66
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
        0.66
      ],
      "mutexGroup": null,
      "confidence": "rebuilt-face-surface",
      "source": "procedural-face-front",
      "note": "面部表面参考；商品镜片/面具可沿 +Z 另加厚度偏移。瞳孔沿用 3.10 口径。"
    },
    "eyeL": {
      "parent": "head",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "eyeL"
      ],
      "kind": "surface",
      "localPosition": [
        0.275,
        0.295,
        0.655
      ],
      "worldPosition": [
        0.275,
        3.115,
        0.675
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
        0.275,
        3.115,
        0.675
      ],
      "mutexGroup": null,
      "confidence": "rebuilt-eye-surface",
      "source": "independent-eye-geometry",
      "note": ""
    },
    "eyeR": {
      "parent": "head",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "eyeR"
      ],
      "kind": "surface",
      "localPosition": [
        -0.275,
        0.295,
        0.655
      ],
      "worldPosition": [
        -0.275,
        3.115,
        0.675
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
        -0.275,
        3.115,
        0.675
      ],
      "mutexGroup": null,
      "confidence": "rebuilt-eye-surface",
      "source": "independent-eye-geometry",
      "note": ""
    },
    "mouth": {
      "parent": "head",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "mouth"
      ],
      "kind": "surface",
      "localPosition": [
        0,
        -0.14,
        0.54
      ],
      "worldPosition": [
        0,
        2.68,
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
        0,
        2.68,
        0.56
      ],
      "mutexGroup": null,
      "confidence": "rebuilt-mouth-node",
      "source": "independent-mouth-geometry",
      "note": "嘴部独立网格前表面；尚无表情 blendshape 或下颌骨骼。"
    },
    "earL": {
      "parent": "head",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "earL"
      ],
      "kind": "surface",
      "localPosition": [
        0.6,
        0.35,
        0.49
      ],
      "worldPosition": [
        0.6,
        3.17,
        0.51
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
        3.17,
        0.51
      ],
      "mutexGroup": null,
      "confidence": "rebuilt-procedural-ear",
      "source": "independent-outer-ear-mesh",
      "note": "v2 已有独立耳廓；耳饰点在其前外侧，仍不是头骨解剖耳骨。"
    },
    "earR": {
      "parent": "head",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "earR"
      ],
      "kind": "surface",
      "localPosition": [
        -0.6,
        0.35,
        0.49
      ],
      "worldPosition": [
        -0.6,
        3.17,
        0.51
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
        3.17,
        0.51
      ],
      "mutexGroup": null,
      "confidence": "rebuilt-procedural-ear",
      "source": "independent-outer-ear-mesh",
      "note": "v2 已有独立耳廓；耳饰点在其前外侧，仍不是头骨解剖耳骨。"
    },
    "glasses": {
      "parent": "head",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "glasses"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "earL",
        "earringL"
      ],
      "kind": "empty",
      "localPosition": [
        0.06,
        -0.04,
        0.07
      ],
      "worldPosition": [
        0.66,
        3.13,
        0.58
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
        0.66,
        3.13,
        0.58
      ],
      "mutexGroup": "earring-L",
      "confidence": "rebuilt-procedural-ear",
      "source": null,
      "note": "pair 的 x 必须是正数，由助手按 L/R 乘符号；父节点是 earL/earR。旧耳饰根平移归零，保留旋转/尺度。"
    },
    "earringR": {
      "parent": "earR",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "neck",
        "head",
        "earR",
        "earringR"
      ],
      "kind": "empty",
      "localPosition": [
        -0.06,
        -0.04,
        0.07
      ],
      "worldPosition": [
        -0.66,
        3.13,
        0.58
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
        -0.66,
        3.13,
        0.58
      ],
      "mutexGroup": "earring-R",
      "confidence": "rebuilt-procedural-ear",
      "source": null,
      "note": "pair 的 x 必须是正数，由助手按 L/R 乘符号；父节点是 earL/earR。旧耳饰根平移归零，保留旋转/尺度。"
    },
    "necklace": {
      "parent": "chest",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "necklace"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderL"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderR"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderL",
        "upperArmL"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderR",
        "upperArmR"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderL",
        "upperArmL",
        "elbowL"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderR",
        "upperArmR",
        "elbowR"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderL",
        "upperArmL",
        "elbowL",
        "wristL"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderR",
        "upperArmR",
        "elbowR",
        "wristR"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderL",
        "upperArmL",
        "elbowL",
        "wristL",
        "handL"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderR",
        "upperArmR",
        "elbowR",
        "wristR",
        "handR"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderL",
        "upperArmL",
        "elbowL",
        "wristL",
        "handL",
        "ringL"
      ],
      "kind": "empty",
      "localPosition": [
        0,
        -0.07,
        -0.03
      ],
      "worldPosition": [
        0.6,
        1.33,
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
        0.6,
        1.33,
        0.43
      ],
      "mutexGroup": "ring-L",
      "confidence": "legacy-palm-root-deprecated",
      "source": "palm-root-compatibility",
      "note": "保留给旧版手掌根近似和 v1 数据；新戒指应使用 fingerRingL/R。"
    },
    "ringR": {
      "parent": "handR",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderR",
        "upperArmR",
        "elbowR",
        "wristR",
        "handR",
        "ringR"
      ],
      "kind": "empty",
      "localPosition": [
        0,
        -0.07,
        -0.03
      ],
      "worldPosition": [
        -0.6,
        1.33,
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
        -0.6,
        1.33,
        0.43
      ],
      "mutexGroup": "ring-R",
      "confidence": "legacy-palm-root-deprecated",
      "source": "palm-root-compatibility",
      "note": "保留给旧版手掌根近似和 v1 数据；新戒指应使用 fingerRingL/R。"
    },
    "fingerRingL": {
      "parent": "handL",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderL",
        "upperArmL",
        "elbowL",
        "wristL",
        "handL",
        "fingerRingL"
      ],
      "kind": "empty",
      "localPosition": [
        0.03,
        -0.03,
        0.02
      ],
      "worldPosition": [
        0.63,
        1.37,
        0.48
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
        1.37,
        0.48
      ],
      "mutexGroup": "ring-L",
      "confidence": "rebuilt-proximal-finger-root",
      "source": "procedural-finger-geometry",
      "note": "中指近节商品空节点，不是新增骨骼；父级为 handL/R，bind 零旋转。戒指环需绕局部 Y 轴（Torus rotation.x=π/2）。手指网格继续刚性绑定现有 hand 骨，不改变24关节蒙皮结构。"
    },
    "fingerRingR": {
      "parent": "handR",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderR",
        "upperArmR",
        "elbowR",
        "wristR",
        "handR",
        "fingerRingR"
      ],
      "kind": "empty",
      "localPosition": [
        -0.03,
        -0.03,
        0.02
      ],
      "worldPosition": [
        -0.63,
        1.37,
        0.48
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
        1.37,
        0.48
      ],
      "mutexGroup": "ring-R",
      "confidence": "rebuilt-proximal-finger-root",
      "source": "procedural-finger-geometry",
      "note": "中指近节商品空节点，不是新增骨骼；父级为 handL/R，bind 零旋转。戒指环需绕局部 Y 轴（Torus rotation.x=π/2）。手指网格继续刚性绑定现有 hand 骨，不改变24关节蒙皮结构。"
    },
    "handheldL": {
      "parent": "handL",
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderL",
        "upperArmL",
        "elbowL",
        "wristL",
        "handL",
        "handheldL"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "shoulderR",
        "upperArmR",
        "elbowR",
        "wristR",
        "handR",
        "handheldR"
      ],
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
      "lineage": [
        "root",
        "hip",
        "thighL"
      ],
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
      "lineage": [
        "root",
        "hip",
        "thighR"
      ],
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
      "lineage": [
        "root",
        "hip",
        "thighL",
        "kneeL"
      ],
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
      "lineage": [
        "root",
        "hip",
        "thighR",
        "kneeR"
      ],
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
      "lineage": [
        "root",
        "hip",
        "thighL",
        "kneeL",
        "ankleL"
      ],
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
      "lineage": [
        "root",
        "hip",
        "thighR",
        "kneeR",
        "ankleR"
      ],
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
      "lineage": [
        "root",
        "hip",
        "thighL",
        "kneeL",
        "ankleL",
        "footL"
      ],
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
      "lineage": [
        "root",
        "hip",
        "thighR",
        "kneeR",
        "ankleR",
        "footR"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "back"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "back",
        "backpack"
      ],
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
      "lineage": [
        "root",
        "hip",
        "spine",
        "chest",
        "back",
        "cape"
      ],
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
