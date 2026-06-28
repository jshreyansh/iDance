import { useMemo, useRef } from "react"
import { PoseLandmarks, PoseKeypoint } from "@/services/poseDetection"

const ALPHA = 0.5
const ALPHA_Z = 0.2

// Returns EMA-smoothed landmarks for the frame closest to currentTime (seconds).
export function use3DPlayback(
  poses: PoseLandmarks[] | null,
  currentTime: number,
): PoseKeypoint[] | null {
  const smoothedBuf = useRef<{ x: number; y: number; z: number }[]>([])

  return useMemo(() => {
    if (!poses || poses.length === 0) return null

    // Binary search: find the last frame whose timestamp ≤ currentTime
    let lo = 0
    let hi = poses.length - 1
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2)
      if (poses[mid].timestamp <= currentTime * 1000) lo = mid  // timestamps in ms, currentTime in seconds
      else hi = mid - 1
    }

    const raw = poses[lo].landmarks
    if (!raw || raw.length === 0) return null

    // EMA smoothing to reduce MediaPipe jitter (z axis gets heavier smoothing)
    const buf = smoothedBuf.current
    if (buf.length !== raw.length) {
      smoothedBuf.current = raw.map((kp) => ({ x: kp.x, y: kp.y, z: kp.z }))
      return raw
    }

    const result: PoseKeypoint[] = raw.map((kp, i) => {
      const sx = ALPHA * kp.x + (1 - ALPHA) * buf[i].x
      const sy = ALPHA * kp.y + (1 - ALPHA) * buf[i].y
      const sz = ALPHA_Z * kp.z + (1 - ALPHA_Z) * buf[i].z
      buf[i].x = sx
      buf[i].y = sy
      buf[i].z = sz
      return { x: sx, y: sy, z: sz, visibility: kp.visibility }
    })

    return result
  }, [poses, currentTime])
}
