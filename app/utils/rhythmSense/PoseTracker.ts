import { MutableRefObject } from "react"
import type { Camera as ExpoCamera } from "expo-camera"
import * as poseDetection from "@tensorflow-models/pose-detection"
import { Pose } from "@tensorflow-models/pose-detection"
import * as tf from "@tensorflow/tfjs"
import { decodeJpeg } from "@tensorflow/tfjs-react-native"

import { DEFAULT_CAPTURE_INTERVAL_MS, GESTURE_KEYPOINTS, MOTION_THRESHOLD } from "./constants"
import type { GestureMotionEvent, RhythmGestureType } from "./types"

type PoseListener = (pose: Pose | null) => void
type GestureListener = (event: GestureMotionEvent) => void

interface PoseTrackerOptions {
  gesture: RhythmGestureType
  mirror?: boolean
  captureIntervalMs?: number
}

const TF_BACKEND = "rn-webgl"

async function ensureTfReady() {
  if (!tf.backend()) {
    await tf.ready()
  }
  if (tf.getBackend() !== TF_BACKEND) {
    try {
      await tf.setBackend(TF_BACKEND)
    } catch (error) {
      console.warn("[RhythmSense] falling back to cpu backend", error)
      await tf.setBackend("cpu")
    }
  }
}

function base64ToUint8Array(base64: string) {
  const cleaned = base64.replace(/(\r\n|\n|\r)/gm, "")
  const len = cleaned.length
  const bytes = new Uint8Array(len / 4 * 3)
  let p = 0
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

  const decode = (c: string) => {
    if (c === "=") return 0
    const index = chars.indexOf(c)
    return index >= 0 ? index : 0
  }

  for (let i = 0; i < len; i += 4) {
    const encoded1 = decode(cleaned.charAt(i))
    const encoded2 = decode(cleaned.charAt(i + 1))
    const encoded3 = decode(cleaned.charAt(i + 2))
    const encoded4 = decode(cleaned.charAt(i + 3))

    bytes[p++] = (encoded1 << 2) | (encoded2 >> 4)
    if (cleaned.charAt(i + 2) !== "=") {
      bytes[p++] = ((encoded2 & 15) << 4) | (encoded3 >> 2)
    }
    if (cleaned.charAt(i + 3) !== "=") {
      bytes[p++] = ((encoded3 & 3) << 6) | encoded4
    }
  }

  return bytes.subarray(0, p)
}

export class PoseTracker {
  private detector?: poseDetection.PoseDetector
  private listeners = new Set<PoseListener>()
  private gestureListeners = new Set<GestureListener>()
  private isActive = false
  private timer?: ReturnType<typeof setTimeout>
  private lastPose: Pose | null = null
  private lastGestureTimestamp = 0

  constructor(
    private cameraRef: MutableRefObject<ExpoCamera | null>,
    private options: PoseTrackerOptions,
  ) {}

  async start() {
    if (this.isActive) return
    this.isActive = true
    await ensureTfReady()
    this.detector =
      this.detector ??
      (await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, {
        modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
      }))
    this.loop()
  }

  stop() {
    this.isActive = false
    if (this.timer) clearTimeout(this.timer)
  }

  dispose() {
    this.stop()
    this.detector?.dispose()
    this.detector = undefined
  }

  onPose(listener: PoseListener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  onGesture(listener: GestureListener) {
    this.gestureListeners.add(listener)
    return () => this.gestureListeners.delete(listener)
  }

  private async loop() {
    if (!this.isActive) return
    const camera = this.cameraRef.current
    try {
      if (camera) {
        const photo = await camera.takePictureAsync({
          skipProcessing: true,
          quality: 0.3,
          base64: true,
        })
        if (photo?.base64 && this.detector) {
          const bytes = base64ToUint8Array(photo.base64)
          const tensor = decodeJpeg(bytes)
          const poses = await this.detector.estimatePoses(tensor, {
            flipHorizontal: this.options.mirror ?? true,
          })
          tf.dispose(tensor)

          const pose = poses[0] ?? null
          this.lastPose = pose
          this.listeners.forEach((listener) => listener(pose))

          if (pose) {
            const gesture = this.detectGesture(pose)
            if (gesture) {
              this.gestureListeners.forEach((listener) => listener(gesture))
            }
          }
        }
      }
    } catch (error) {
      console.warn("[RhythmSense] pose capture failed", error)
    }

    const interval = this.options.captureIntervalMs ?? DEFAULT_CAPTURE_INTERVAL_MS
    this.timer = setTimeout(() => this.loop(), interval)
  }

  private detectGesture(pose: Pose): GestureMotionEvent | null {
    const { gesture } = this.options
    const keypoints = pose.keypoints.reduce<Record<string, poseDetection.Keypoint>>((map, point) => {
      map[point.name ?? ""] = point
      return map
    }, {})

    const primaryConfig = GESTURE_KEYPOINTS[gesture]
    if (!primaryConfig) return null

    const primary = keypoints[primaryConfig.primary]
    if (!primary) return null

    const previous = this.lastPose?.keypoints.find((kp) => kp.name === primaryConfig.primary)
    if (!previous) return null

    const deltaX = (primary.x ?? 0) - (previous.x ?? 0)
    const deltaY = (primary.y ?? 0) - (previous.y ?? 0)
    const motionMagnitude = Math.sqrt(deltaX * deltaX + deltaY * deltaY)

    const threshold = MOTION_THRESHOLD[gesture] ?? 10
    const timestamp = Date.now()

    if (motionMagnitude < threshold) {
      return null
    }

    // Debounce to avoid double-firing on same beat
    if (timestamp - this.lastGestureTimestamp < 80) {
      return null
    }
    this.lastGestureTimestamp = timestamp

    return {
      gesture,
      intensity: Math.min(1, motionMagnitude / (threshold * 3)),
      timestamp,
      pose,
    }
  }
}

export async function preloadPoseModel() {
  await ensureTfReady()
  await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, {
    modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
  })
}

