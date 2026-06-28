/**
 * VRM 3D avatar embedded in the video reel card.
 * Syncs the avatar to extracted pose keypoints matched to video currentTime.
 * Uses @pixiv/three-vrm — KalidoKit maps correctly to VRM normalized bones.
 */
import React, { useRef, useEffect, useCallback, useState } from "react"
import {
  View, StyleSheet, PanResponder, ActivityIndicator, Text, Platform, TouchableOpacity,
} from "react-native"
import { GLView } from "expo-gl"
import * as THREE from "three"
import { Renderer } from "expo-three"
import { Asset } from "expo-asset"
import { Pose } from "kalidokit"
import type { PoseLandmarks, PoseKeypoint, BoneRotations } from "@/services/poseDetection"

// VRM humanoid bone names used for skeleton debug overlay
const VRM_SKEL_BONES = [
  "hips",          // 0
  "spine",         // 1
  "chest",         // 2
  "neck",          // 3
  "head",          // 4
  "rightUpperArm", // 5
  "rightLowerArm", // 6
  "leftUpperArm",  // 7
  "leftLowerArm",  // 8
  "rightUpperLeg", // 9
  "rightLowerLeg", // 10
  "leftUpperLeg",  // 11
  "leftLowerLeg",  // 12
] as const

const VRM_SKEL_CONNECTIONS: [number, number][] = [
  [0,1],[1,2],[2,3],[3,4],  // spine chain
  [2,5],[5,6],              // right arm
  [2,7],[7,8],              // left arm
  [0,9],[9,10],             // right leg
  [0,11],[11,12],           // left leg
]

const N_SKEL_BONES = VRM_SKEL_BONES.length

THREE.ColorManagement.enabled = false

// ─── Noise suppression ────────────────────────────────────────────────────────
const _oL = console.log
console.log = (...a: any[]) => {
  if (typeof a[0] === "string" && a[0].startsWith("EXGL:")) return; _oL(...a)
}
const _oE = console.error
console.error = (...a: any[]) => {
  if (typeof a[0] === "string" && a[0].includes("GLTFLoader")) return; _oE(...a)
}

// ─── Material colours (same as AvatarDebugScreen) ────────────────────────────
function colorForMat(name: string): number {
  const n = name.toUpperCase()
  if (n.includes("_HAIR"))                        return 0x1a0a0a
  if (n.includes("HIGHLIGHT"))                    return 0xffffff
  if (n.includes("IRIS"))                         return 0x8b1a1a
  if (n.includes("MOUTH") || n.includes("LIP"))   return 0xd47070
  if (n.includes("BODY"))                         return 0xf5f5f5  // white clothing fallback
  if (n.includes("_CLOTH"))                       return 0xf0f0f0  // white shoes
  if (n.includes("_SKIN") || n.includes("_FACE")) return 0xffe0c0
  return 0x3a3a3a
}

function applyFlatMaterials(scene: THREE.Object3D) {
  scene.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return
    const mesh = obj as THREE.Mesh
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    const next = mats.map((m: any) => {
      const mat = new THREE.MeshLambertMaterial({ color: colorForMat(m.name ?? "") })
      mat.name = m.name ?? ""
      return mat
    })
    mesh.material = next.length === 1 ? next[0] : next
  })
}

const HAND_BONE_RE = /J_Bip_[LR]_(Hand|Index|Little|Middle|Ring|Thumb)/i

function applyBodyVertexColors(scene: THREE.Object3D) {
  scene.traverse((obj: any) => {
    if (!obj.isSkinnedMesh) return
    const mesh  = obj as THREE.SkinnedMesh
    const mat   = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
    const n     = ((mat as any).name ?? "").toUpperCase()
    if (!n.includes("BODY") || !n.includes("SKIN")) return
    const geo   = mesh.geometry
    const si    = geo.attributes.skinIndex  as THREE.BufferAttribute
    const sw    = geo.attributes.skinWeight as THREE.BufferAttribute
    const bones = mesh.skeleton?.bones
    if (!si || !sw || !bones) return
    const count  = geo.attributes.position.count
    const colors = new Float32Array(count * 3)
    const [sR, sG, sB] = [1.0,  0.878, 0.753]
    const [cR, cG, cB] = [0.96, 0.96,  0.96 ]
    for (let i = 0; i < count; i++) {
      let skin = false
      for (let s = 0; s < 4; s++) {
        const bi = s === 0 ? si.getX(i) : s === 1 ? si.getY(i) : s === 2 ? si.getZ(i) : si.getW(i)
        const wt = s === 0 ? sw.getX(i) : s === 1 ? sw.getY(i) : s === 2 ? sw.getZ(i) : sw.getW(i)
        if (wt > 0.05 && bones[bi] && HAND_BONE_RE.test(bones[bi].name)) { skin = true; break }
      }
      const [r, g, b] = skin ? [sR, sG, sB] : [cR, cG, cB]
      colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3))
    const lm = mat as THREE.MeshLambertMaterial
    lm.vertexColors = true; lm.color.setRGB(1, 1, 1); lm.needsUpdate = true
  })
}

// ─── Camera defaults ──────────────────────────────────────────────────────────
const DEF_AZ = -25, DEF_EL = 78, DEF_DIST = 3.5, LOOK_Y = 0.9

// ─── Lazy VRM deps ────────────────────────────────────────────────────────────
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

// ─── Helpers ─────────────────────────────────────────────────────────────────
/** Find the frame index closest to timeSeconds (pose.timestamp in ms). */
function seekFrameIndex(poses: PoseLandmarks[], timeSeconds: number): number {
  if (!poses.length) return 0
  const timeMs = timeSeconds * 1000
  let best = 0
  for (let i = 1; i < poses.length; i++) {
    if (Math.abs(poses[i].timestamp - timeMs) < Math.abs(poses[best].timestamp - timeMs)) best = i
    if (poses[i].timestamp > timeMs + 300) break
  }
  return best
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface Props {
  poses: PoseLandmarks[]
  currentTime: number
  isPlaying: boolean
  playbackSpeed: number
  isLooping: boolean
  loopStart: number
  loopEnd: number
  isMirrored: boolean
}

// ─── Component ────────────────────────────────────────────────────────────────
export function DanceBuddy3DPlayground({ poses, currentTime, isPlaying, playbackSpeed, isMirrored }: Props) {
  const [loading,      setLoading]      = useState(true)
  const [error,        setError]        = useState<string | null>(null)
  const [showSkeleton, setShowSkeleton] = useState(false)

  const vrmRef        = useRef<any>(null)
  const rendererRef   = useRef<any>(null)
  const sceneRef      = useRef<THREE.Scene | null>(null)
  const cameraRef     = useRef<THREE.PerspectiveCamera | null>(null)
  const rafRef        = useRef(0)
  const activeCtxRef  = useRef(0)

  // Skeleton debug overlay refs
  const skelDotsRef  = useRef<THREE.Points | null>(null)
  const skelLinesRef = useRef<THREE.LineSegments | null>(null)
  const skelWPos     = useRef(new THREE.Vector3())
  const showSkelRef  = useRef(false)

  const posesRef        = useRef(poses)
  const isMirroredRef   = useRef(isMirrored)
  const isPlayingRef    = useRef(isPlaying)
  const playbackSpeedRef = useRef(playbackSpeed)
  // Frame playback: frameIdxRef advances via clock delta; initialised from currentTime once poses arrive
  const frameIdxRef     = useRef(0)
  const frameRateRef    = useRef(30)

  useEffect(() => {
    const prev = posesRef.current
    posesRef.current = poses
    // Seek to the frame matching currentTime whenever poses change (first load or swap)
    if (poses.length && poses !== prev) {
      frameIdxRef.current = seekFrameIndex(poses, currentTime)
    }
  }, [poses, currentTime])
  useEffect(() => { isMirroredRef.current    = isMirrored },     [isMirrored])
  useEffect(() => { isPlayingRef.current     = isPlaying },       [isPlaying])
  useEffect(() => { playbackSpeedRef.current = playbackSpeed },   [playbackSpeed])
  useEffect(() => {
    showSkelRef.current = showSkeleton
    if (skelDotsRef.current)  skelDotsRef.current.visible  = showSkeleton
    if (skelLinesRef.current) skelLinesRef.current.visible = showSkeleton
  }, [showSkeleton])

  const _euler = useRef(new THREE.Euler())
  const _quat  = useRef(new THREE.Quaternion())

  // Camera orbit
  const azRef        = useRef(DEF_AZ)
  const elRef        = useRef(DEF_EL)
  const distRef      = useRef(DEF_DIST)
  const lastPanRef   = useRef<{ x: number; y: number } | null>(null)
  const lastPinchRef = useRef<number | null>(null)
  const lastTapRef   = useRef(0)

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

  const LERP = 0.55  // higher = more responsive, less smooth

  // ── Apply pre-computed bone quaternions (analytical IK path) ──────────────
  const applyBoneRotations = useCallback((rot: BoneRotations, mirrored: boolean) => {
    if (!vrmRef.current) return
    const vrm = vrmRef.current
    const mx = mirrored ? -1 : 1

    const applyQ = (name: string, q: { x:number; y:number; z:number; w:number } | undefined) => {
      if (!q) return
      const bone = vrm.humanoid.getNormalizedBoneNode(name)
      if (!bone) return
      _quat.current.set(mx * q.x, q.y, q.z, q.w)
      bone.quaternion.slerp(_quat.current, LERP)
    }

    // Hips: strip Y rotation (global facing) so avatar always faces camera.
    // Only keep X and Z components (forward lean / side lean).
    const applyHips = (q: { x:number; y:number; z:number; w:number } | undefined) => {
      if (!q) return
      const bone = vrm.humanoid.getNormalizedBoneNode("hips")
      if (!bone) return
      // Reconstruct quaternion with Y=0 then re-normalise
      const mag = Math.sqrt(q.x*q.x + q.z*q.z + q.w*q.w) || 1
      _quat.current.set(mx * q.x / mag, 0, q.z / mag, q.w / mag)
      bone.quaternion.slerp(_quat.current, LERP)
    }

    if (mirrored) {
      applyHips(rot.hips)
      applyQ("spine",         rot.spine)
      applyQ("chest",         rot.chest)
      applyQ("neck",          rot.neck)
      applyQ("head",          rot.head)
      applyQ("rightUpperArm", rot.leftUpperArm)
      applyQ("rightLowerArm", rot.leftLowerArm)
      applyQ("leftUpperArm",  rot.rightUpperArm)
      applyQ("leftLowerArm",  rot.rightLowerArm)
      applyQ("rightUpperLeg", rot.leftUpperLeg)
      applyQ("rightLowerLeg", rot.leftLowerLeg)
      applyQ("leftUpperLeg",  rot.rightUpperLeg)
      applyQ("leftLowerLeg",  rot.rightLowerLeg)
    } else {
      applyHips(rot.hips)
      applyQ("spine",         rot.spine)
      applyQ("chest",         rot.chest)
      applyQ("neck",          rot.neck)
      applyQ("head",          rot.head)
      applyQ("rightUpperArm", rot.rightUpperArm)
      applyQ("rightLowerArm", rot.rightLowerArm)
      applyQ("leftUpperArm",  rot.leftUpperArm)
      applyQ("leftLowerArm",  rot.leftLowerArm)
      applyQ("rightUpperLeg", rot.rightUpperLeg)
      applyQ("rightLowerLeg", rot.rightLowerLeg)
      applyQ("leftUpperLeg",  rot.leftUpperLeg)
      applyQ("leftLowerLeg",  rot.leftLowerLeg)
    }
  }, [])

  // ── Bone rotation via Euler angles (KalidoKit fallback) ───────────────────
  const rigRotation = useCallback((
    name: string,
    rot:  { x: number; y: number; z: number } | null | undefined,
    damp  = 1,
    lerp  = LERP,
  ) => {
    if (!rot || !vrmRef.current) return
    const bone = vrmRef.current.humanoid.getNormalizedBoneNode(name)
    if (!bone) return
    _euler.current.set(rot.x * damp, rot.y * damp, rot.z * damp)
    _quat.current.setFromEuler(_euler.current)
    bone.quaternion.slerp(_quat.current, lerp)
  }, [])

  // ── Apply one pose frame (uses bone rotations if available, else KalidoKit) ─
  const applyPose = useCallback((frame: PoseLandmarks, mirrored: boolean) => {
    if (!vrmRef.current) return

    // Fast path: use pre-computed analytical-IK bone rotations
    if (frame.boneRotations) {
      applyBoneRotations(frame.boneRotations, mirrored)
      return
    }

    // Fallback: KalidoKit heuristic (old videos without boneRotations)
    const kps = frame.landmarks
    if (!kps || kps.length < 33) return
    const pts = mirrored ? kps.map(k => ({ ...k, x: 1 - k.x })) : kps
    const lm3 = pts.map(pt => ({ x: pt.x - 0.5, y: pt.y - 0.5, z: pt.z, visibility: pt.visibility }))
    const lm2 = pts.map(pt => ({ x: pt.x,        y: pt.y,        z: pt.z, visibility: pt.visibility }))

    let rig: any
    try { rig = Pose.solve(lm3 as any, lm2 as any, { runtime: "mediapipe", enableLegs: true }) }
    catch { return }
    if (!rig) return

    const LS = pts[11], RS = pts[12], LH = pts[23], RH = pts[24]

    if (rig.Hips?.rotation) rigRotation("hips", rig.Hips.rotation, 0.60)
    if (rig.Spine) {
      rigRotation("spine", rig.Spine, 0.40)
      rigRotation("chest", { x: rig.Spine.x*0.5, y: rig.Spine.y*0.5, z: rig.Spine.z*0.5 }, 0.40)
    }
    const midShX = (LS.x + RS.x) * 0.5
    const noseOX = pts[0].x - midShX
    rigRotation("neck", { x: -0.1, y: 0, z: noseOX * 1.5 })
    rigRotation("head", { x: -0.05, y: 0, z: noseOX * 0.8 })
    rigRotation("rightUpperArm", rig.RightUpperArm, 0.65)
    rigRotation("rightLowerArm", rig.RightLowerArm, 0.65)
    rigRotation("leftUpperArm",  rig.LeftUpperArm,  0.65)
    rigRotation("leftLowerArm",  rig.LeftLowerArm,  0.65)
    rigRotation("rightUpperLeg", rig.RightUpperLeg, 0.55)
    rigRotation("rightLowerLeg", rig.RightLowerLeg, 0.55)
    rigRotation("leftUpperLeg",  rig.LeftUpperLeg,  0.55)
    rigRotation("leftLowerLeg",  rig.LeftLowerLeg,  0.55)
  }, [applyBoneRotations, rigRotation])

  // ── Skeleton debug overlay — reads actual VRM bone world positions ────────
  // This perfectly aligns with the avatar because it samples the bones directly
  // after bone rotations are applied, showing exactly what the skeleton is doing.
  const updateVRMSkeleton = useCallback(() => {
    const vrm   = vrmRef.current
    const dots  = skelDotsRef.current
    const lines = skelLinesRef.current
    if (!vrm || !dots || !lines) return

    const dotPos  = dots.geometry.attributes.position.array  as Float32Array
    const linePos = lines.geometry.attributes.position.array as Float32Array
    const wp = skelWPos.current

    VRM_SKEL_BONES.forEach((name, i) => {
      const bone = vrm.humanoid.getNormalizedBoneNode(name)
      if (bone) {
        bone.getWorldPosition(wp)
        dotPos[i * 3]     = wp.x
        dotPos[i * 3 + 1] = wp.y
        dotPos[i * 3 + 2] = wp.z
      }
    })
    dots.geometry.attributes.position.needsUpdate = true

    let li = 0
    for (const [a, b] of VRM_SKEL_CONNECTIONS) {
      linePos[li++] = dotPos[a*3];     linePos[li++] = dotPos[a*3+1]; linePos[li++] = dotPos[a*3+2]
      linePos[li++] = dotPos[b*3];     linePos[li++] = dotPos[b*3+1]; linePos[li++] = dotPos[b*3+2]
    }
    lines.geometry.attributes.position.needsUpdate = true
  }, [])

  // ── GL context ────────────────────────────────────────────────────────────
  const onContextCreate = useCallback(async (gl: any) => {
    cancelAnimationFrame(rafRef.current)
    const myId = ++activeCtxRef.current

    const { drawingBufferWidth: w, drawingBufferHeight: h } = gl
    const renderer = new Renderer({ gl, width: w, height: h, clearColor: "#0d0d0d" })
    ;(renderer as any).outputColorSpace = "srgb-linear"
    rendererRef.current = renderer

    const scene  = new THREE.Scene()
    sceneRef.current = scene
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100)
    cameraRef.current = camera
    updateCamera()

    scene.add(new THREE.AmbientLight(0xffffff, 0.9))
    const key  = new THREE.DirectionalLight(0xfff4e0, 1.2); key.position.set(-2, 5, 3);  scene.add(key)
    const fill = new THREE.DirectionalLight(0xd0e8ff, 0.6); fill.position.set(3, 3, -1); scene.add(fill)
    const grid = new THREE.GridHelper(8, 16, 0x222222, 0x181818); grid.position.y = -1;  scene.add(grid)

    // ── Skeleton debug overlay geometry (VRM bone positions) ─────────────────
    const dotGeo  = new THREE.BufferGeometry()
    dotGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N_SKEL_BONES * 3), 3))
    const dotMat  = new THREE.PointsMaterial({ color: 0x00ff88, size: 0.08, depthTest: false })
    const skelDots = new THREE.Points(dotGeo, dotMat)
    skelDots.visible = false
    skelDots.renderOrder = 999
    scene.add(skelDots)
    skelDotsRef.current = skelDots

    const lineGeo = new THREE.BufferGeometry()
    lineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(VRM_SKEL_CONNECTIONS.length * 2 * 3), 3))
    const lineMat = new THREE.LineBasicMaterial({ color: 0x00ff88, depthTest: false, linewidth: 2 })
    const skelLines = new THREE.LineSegments(lineGeo, lineMat)
    skelLines.visible = false
    skelLines.renderOrder = 998
    scene.add(skelLines)
    skelLinesRef.current = skelLines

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
      loader.manager.onError = () => {}

      const gltf = await new Promise<any>((res, rej) => loader.parse(buf, "", res, rej))
      if (activeCtxRef.current !== myId) return

      const vrm = gltf.userData.vrm
      if (!vrm) throw new Error("Not a valid VRM file")

      VRMUtils.rotateVRM0(vrm)

      const box = new THREE.Box3().setFromObject(vrm.scene)
      const sz  = new THREE.Vector3(); box.getSize(sz)
      vrm.scene.scale.setScalar(1.8 / sz.y)
      const box2 = new THREE.Box3().setFromObject(vrm.scene)
      vrm.scene.position.y = -box2.min.y - 1

      applyFlatMaterials(vrm.scene)
      applyBodyVertexColors(vrm.scene)

      scene.add(vrm.scene)
      vrmRef.current = vrm
      clock.start()
      setLoading(false)
    } catch (err: any) {
      console.error("[VRM]", err)
      setError(String(err).slice(0, 160))
      setLoading(false)
    }

    const animate = () => {
      if (activeCtxRef.current !== myId) return
      rafRef.current = requestAnimationFrame(animate)
      updateCamera()
      if (vrmRef.current) {
        const delta = Math.min(clock.getDelta(), 1 / 15)
        const poses = posesRef.current
        if (poses.length > 0) {
          if (isPlayingRef.current) {
            // Advance frame index by elapsed time × playback speed
            const advance = delta * frameRateRef.current * (playbackSpeedRef.current || 1)
            frameIdxRef.current = (frameIdxRef.current + advance) % poses.length
          }
          const frame = poses[Math.floor(frameIdxRef.current)]
          if (frame) applyPose(frame, isMirroredRef.current)
        }
        vrmRef.current.update(delta)
        if (showSkelRef.current) updateVRMSkeleton()
      }
      renderer.render(scene, camera)
      ;(gl as any).endFrameEXP()
    }
    animate()
  }, [updateCamera, applyPose, applyBoneRotations, updateVRMSkeleton])

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current)
    activeCtxRef.current++  // invalidate any in-flight GL operations
    // Dispose VRM scene to free GPU memory and prevent crash on re-open
    if (vrmRef.current) {
      try {
        vrmRef.current.scene.traverse((obj: any) => {
          if (obj.geometry) obj.geometry.dispose()
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
            mats.forEach((m: any) => { if (m.dispose) m.dispose() })
          }
        })
      } catch {}
      vrmRef.current = null
    }
    // Dispose skeleton geometry
    skelDotsRef.current?.geometry.dispose()
    skelLinesRef.current?.geometry.dispose()
    // Dispose renderer
    try { rendererRef.current?.dispose?.() } catch {}
    rendererRef.current = null
    sceneRef.current = null
  }, [])

  if (Platform.OS === "web") {
    return (
      <View style={[s.root, s.center]}>
        <Text style={{ color: "#666" }}>3D not available on web</Text>
      </View>
    )
  }

  return (
    <View style={s.root} {...panResponder.panHandlers} onTouchEnd={handleDoubleTap}>
      <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />
      {loading && (
        <View style={s.overlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={s.overlayTxt}>Loading avatar…</Text>
        </View>
      )}
      {!!error && (
        <View style={s.overlay}>
          <Text style={s.errorTxt}>{error}</Text>
        </View>
      )}
      {!loading && !error && (
        <TouchableOpacity
          style={[s.skelBtn, showSkeleton && s.skelBtnActive]}
          onPress={() => setShowSkeleton(v => !v)}
        >
          <Text style={s.skelBtnTxt}>🦴 {showSkeleton ? "Hide" : "Skeleton"}</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

const s = StyleSheet.create({
  root:         { flex: 1, backgroundColor: "#0d0d0d" },
  center:       { alignItems: "center", justifyContent: "center" },
  overlay:      { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.75)", gap: 12 },
  overlayTxt:   { color: "#fff", fontSize: 13 },
  errorTxt:     { color: "#ff6b6b", fontSize: 12, textAlign: "center", paddingHorizontal: 20 },
  skelBtn:      { position: "absolute", bottom: 16, left: 16, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: "#333" },
  skelBtnActive:{ borderColor: "#00ff88", backgroundColor: "rgba(0,255,136,0.15)" },
  skelBtnTxt:   { color: "#fff", fontSize: 12 },
})
