import { useRef, useCallback } from "react"
import * as THREE from "three"
import { Pose } from "kalidokit"
import { PoseKeypoint } from "@/services/poseDetection"

// KalidoKit bone name → actual bone name in our GLB
// Confirmed from logs: bones are named "mixamorigHips" (no colon, no space)
const KALIDOKIT_TO_MIXAMO: Record<string, string> = {
  Hips:         "mixamorigHips",
  Spine:        "mixamorigSpine",
  Chest:        "mixamorigSpine2",
  Neck:         "mixamorigNeck",
  Head:         "mixamorigHead",
  LeftUpperArm: "mixamorigLeftArm",
  LeftLowerArm: "mixamorigLeftForeArm",
  LeftHand:     "mixamorigLeftHand",
  RightUpperArm:"mixamorigRightArm",
  RightLowerArm:"mixamorigRightForeArm",
  RightHand:    "mixamorigRightHand",
  LeftUpperLeg: "mixamorigLeftUpLeg",
  LeftLowerLeg: "mixamorigLeftLeg",
  LeftFoot:     "mixamorigLeftFoot",
  RightUpperLeg:"mixamorigRightUpLeg",
  RightLowerLeg:"mixamorigRightLeg",
  RightFoot:    "mixamorigRightFoot",
}

export function usePoseRetargeting() {
  const bonesRef = useRef<Map<string, THREE.Bone>>(new Map())  // kalidokit name → bone
  const isReadyRef = useRef(false)
  const frameRef = useRef(0)

  const _euler = useRef(new THREE.Euler())
  const _quat = useRef(new THREE.Quaternion())
  const _target = useRef(new THREE.Vector3())

  const initSkeleton = useCallback((gltf: any) => {
    const map = new Map<string, THREE.Bone>()

    const boneNames: string[] = []
    gltf.scene.traverse((obj: THREE.Object3D) => {
      if ((obj as THREE.Bone).isBone) boneNames.push(obj.name)
    })
    console.log("[Retargeting] bones in GLB:", boneNames.join(", "))

    for (const [kalidoName, mixamoName] of Object.entries(KALIDOKIT_TO_MIXAMO)) {
      const bone = gltf.scene.getObjectByName(mixamoName) as THREE.Bone | undefined
      if (bone) {
        map.set(kalidoName, bone)
      } else {
        console.warn(`[Retargeting] missing: ${mixamoName} (for ${kalidoName})`)
      }
    }

    bonesRef.current = map
    isReadyRef.current = true
    console.log(`[Retargeting] ready — ${map.size} bones mapped`)
  }, [])

  const rigRotation = useCallback((
    kalidoName: string,
    rotation: { x: number; y: number; z: number } | null | undefined,
    dampener = 1,
    lerpAmount = 0.3,
  ) => {
    if (!rotation) return
    const bone = bonesRef.current.get(kalidoName)
    if (!bone) return
    _euler.current.set(
      rotation.x * dampener,
      rotation.y * dampener,
      rotation.z * dampener,
      "XYZ",  // KalidoKit outputs XYZ euler order
    )
    _quat.current.setFromEuler(_euler.current)
    bone.quaternion.slerp(_quat.current, lerpAmount)
  }, [])

  const rigPosition = useCallback((
    kalidoName: string,
    position: { x: number; y: number; z: number } | null | undefined,
    dampener = 1,
    lerpAmount = 0.07,
  ) => {
    if (!position) return
    const bone = bonesRef.current.get(kalidoName)
    if (!bone) return
    _target.current.set(
      position.x * dampener,
      position.y * dampener,
      position.z * dampener,
    )
    bone.position.lerp(_target.current, lerpAmount)
  }, [])

  const applyPose = useCallback((keypoints: PoseKeypoint[], isMirrored: boolean) => {
    if (!isReadyRef.current) return
    frameRef.current++

    if (keypoints.length < 33) return

    // KalidoKit Pose.solve first arg (lm3d) is used for all 3-D geometry:
    //   – arms:  findRotation uses atan2(Δy, Δx), correct when Y goes DOWN
    //   – legs:  getSphericalCoords with remap {x:"y",y:"z",z:"x"} gives phi=0
    //            (= neutral down) only when the "straight down" direction has
    //            a positive Y component — i.e. screen-Y convention (Y↓)
    //   – hips:  rollPitchYaw uses only X and Z for yaw, so Y doesn't matter
    //
    // Keep Y going DOWN (same as screen space) — just shift both axes to be
    // centred around 0 so KalidoKit's numeric thresholds (e.g. y > 0.1 offscreen
    // check) fire at sensible screen positions instead of at the raw 0-1 edges.
    const lm3d = keypoints.map((kp) => ({
      x: kp.x - 0.5,    // centre around 0
      y: kp.y - 0.5,    // centre Y, keep Y going DOWN (screen convention)
      z: kp.z,
      visibility: kp.visibility,
    }))
    const lm2d = keypoints.map((kp) => ({
      x: kp.x,
      y: kp.y,
      z: kp.z,
      visibility: kp.visibility,
    }))

    let riggedPose: any
    try {
      riggedPose = Pose.solve(lm3d as any, lm2d as any, {
        runtime: "mediapipe",
        enableLegs: true,
      })
    } catch (e) {
      return
    }
    if (!riggedPose) return

    const mirrorX = isMirrored ? -1 : 1

    // Diagnostic every 2s
    if (frameRef.current % 120 === 1) {
      const r = riggedPose.Hips?.rotation
      const p = riggedPose.Hips?.position
      console.log(
        `[Retargeting] frame ${frameRef.current} | mirror=${isMirrored}`,
        `| Hips rot=(${r?.x?.toFixed(2)},${r?.y?.toFixed(2)},${r?.z?.toFixed(2)})`,
        `| Hips pos=(${p?.x?.toFixed(3)},${p?.y?.toFixed(3)},${p?.z?.toFixed(3)})`,
      )
    }

    // Hips — rotation only. KalidoKit position values are in viewport-normalised units
    // that don't convert cleanly to Mixamo bone local space (the scene root has a 0.01
    // cm-to-m scale factor baked in), so applying rigPosition here collapses the mesh.
    rigRotation("Hips", riggedPose.Hips?.rotation, 0.7)

    // Spine / chest
    rigRotation("Chest", riggedPose.Spine, 0.25)
    rigRotation("Spine", riggedPose.Spine, 0.45)

    // Arms — mirror swaps left/right
    if (isMirrored) {
      rigRotation("RightUpperArm", riggedPose.LeftUpperArm,  1)
      rigRotation("RightLowerArm", riggedPose.LeftLowerArm,  1)
      rigRotation("LeftUpperArm",  riggedPose.RightUpperArm, 1)
      rigRotation("LeftLowerArm",  riggedPose.RightLowerArm, 1)
      rigRotation("RightUpperLeg", riggedPose.LeftUpperLeg,  1)
      rigRotation("RightLowerLeg", riggedPose.LeftLowerLeg,  1)
      rigRotation("LeftUpperLeg",  riggedPose.RightUpperLeg, 1)
      rigRotation("LeftLowerLeg",  riggedPose.RightLowerLeg, 1)
    } else {
      rigRotation("RightUpperArm", riggedPose.RightUpperArm, 1)
      rigRotation("RightLowerArm", riggedPose.RightLowerArm, 1)
      rigRotation("LeftUpperArm",  riggedPose.LeftUpperArm,  1)
      rigRotation("LeftLowerArm",  riggedPose.LeftLowerArm,  1)
      rigRotation("RightUpperLeg", riggedPose.RightUpperLeg, 1)
      rigRotation("RightLowerLeg", riggedPose.RightLowerLeg, 1)
      rigRotation("LeftUpperLeg",  riggedPose.LeftUpperLeg,  1)
      rigRotation("LeftLowerLeg",  riggedPose.LeftLowerLeg,  1)
    }
  }, [rigRotation, rigPosition])

  return { initSkeleton, applyPose, isReady: isReadyRef }
}
