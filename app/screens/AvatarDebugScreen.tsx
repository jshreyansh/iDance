/**
 * AvatarDebugScreen — VRM avatar pose + expression sandbox.
 *
 * Uses @pixiv/three-vrm so KalidoKit output maps correctly to bones.
 * VRM normalized bones are identity at T-pose — no rest-quat hacks needed.
 * Expressions (lip-sync / emotions) are driven via vrm.expressionManager.
 */
import React, { useRef, useCallback, useState } from "react"
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  useWindowDimensions, Platform, PanResponder, ActivityIndicator, StatusBar,
} from "react-native"
import { GLView } from "expo-gl"
import * as THREE from "three"
import { Renderer } from "expo-three"
import { Asset } from "expo-asset"
import { Pose } from "kalidokit"
import type { PoseKeypoint } from "@/services/poseDetection"
import type { AppStackScreenProps } from "@/navigators/AppNavigator"
import Config from "@/config"
import { getToken } from "@/infra/storage/tokenStorage"

THREE.ColorManagement.enabled = false

// Sessions available for full playback (from MongoDB pose_extractions_prod)
const DANCE_SESSIONS = [
  { id: "6934cac942f3b4336e851328", name: "Butterfly Hip Hop", fps: 30 },
  { id: "69391210f8d8abb2fdab4942", name: "Reject Hip Hop",    fps: 30 },
]

// Suppress expo-gl noise and Three.js texture-load errors (harmless without textures)
const _origLog = console.log
console.log = (...a: any[]) => {
  if (typeof a[0] === "string" && a[0].startsWith("EXGL:")) return
  _origLog(...a)
}
const _origErr = console.error
console.error = (...a: any[]) => {
  if (typeof a[0] === "string" && a[0].includes("GLTFLoader")) return
  _origErr(...a)
}

// ─── Solid-color fallback for VRM meshes ──────────────────────────────────────
// Actual material names in this file (AvatarSample_C, VRoid Studio):
//   N00_000_00_FaceMouth_00_FACE   → mouth / lips
//   N00_000_00_EyeIris_00_EYE      → eye iris
//   N00_000_00_EyeHighlight_00_EYE → eye specular highlight
//   N00_000_00_Face_00_SKIN        → face skin
//   N00_000_00_Body_00_SKIN        → body (clothing baked in: jacket + pants)
//   N00_006_01_Shoes_01_CLOTH      → shoes
//   N00_000_Hair_00_HAIR           → hair
// Order matters — check specific patterns before generic ones.
function colorForMat(name: string): number {
  const n = name.toUpperCase()
  if (n.includes("_HAIR"))                       return 0x1a0a0a  // dark brown/black hair
  if (n.includes("HIGHLIGHT"))                   return 0xffffff  // eye specular = white
  if (n.includes("IRIS"))                        return 0x8b1a1a  // dark red iris (AvatarSample_C)
  if (n.includes("MOUTH") || n.includes("LIP"))  return 0xd47070  // mouth / lips
  if (n.includes("BODY"))                        return 0xf5f5f5  // white clothing fallback (vertex colors override)
  if (n.includes("_CLOTH"))                      return 0xf0f0f0  // white shoes
  if (n.includes("_SKIN") || n.includes("_FACE")) return 0xffe0c0 // face skin = fair
  return 0x3a3a3a
}

function applyFlatMaterials(scene: THREE.Object3D) {
  scene.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return
    const mesh = obj as THREE.Mesh
    const mats  = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    const newMats = mats.map((m: any) => {
      const mat = new THREE.MeshLambertMaterial({ color: colorForMat(m.name ?? "") })
      mat.name = m.name ?? ""  // preserve for vertex-color pass
      return mat
    })
    mesh.material = newMats.length === 1 ? newMats[0] : newMats
  })
}

// Per-vertex coloring for the body mesh: hand/finger vertices → skin tone,
// everything else → light gray clothing. The body uses a single material that
// bakes clothing + skin into one texture, so vertex bone-weight analysis is the
// only way to split them without loading the actual texture.
// Bone naming in this VRM: J_Bip_[LR]_Hand, J_Bip_[LR]_Index1…, etc.
const HAND_BONE_RE = /J_Bip_[LR]_(Hand|Index|Little|Middle|Ring|Thumb)/i

function applyBodyVertexColors(scene: THREE.Object3D) {
  scene.traverse((obj: any) => {
    if (!obj.isSkinnedMesh) return
    const mesh = obj as THREE.SkinnedMesh
    const mat  = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
    const n    = ((mat as any).name ?? "").toUpperCase()
    if (!n.includes("BODY") || !n.includes("SKIN")) return

    const geo     = mesh.geometry
    const si      = geo.attributes.skinIndex  as THREE.BufferAttribute
    const sw      = geo.attributes.skinWeight as THREE.BufferAttribute
    const bones   = mesh.skeleton?.bones
    if (!si || !sw || !bones) return

    const count  = geo.attributes.position.count
    const colors = new Float32Array(count * 3)

    // Skin: #ffe0c0  Clothing: #d4d0cc warm light gray
    const [sR, sG, sB] = [1.0,  0.878, 0.753]   // skin: #ffe0c0
    const [cR, cG, cB] = [0.96, 0.96,  0.96 ]   // clothing: near white

    for (let i = 0; i < count; i++) {
      let isSkin = false
      for (let slot = 0; slot < 4; slot++) {
        const bi = slot === 0 ? si.getX(i) : slot === 1 ? si.getY(i) : slot === 2 ? si.getZ(i) : si.getW(i)
        const wt = slot === 0 ? sw.getX(i) : slot === 1 ? sw.getY(i) : slot === 2 ? sw.getZ(i) : sw.getW(i)
        if (wt > 0.05 && bones[bi] && HAND_BONE_RE.test(bones[bi].name)) {
          isSkin = true; break
        }
      }
      const [r, g, b] = isSkin ? [sR, sG, sB] : [cR, cG, cB]
      colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3))
    const lm = mat as THREE.MeshLambertMaterial
    lm.vertexColors = true
    lm.color.setRGB(1, 1, 1)
    lm.needsUpdate = true
  })
}

// ─── Camera ───────────────────────────────────────────────────────────────────
const CAM_PRESETS: Record<string, [number, number]> = {
  Front: [0, 78], Side: [90, 78], Back: [180, 78], Top: [0, 20],
}
const DEF_AZ = -25, DEF_EL = 78, DEF_DIST = 4.2, LOOK_Y = 0.9

// ─── Pose presets (33 BlazePose screen-space keypoints, Y-down 0-1) ───────────
const kp = (x: number, y: number, z = 0, v = 1.0): PoseKeypoint =>
  ({ x, y, z, visibility: v })

const TPOSE: PoseKeypoint[] = [
  kp(0.50, 0.08), kp(0.52, 0.07), kp(0.53, 0.07), kp(0.55, 0.07),
  kp(0.48, 0.07), kp(0.47, 0.07), kp(0.45, 0.07), kp(0.56, 0.09),
  kp(0.44, 0.09), kp(0.51, 0.11), kp(0.49, 0.11),
  kp(0.64, 0.28), kp(0.36, 0.28),   // 11 L_SHOULDER, 12 R_SHOULDER
  kp(0.82, 0.28), kp(0.18, 0.28),   // 13 L_ELBOW,    14 R_ELBOW  (T-pose height)
  kp(0.97, 0.28), kp(0.03, 0.28),   // 15 L_WRIST,    16 R_WRIST
  kp(0.99, 0.30, 0, 0.6), kp(0.01, 0.30, 0, 0.6),
  kp(0.99, 0.27, 0, 0.6), kp(0.01, 0.27, 0, 0.6),
  kp(0.98, 0.26, 0, 0.6), kp(0.02, 0.26, 0, 0.6),
  kp(0.57, 0.58), kp(0.43, 0.58),   // 23 L_HIP, 24 R_HIP
  kp(0.57, 0.75), kp(0.43, 0.75),
  kp(0.57, 0.92), kp(0.43, 0.92),
  kp(0.57, 0.94, 0, 0.8), kp(0.43, 0.94, 0, 0.8),
  kp(0.59, 0.97, 0, 0.8), kp(0.41, 0.97, 0, 0.8),
]

function mkArmsUp(): PoseKeypoint[] {
  const p = [...TPOSE]
  p[13] = kp(0.64, 0.10); p[14] = kp(0.36, 0.10)
  p[15] = kp(0.64, 0.01); p[16] = kp(0.36, 0.01)
  return p
}
function mkLeftUp(): PoseKeypoint[] {
  const p = [...TPOSE]
  p[13] = kp(0.64, 0.10); p[15] = kp(0.64, 0.01)
  return p
}
function mkLean(): PoseKeypoint[] {
  const p = [...TPOSE]; const shift = -0.07
  for (const i of [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22])
    p[i] = kp(TPOSE[i].x + shift, TPOSE[i].y, 0, TPOSE[i].visibility)
  return p
}
function mkDance(): PoseKeypoint[] {
  const p = [...TPOSE]
  p[13] = kp(0.64, 0.10); p[15] = kp(0.64, 0.01)
  p[14] = kp(0.25, 0.42); p[16] = kp(0.15, 0.55)
  p[23] = kp(0.57, 0.62); p[24] = kp(0.43, 0.54)
  p[25] = kp(0.55, 0.68)
  return p
}

// ─── Real dance poses from MongoDB pose_extractions_prod ──────────────────────
// User: j@gmail.com  |  Butterfly Hip Hop session 6934cac942f3b4336e851328
const BUTTERFLY_FRAME_80: PoseKeypoint[] = [
  kp(0.3727, 0.3394, -0.3550, 1.0000), kp(0.3834, 0.3321, -0.3452, 0.9999),
  kp(0.3887, 0.3320, -0.3452, 0.9999), kp(0.3944, 0.3319, -0.3452, 0.9999),
  kp(0.3705, 0.3325, -0.3243, 0.9999), kp(0.3668, 0.3327, -0.3243, 0.9999),
  kp(0.3637, 0.3327, -0.3243, 0.9999), kp(0.4100, 0.3346, -0.2569, 0.9999),
  kp(0.3713, 0.3353, -0.1334, 0.9999), kp(0.3842, 0.3474, -0.3085, 0.9999),
  kp(0.3683, 0.3473, -0.2794, 0.9999), kp(0.4587, 0.3831, -0.1622, 0.9999),
  kp(0.3378, 0.3737, -0.0094, 0.9998), kp(0.4713, 0.4334, -0.1843, 0.9017),
  kp(0.2988, 0.4249,  0.1010, 0.8462), kp(0.4594, 0.4665, -0.3837, 0.8116),
  kp(0.2559, 0.4737, -0.0368, 0.7454), kp(0.4566, 0.4771, -0.4428, 0.7814),
  kp(0.2373, 0.4879, -0.0780, 0.7217), kp(0.4507, 0.4727, -0.4819, 0.7857),
  kp(0.2384, 0.4894, -0.1297, 0.7242), kp(0.4495, 0.4684, -0.4031, 0.7522),
  kp(0.2471, 0.4855, -0.0620, 0.7139), kp(0.4078, 0.4959, -0.0233, 0.9998),
  kp(0.3196, 0.4906,  0.0231, 0.9998), kp(0.4879, 0.5752, -0.2445, 0.9937),
  kp(0.2324, 0.5664, -0.1066, 0.9963), kp(0.4821, 0.6529,  0.0752, 0.9852),
  kp(0.1694, 0.6383,  0.1705, 0.9844), kp(0.4773, 0.6612,  0.0943, 0.8850),
  kp(0.1707, 0.6479,  0.1967, 0.9180), kp(0.4745, 0.6864, -0.1234, 0.9561),
  kp(0.1437, 0.6688,  0.0104, 0.9668),
]

// Butterfly t=9.33s — wide arm spread
const BUTTERFLY_FRAME_280: PoseKeypoint[] = [
  kp(0.3169, 0.3980, -0.0169, 0.9998), kp(0.3213, 0.3912,  0.0276, 0.9997),
  kp(0.3249, 0.3913,  0.0276, 0.9997), kp(0.3281, 0.3913,  0.0274, 0.9997),
  kp(0.3067, 0.3906,  0.0163, 0.9997), kp(0.3005, 0.3904,  0.0163, 0.9996),
  kp(0.2948, 0.3902,  0.0165, 0.9996), kp(0.3282, 0.3932,  0.2086, 0.9995),
  kp(0.2811, 0.3935,  0.1533, 0.9996), kp(0.3230, 0.4060,  0.0453, 0.9998),
  kp(0.3046, 0.4059,  0.0294, 0.9997), kp(0.3649, 0.4392,  0.2450, 0.9998),
  kp(0.2347, 0.4393,  0.2056, 0.9998), kp(0.4025, 0.4932,  0.1729, 0.8875),
  kp(0.2294, 0.5007,  0.0935, 0.9430), kp(0.4622, 0.4835, -0.0569, 0.8766),
  kp(0.2354, 0.4882, -0.1422, 0.9491), kp(0.4845, 0.4787, -0.1019, 0.8410),
  kp(0.2339, 0.4802, -0.1865, 0.9223), kp(0.4836, 0.4730, -0.1317, 0.8399),
  kp(0.2353, 0.4760, -0.1976, 0.9204), kp(0.4753, 0.4748, -0.0763, 0.8237),
  kp(0.2384, 0.4770, -0.1530, 0.8984), kp(0.3660, 0.5414,  0.0002, 0.9996),
  kp(0.2760, 0.5464,  0.0001, 0.9997), kp(0.4877, 0.5869, -0.2826, 0.9903),
  kp(0.1597, 0.5864, -0.3120, 0.9963), kp(0.4286, 0.6555,  0.0360, 0.9743),
  kp(0.2285, 0.6571, -0.0113, 0.9907), kp(0.4057, 0.6672,  0.0619, 0.8472),
  kp(0.2486, 0.6686,  0.0129, 0.8813), kp(0.4873, 0.6780, -0.0528, 0.9420),
  kp(0.1736, 0.6876, -0.1077, 0.9759),
]

// Reject Hip Hop session 69391210f8d8abb2fdab4942
// Reject t=3.33s — arms raised
const REJECT_FRAME_100: PoseKeypoint[] = [
  kp(0.2307, 0.3455, -0.2714, 1.0000), kp(0.2362, 0.3380, -0.2391, 0.9999),
  kp(0.2401, 0.3377, -0.2391, 0.9999), kp(0.2436, 0.3374, -0.2392, 0.9999),
  kp(0.2231, 0.3384, -0.2484, 0.9999), kp(0.2174, 0.3385, -0.2484, 0.9999),
  kp(0.2122, 0.3383, -0.2484, 0.9999), kp(0.2453, 0.3395, -0.0593, 0.9999),
  kp(0.1998, 0.3410, -0.1018, 0.9998), kp(0.2369, 0.3518, -0.1920, 0.9999),
  kp(0.2205, 0.3526, -0.2110, 0.9999), kp(0.2800, 0.3672,  0.0251, 1.0000),
  kp(0.1707, 0.3857,  0.0365, 0.9999), kp(0.3297, 0.3962, -0.1277, 0.9900),
  kp(0.1602, 0.4352, -0.1059, 0.9591), kp(0.3422, 0.3773, -0.4712, 0.9901),
  kp(0.1391, 0.4058, -0.4324, 0.9838), kp(0.3480, 0.3656, -0.5365, 0.9805),
  kp(0.1353, 0.3988, -0.4819, 0.9767), kp(0.3423, 0.3634, -0.5478, 0.9796),
  kp(0.1356, 0.3924, -0.4829, 0.9779), kp(0.3379, 0.3683, -0.4840, 0.9710),
  kp(0.1397, 0.3938, -0.4384, 0.9734), kp(0.3260, 0.4740, -0.0239, 0.9998),
  kp(0.2530, 0.4839,  0.0242, 0.9998), kp(0.3280, 0.5443, -0.0311, 0.9817),
  kp(0.2738, 0.5762, -0.1295, 0.8227), kp(0.3400, 0.5788,  0.3932, 0.8920),
  kp(0.3215, 0.6568, -0.0727, 0.8817), kp(0.3382, 0.5796,  0.4337, 0.8006),
  kp(0.3411, 0.6675, -0.0754, 0.8552), kp(0.3484, 0.6153,  0.3652, 0.9206),
  kp(0.3096, 0.6893, -0.2526, 0.8940),
]

// Reject t=8.67s — dynamic arms-forward pose
const REJECT_FRAME_260: PoseKeypoint[] = [
  kp(0.4419, 0.3623, -0.1783, 0.9998), kp(0.4514, 0.3566, -0.1625, 0.9997),
  kp(0.4557, 0.3572, -0.1625, 0.9997), kp(0.4597, 0.3578, -0.1626, 0.9997),
  kp(0.4402, 0.3543, -0.1592, 0.9995), kp(0.4363, 0.3535, -0.1592, 0.9994),
  kp(0.4324, 0.3527, -0.1592, 0.9995), kp(0.4662, 0.3605, -0.0389, 0.9997),
  kp(0.4269, 0.3526, -0.0119, 0.9991), kp(0.4473, 0.3690, -0.1286, 0.9997),
  kp(0.4329, 0.3655, -0.1259, 0.9995), kp(0.4758, 0.3957,  0.0184, 0.9999),
  kp(0.3795, 0.3682,  0.0736, 0.9997), kp(0.4591, 0.4459, -0.1257, 0.9875),
  kp(0.3377, 0.4061, -0.0845, 0.7068), kp(0.4574, 0.3978, -0.3488, 0.9689),
  kp(0.3798, 0.3890, -0.3389, 0.7931), kp(0.4597, 0.3864, -0.3963, 0.9372),
  kp(0.3889, 0.3840, -0.3860, 0.7572), kp(0.4663, 0.3815, -0.3882, 0.9367),
  kp(0.3933, 0.3797, -0.3748, 0.7577), kp(0.4628, 0.3857, -0.3508, 0.9070),
  kp(0.3924, 0.3825, -0.3402, 0.7313), kp(0.4165, 0.4688, -0.0122, 0.9993),
  kp(0.3526, 0.4601,  0.0122, 0.9997), kp(0.4091, 0.5401, -0.1013, 0.9809),
  kp(0.3472, 0.5169, -0.2218, 0.9513), kp(0.4115, 0.6067,  0.0436, 0.9695),
  kp(0.3563, 0.5840, -0.0814, 0.9778), kp(0.4092, 0.6162,  0.0522, 0.8433),
  kp(0.3635, 0.5911, -0.1181, 0.9143), kp(0.4092, 0.6252, -0.0976, 0.9679),
  kp(0.3430, 0.6060, -0.2679, 0.9725),
]

const POSE_PRESETS: Record<string, PoseKeypoint[]> = {
  "T-Pose":       TPOSE,
  "Arms Up":      mkArmsUp(),
  "Left Up":      mkLeftUp(),
  "Lean":         mkLean(),
  "Dance":        mkDance(),
  "Butterfly 1":  BUTTERFLY_FRAME_80,
  "Butterfly 2":  BUTTERFLY_FRAME_280,
  "Reject 1":     REJECT_FRAME_100,
  "Reject 2":     REJECT_FRAME_260,
}

// ─── VRM expression names (VRM 1.0 spec, auto-migrated from VRM 0.x) ──────────
// Lip-sync: aa i ih ou ee oh   |  Emotions: happy angry sad relaxed surprised
// Blink: blink blinkLeft blinkRight
const EXPRESSIONS = [
  "aa", "ih", "ou", "ee", "oh",
  "happy", "angry", "sad", "relaxed", "surprised",
  "blink", "blinkLeft", "blinkRight", "neutral",
]

// ─── Tuning params ─────────────────────────────────────────────────────────────
const DEFAULTS = { hipTilt: 0.60, torsoLean: 0.50, arms: 0.65, legs: 0.55, lerp: 0.30 }
type Params = typeof DEFAULTS

// ─── Lazy imports ─────────────────────────────────────────────────────────────
let _GLTFLoader: any = null
let _VRMLoaderPlugin: any = null
let _VRMUtils: any = null

async function getVRMDeps() {
  if (!_GLTFLoader) {
    const m = await import("three/examples/jsm/loaders/GLTFLoader.js")
    _GLTFLoader = m.GLTFLoader
  }
  if (!_VRMLoaderPlugin) {
    const m = await import("@pixiv/three-vrm")
    _VRMLoaderPlugin = m.VRMLoaderPlugin
    _VRMUtils        = m.VRMUtils
  }
  return { GLTFLoader: _GLTFLoader, VRMLoaderPlugin: _VRMLoaderPlugin, VRMUtils: _VRMUtils }
}

// ─── Screen ───────────────────────────────────────────────────────────────────
export function AvatarDebugScreen({ navigation }: AppStackScreenProps<"Avatar3DDebug">) {
  const { height: screenH } = useWindowDimensions()
  const statusBarH = StatusBar.currentHeight ?? 44
  const glHeight   = Math.floor(screenH * 0.50)

  const [loading,       setLoading]       = useState(true)
  const [error,         setError]         = useState<string | null>(null)
  const [params,        setParams]        = useState<Params>(DEFAULTS)
  const [activePose,    setActivePose]    = useState("T-Pose")
  const [activeExpr,    setActiveExpr]    = useState<string | null>(null)
  const [debugInfo,     setDebugInfo]     = useState("awaiting pose…")
  const [sessionStatus, setSessionStatus] = useState<string | null>(null)
  const [activeSession, setActiveSession] = useState<string | null>(null)
  const [sessionLoading, setSessionLoading] = useState(false)

  const paramsRef     = useRef<Params>(DEFAULTS)
  const activePoseRef = useRef("T-Pose")
  const activeExprRef = useRef<string | null>(null)
  const activeCtxRef  = useRef(0)
  const rafRef        = useRef(0)
  const debugFrameRef = useRef(0)
  const vrmRef        = useRef<any>(null)
  const cameraRef     = useRef<THREE.PerspectiveCamera | null>(null)

  // Session playback state (lives in ref so animate loop sees latest without re-render)
  const playbackRef = useRef<{
    frames: Array<{ keypoints: number[][] }>
    frameRate: number
    elapsed: number
  }>({ frames: [], frameRate: 30, elapsed: 0 })

  // Camera orbit
  const azRef        = useRef(DEF_AZ)
  const elRef        = useRef(DEF_EL)
  const distRef      = useRef(DEF_DIST)
  const lastPanRef   = useRef<{ x: number; y: number } | null>(null)
  const lastPinchRef = useRef<number | null>(null)
  const lastTapRef   = useRef(0)

  // Scratch quaternion / euler
  const _euler = useRef(new THREE.Euler())
  const _quat  = useRef(new THREE.Quaternion())

  // ── Controls ──────────────────────────────────────────────────────────────
  const adjust = useCallback((key: keyof Params, delta: number) => {
    const clamped = Math.max(0, Math.min(2, Math.round((paramsRef.current[key] + delta) * 100) / 100))
    paramsRef.current = { ...paramsRef.current, [key]: clamped }
    setParams(p => ({ ...p, [key]: clamped }))
  }, [])

  const selectPose = useCallback((name: string) => {
    activePoseRef.current = name; setActivePose(name)
  }, [])

  const selectExpr = useCallback((name: string | null) => {
    // Clear all expressions immediately when switching
    if (vrmRef.current?.expressionManager) {
      EXPRESSIONS.forEach(e => vrmRef.current.expressionManager.setValue(e, 0))
      vrmRef.current.expressionManager.update()
    }
    activeExprRef.current = name; setActiveExpr(name)
  }, [])

  const loadSession = useCallback(async (session: typeof DANCE_SESSIONS[0]) => {
    if (sessionLoading) return
    setSessionLoading(true)
    setSessionStatus(`Fetching ${session.name}…`)
    setActiveSession(null)
    playbackRef.current = { frames: [], frameRate: session.fps, elapsed: 0 }
    try {
      const token = await getToken()
      const res   = await fetch(`${Config.API_URL}/api/ai/pose-extraction/${session.id}`, {
        headers: { Authorization: `Bearer ${token ?? ""}` },
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      const frames: Array<{ keypoints: number[][] }> = data.fullPoseData ?? []
      playbackRef.current = { frames, frameRate: data.frameRate ?? session.fps, elapsed: 0 }
      setActiveSession(session.name)
      setSessionStatus(`▶ ${session.name}  (${frames.length} frames @ ${data.frameRate ?? session.fps} fps)`)
    } catch (e: any) {
      setSessionStatus(`Error: ${String(e).slice(0, 80)}`)
    } finally {
      setSessionLoading(false)
    }
  }, [sessionLoading])

  const stopSession = useCallback(() => {
    playbackRef.current = { frames: [], frameRate: 30, elapsed: 0 }
    setActiveSession(null)
    setSessionStatus(null)
  }, [])

  // ── Camera ────────────────────────────────────────────────────────────────
  const updateCamera = useCallback(() => {
    const cam = cameraRef.current; if (!cam) return
    const az = azRef.current * Math.PI / 180
    const el = elRef.current * Math.PI / 180
    const d  = distRef.current
    cam.position.set(d * Math.sin(el) * Math.sin(az), d * Math.cos(el), d * Math.sin(el) * Math.cos(az))
    cam.lookAt(0, LOOK_Y, 0)
  }, [])

  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder:  () => true,
    onPanResponderGrant: (e) => {
      if (e.nativeEvent.touches.length === 1)
        lastPanRef.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }
    },
    onPanResponderMove: (e) => {
      const t = e.nativeEvent.touches
      if (t.length === 2) {
        const dx = t[0].pageX - t[1].pageX, dy = t[0].pageY - t[1].pageY
        const d  = Math.sqrt(dx * dx + dy * dy)
        if (lastPinchRef.current !== null)
          distRef.current = Math.max(2, Math.min(8, distRef.current + (lastPinchRef.current - d) * 0.01))
        lastPinchRef.current = d; lastPanRef.current = null
      } else if (t.length === 1 && lastPanRef.current) {
        azRef.current += (e.nativeEvent.pageX - lastPanRef.current.x) * 0.5
        elRef.current  = Math.max(10, Math.min(170, elRef.current - (e.nativeEvent.pageY - lastPanRef.current.y) * 0.5))
        lastPanRef.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }
      }
    },
    onPanResponderRelease: () => { lastPanRef.current = null; lastPinchRef.current = null },
  })).current

  const handleDoubleTap = useCallback(() => {
    const now = Date.now()
    if (now - lastTapRef.current < 300) {
      azRef.current = DEF_AZ; elRef.current = DEF_EL; distRef.current = DEF_DIST
    }
    lastTapRef.current = now
  }, [])

  // ── Bone rotation via VRM humanoid normalized API ─────────────────────────
  // VRM normalized bones are always identity at T-pose — no rest quat needed.
  const rigRotation = useCallback((
    name: string,   // VRM humanoid bone name, camelCase (e.g. 'rightUpperArm')
    rot:  { x: number; y: number; z: number } | null | undefined,
    damp  = 1,
    lerp  = 0.3,
  ) => {
    if (!rot || !vrmRef.current) return
    const bone = vrmRef.current.humanoid.getNormalizedBoneNode(name)
    if (!bone) return
    _euler.current.set(rot.x * damp, rot.y * damp, rot.z * damp)
    _quat.current.setFromEuler(_euler.current)
    bone.quaternion.slerp(_quat.current, lerp)
  }, [])

  // ── Apply pose ────────────────────────────────────────────────────────────
  const applyPose = useCallback((kps: PoseKeypoint[]) => {
    if (kps.length < 33 || !vrmRef.current) return
    const p  = paramsRef.current
    const lr = p.lerp

    const lm3 = kps.map(pt => ({ x: pt.x - 0.5, y: pt.y - 0.5, z: pt.z, visibility: pt.visibility }))
    const lm2 = kps.map(pt => ({ x: pt.x,        y: pt.y,        z: pt.z, visibility: pt.visibility }))

    let rig: any
    try { rig = Pose.solve(lm3 as any, lm2 as any, { runtime: "mediapipe", enableLegs: true }) }
    catch { return }
    if (!rig) return

    const LS = kps[11], RS = kps[12], LH = kps[23], RH = kps[24]

    // Hips: use KalidoKit's 3-axis output (includes forward lean, tilt, twist)
    if (rig.Hips?.rotation) {
      rigRotation("hips", rig.Hips.rotation, p.hipTilt, lr)
    } else {
      const hipW    = Math.abs(RH.x - LH.x) + 0.01
      const hipTilt = Math.atan2(LH.y - RH.y, hipW)
      rigRotation("hips", { x: 0, y: 0, z: hipTilt * p.hipTilt }, 1, lr)
    }

    // Spine / chest: KalidoKit's Spine gives 3-axis torso rotation
    if (rig.Spine) {
      rigRotation("spine", rig.Spine, p.torsoLean, lr)
      rigRotation("chest", { x: rig.Spine.x * 0.5, y: rig.Spine.y * 0.5, z: rig.Spine.z * 0.5 }, p.torsoLean, lr)
    } else {
      const smx = (LS.x + RS.x) * 0.5, smy = (LS.y + RS.y) * 0.5
      const hmx = (LH.x + RH.x) * 0.5, hmy = (LH.y + RH.y) * 0.5
      const torsoLean = Math.atan2(smx - hmx, Math.abs(hmy - smy) + 0.01)
      rigRotation("spine", { x: 0, y: 0, z: torsoLean * p.torsoLean * 0.8 }, 1, lr)
      rigRotation("chest", { x: 0, y: 0, z: torsoLean * p.torsoLean * 0.5 }, 1, lr)
    }

    // Neck/head: estimate from nose offset relative to mid-shoulder
    const midShX = (LS.x + RS.x) * 0.5
    const noseOX = kps[0].x - midShX
    rigRotation("neck", { x: -0.1, y: 0, z: noseOX * 1.5 }, 1, lr)
    rigRotation("head", { x: -0.05, y: 0, z: noseOX * 0.8 }, 1, lr)

    // Arms + legs: KalidoKit output maps directly to VRM normalized bone space
    rigRotation("rightUpperArm", rig.RightUpperArm, p.arms, lr)
    rigRotation("rightLowerArm", rig.RightLowerArm, p.arms, lr)
    rigRotation("leftUpperArm",  rig.LeftUpperArm,  p.arms, lr)
    rigRotation("leftLowerArm",  rig.LeftLowerArm,  p.arms, lr)
    rigRotation("rightUpperLeg", rig.RightUpperLeg, p.legs, lr)
    rigRotation("rightLowerLeg", rig.RightLowerLeg, p.legs, lr)
    rigRotation("leftUpperLeg",  rig.LeftUpperLeg,  p.legs, lr)
    rigRotation("leftLowerLeg",  rig.LeftLowerLeg,  p.legs, lr)
    rigRotation("rightFoot",     rig.RightFoot,     p.legs, lr)
    rigRotation("leftFoot",      rig.LeftFoot,      p.legs, lr)

    // Active expression
    const expr = activeExprRef.current
    if (vrmRef.current.expressionManager) {
      if (expr) vrmRef.current.expressionManager.setValue(expr, 1)
    }

    debugFrameRef.current++
    if (debugFrameRef.current % 60 === 0) {
      const rAZ = rig.RightUpperArm?.z?.toFixed(2) ?? "—"
      const lAZ = rig.LeftUpperArm?.z?.toFixed(2)  ?? "—"
      const hX  = rig.Hips?.rotation?.x?.toFixed(2) ?? "—"
      const sZ  = rig.Spine?.z?.toFixed(2) ?? "—"
      setDebugInfo(
        `Hips.x=${hX}  Spine.z=${sZ}\n` +
        `RArm.z=${rAZ}  LArm.z=${lAZ}  frame=${debugFrameRef.current}`
      )
    }
  }, [rigRotation])

  // ── GL context ────────────────────────────────────────────────────────────
  const onContextCreate = useCallback(async (gl: any) => {
    cancelAnimationFrame(rafRef.current)
    const myId = ++activeCtxRef.current

    const { drawingBufferWidth: w, drawingBufferHeight: h } = gl
    const renderer = new Renderer({ gl, width: w, height: h, clearColor: "#0d0d0d" })
    ;(renderer as any).outputColorSpace = "srgb-linear"

    const scene  = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100)
    cameraRef.current = camera
    updateCamera()

    scene.add(new THREE.AmbientLight(0xffffff, 0.9))
    const key  = new THREE.DirectionalLight(0xfff4e0, 1.2); key.position.set(-2, 5, 3);  scene.add(key)
    const fill = new THREE.DirectionalLight(0xd0e8ff, 0.6); fill.position.set(3, 3, -1); scene.add(fill)
    const grid = new THREE.GridHelper(8, 16, 0x222222, 0x181818); grid.position.y = -1;  scene.add(grid)
    scene.add(new THREE.AxesHelper(0.5))

    const clock = new THREE.Clock()

    try {
      const asset = Asset.fromModule(require("../../assets/avatars/vrmcharacter.glb"))
      await asset.downloadAsync()
      if (activeCtxRef.current !== myId) return

      const buf = await (await fetch(asset.localUri!)).arrayBuffer()
      if (activeCtxRef.current !== myId) return

      const { GLTFLoader, VRMLoaderPlugin, VRMUtils } = await getVRMDeps()
      if (activeCtxRef.current !== myId) return

      const loader = new GLTFLoader()
      loader.register((parser: any) => new VRMLoaderPlugin(parser))
      loader.manager.onError = () => {}  // texture load failures are non-fatal

      const gltf = await new Promise<any>((res, rej) => loader.parse(buf, "", res, rej))
      if (activeCtxRef.current !== myId) return

      const vrm = gltf.userData.vrm
      if (!vrm) throw new Error("No VRM data found — not a valid VRM file")

      // VRM 0.x models face -Z; rotate 180° so they face the camera
      VRMUtils.rotateVRM0(vrm)

      // Scale to fit: 1.8 world-units tall, feet on floor grid
      const box = new THREE.Box3().setFromObject(vrm.scene)
      const sz  = new THREE.Vector3(); box.getSize(sz)
      vrm.scene.scale.setScalar(1.8 / sz.y)
      const box2 = new THREE.Box3().setFromObject(vrm.scene)
      vrm.scene.position.y = -box2.min.y - 1

      // Replace MToon with flat colors, then colour body by bone weights
      applyFlatMaterials(vrm.scene)
      applyBodyVertexColors(vrm.scene)

      scene.add(vrm.scene)
      vrmRef.current = vrm
      clock.start()

      const exprNames = Object.keys(vrm.expressionManager?._expressions ?? {})
      console.log(`[VRM] ready  expressions: ${exprNames.join(", ")}`)
      setLoading(false)
    } catch (err: any) {
      console.error("[VRM] load error:", err)
      setError(String(err).slice(0, 180))
      setLoading(false)
    }

    const animate = () => {
      if (activeCtxRef.current !== myId) return
      rafRef.current = requestAnimationFrame(animate)
      updateCamera()
      if (vrmRef.current) {
        const delta = Math.min(clock.getDelta(), 1 / 30)
        const pb    = playbackRef.current
        if (pb.frames.length > 0) {
          pb.elapsed += delta
          const fi    = Math.floor(pb.elapsed * pb.frameRate) % pb.frames.length
          const frame = pb.frames[fi]
          if (frame?.keypoints) {
            const kps = (frame.keypoints as number[][]).map(([x, y, z, v]) => kp(x, y, z, v))
            applyPose(kps)
          }
        } else {
          applyPose(POSE_PRESETS[activePoseRef.current] ?? TPOSE)
        }
        vrmRef.current.update(delta)
      }
      renderer.render(scene, camera)
      ;(gl as any).endFrameEXP()
    }
    animate()
  }, [updateCamera, applyPose])

  React.useEffect(() => () => { cancelAnimationFrame(rafRef.current) }, [])

  if (Platform.OS === "web") {
    return (
      <View style={[s.root, s.center]}>
        <Text style={{ color: "#666" }}>3D view not available on web</Text>
      </View>
    )
  }

  return (
    <View style={s.root}>
      {/* Header */}
      <View style={[s.header, { paddingTop: statusBarH }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Text style={s.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={s.title}>3D Avatar Lab · VRM</Text>
        <View style={s.backBtn} />
      </View>

      {/* Camera preset bar */}
      <View style={s.camRow}>
        {Object.keys(CAM_PRESETS).map(name => (
          <TouchableOpacity key={name} style={s.camBtn}
            onPress={() => { const [az, el] = CAM_PRESETS[name]; azRef.current = az; elRef.current = el }}>
            <Text style={s.camBtnText}>{name}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* 3D viewport */}
      <View style={[s.glWrap, { height: glHeight }]} {...panResponder.panHandlers} onTouchEnd={handleDoubleTap}>
        <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />
        {loading && (
          <View style={s.overlay}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={s.overlayTxt}>Loading VRM…</Text>
          </View>
        )}
        {!!error && (
          <View style={s.overlay}>
            <Text style={s.errorTxt}>{error}</Text>
          </View>
        )}
      </View>

      {/* Controls panel */}
      <ScrollView style={s.panel} contentContainerStyle={s.panelContent}>

        {/* Pose presets */}
        <Text style={s.sectionLabel}>POSE PRESET</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={s.chipRow}>
            {Object.keys(POSE_PRESETS).map(name => (
              <TouchableOpacity key={name}
                style={[s.chip, activePose === name && s.chipOn]}
                onPress={() => selectPose(name)}>
                <Text style={[s.chipTxt, activePose === name && s.chipTxtOn]}>{name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Live session playback */}
        <Text style={s.sectionLabel}>LIVE SESSION PLAYBACK</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={s.chipRow}>
            {DANCE_SESSIONS.map(session => (
              <TouchableOpacity key={session.id}
                style={[s.chip, activeSession === session.name && s.chipOn]}
                onPress={() => loadSession(session)}
                disabled={sessionLoading}>
                <Text style={[s.chipTxt, activeSession === session.name && s.chipTxtOn]}>
                  {session.name}
                </Text>
              </TouchableOpacity>
            ))}
            {activeSession && (
              <TouchableOpacity style={[s.chip, { borderColor: "#fc8181" }]} onPress={stopSession}>
                <Text style={[s.chipTxt, { color: "#fc8181" }]}>■ Stop</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
        {sessionLoading && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
            <ActivityIndicator size="small" color="#63b3ed" />
            <Text style={s.sessionTxt}>{sessionStatus}</Text>
          </View>
        )}
        {!sessionLoading && !!sessionStatus && (
          <Text style={[s.sessionTxt, activeSession ? { color: "#68d391" } : { color: "#fc8181" }]}>
            {sessionStatus}
          </Text>
        )}

        {/* Expression presets */}
        <Text style={s.sectionLabel}>EXPRESSION  (lip-sync · emotions)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={s.chipRow}>
            <TouchableOpacity style={[s.chip, activeExpr === null && s.chipOn]}
              onPress={() => selectExpr(null)}>
              <Text style={[s.chipTxt, activeExpr === null && s.chipTxtOn]}>none</Text>
            </TouchableOpacity>
            {EXPRESSIONS.map(name => (
              <TouchableOpacity key={name}
                style={[s.chip, activeExpr === name && s.chipOn]}
                onPress={() => selectExpr(name)}>
                <Text style={[s.chipTxt, activeExpr === name && s.chipTxtOn]}>{name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Tuning knobs */}
        <Text style={s.sectionLabel}>TUNING</Text>
        {(
          [
            ["hipTilt",   "Hip Tilt  ", "Z rotation on hips bone"],
            ["torsoLean", "Torso Lean", "Z rotation on spine + chest"],
            ["arms",      "Arms Damp ", "upper + lower arm dampener"],
            ["legs",      "Legs Damp ", "upper + lower leg + foot"],
            ["lerp",      "Lerp Speed", "slerp rate per frame"],
          ] as [keyof Params, string, string][]
        ).map(([key, label, hint]) => (
          <View key={key} style={s.paramRow}>
            <View style={s.paramLeft}>
              <Text style={s.paramLabel}>{label}</Text>
              <Text style={s.paramHint}>{hint}</Text>
            </View>
            <View style={s.paramCtrl}>
              <TouchableOpacity style={s.adjBtn} onPress={() => adjust(key, -0.05)}>
                <Text style={s.adjTxt}>−</Text>
              </TouchableOpacity>
              <Text style={s.paramVal}>{params[key].toFixed(2)}</Text>
              <TouchableOpacity style={s.adjBtn} onPress={() => adjust(key, +0.05)}>
                <Text style={s.adjTxt}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        {/* Live output */}
        <Text style={s.sectionLabel}>LIVE BONE OUTPUT  (~1 s)</Text>
        <Text style={s.debugTxt}>{debugInfo}</Text>
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: "#0a0a0a" },
  center:      { alignItems: "center", justifyContent: "center" },
  header:      { backgroundColor: "#111", flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 10 },
  backBtn:     { width: 72 },
  backText:    { color: "#63b3ed", fontSize: 14 },
  title:       { color: "#fff", fontSize: 15, fontWeight: "700" },
  camRow:      { flexDirection: "row", justifyContent: "center", gap: 8, paddingVertical: 6, backgroundColor: "#111", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#222" },
  camBtn:      { paddingHorizontal: 14, paddingVertical: 4, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.07)", borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" },
  camBtnText:  { color: "#ccc", fontSize: 12 },
  glWrap:      { overflow: "hidden" },
  overlay:     { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.75)", gap: 12 },
  overlayTxt:  { color: "#fff", fontSize: 14 },
  errorTxt:    { color: "#ff6b6b", fontSize: 13, textAlign: "center", paddingHorizontal: 24 },
  panel:       { flex: 1, backgroundColor: "#111" },
  panelContent:{ paddingHorizontal: 16, paddingTop: 8 },
  sectionLabel:{ color: "#555", fontSize: 9, fontWeight: "700", letterSpacing: 1.4, marginTop: 14, marginBottom: 6 },
  chipRow:     { flexDirection: "row", gap: 8, paddingBottom: 4 },
  chip:        { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.05)", borderWidth: 1, borderColor: "rgba(255,255,255,0.10)" },
  chipOn:      { backgroundColor: "rgba(99,179,237,0.15)", borderColor: "#63b3ed" },
  chipTxt:     { color: "#888", fontSize: 13 },
  chipTxtOn:   { color: "#63b3ed" },
  paramRow:    { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#1e1e1e" },
  paramLeft:   { flex: 1 },
  paramLabel:  { color: "#ccc", fontSize: 13 },
  paramHint:   { color: "#444", fontSize: 10, marginTop: 1 },
  paramCtrl:   { flexDirection: "row", alignItems: "center", gap: 10 },
  adjBtn:      { width: 30, height: 30, borderRadius: 15, backgroundColor: "#222", alignItems: "center", justifyContent: "center" },
  adjTxt:      { color: "#fff", fontSize: 17, fontWeight: "600" },
  paramVal:    { color: "#63b3ed", fontSize: 14, fontWeight: "600", width: 40, textAlign: "center" },
  debugTxt:    { color: "#555", fontSize: 11, lineHeight: 18 },
  sessionTxt:  { color: "#888", fontSize: 11, marginTop: 4, lineHeight: 16 },
})
