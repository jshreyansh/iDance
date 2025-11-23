import React from "react"
import { View } from "react-native"

const CONNECTIONS: [number, number][] = [
  // Upper body
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  // Torso
  [11, 23],
  [12, 24],
  [23, 24],
  // Lower body
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
  // Neck
  [0, 11],
  [0, 12],
]

type SkeletonOverlayProps = {
  landmarks: any[]
  width: number
  height: number
  color?: string
}

export function SkeletonOverlay({ landmarks, width, height, color = "#FFFFFF" }: SkeletonOverlayProps) {
  const visibleLandmarks = landmarks
    .slice(0, 33)
    .filter((kp) => kp && typeof kp.visibility === "number" && kp.visibility > 0.25)

  if (visibleLandmarks.length < 3) {
    return null
  }

  return (
    <View
      pointerEvents="none"
      style={{
        width,
        height,
        position: "absolute",
        top: 0,
        left: 0,
        overflow: "visible",
      }}
    >
      {CONNECTIONS.map(([startIdx, endIdx], idx) => {
        const start = landmarks[startIdx]
        const end = landmarks[endIdx]
        if (
          !start ||
          !end ||
          (start.visibility && start.visibility < 0.25) ||
          (end.visibility && end.visibility < 0.25)
        ) {
          return null
        }

        const startX = start.x * width
        const startY = start.y * height
        const endX = end.x * width
        const endY = end.y * height
        const dx = endX - startX
        const dy = endY - startY
        const length = Math.sqrt(dx * dx + dy * dy)
        if (length < 2) return null
        const angle = Math.atan2(dy, dx) * (180 / Math.PI)

        return (
          <View
            key={`bone-${idx}`}
            style={{
              position: "absolute",
              left: startX,
              top: startY,
              width: length,
              height: 3,
              backgroundColor: color,
              borderRadius: 1.5,
              opacity: 0.95,
              shadowColor: color,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.9,
              shadowRadius: 4,
              transform: [{ rotate: `${angle}deg` }],
              transformOrigin: "0 0",
            }}
          />
        )
      })}

      {landmarks.slice(0, 33).map((kp: any, idx: number) => {
        if (!kp || (kp.visibility && kp.visibility < 0.25)) return null
        const x = kp.x * width
        const y = kp.y * height
        const isImportant = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].includes(idx)
        const size = isImportant ? 4 : 2

        return (
          <View
            key={`joint-${idx}`}
            style={{
              position: "absolute",
              left: x - size / 2,
              top: y - size / 2,
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: color,
              borderWidth: 1,
              borderColor: "#FFFFFF",
              opacity: Math.min(1, (kp.visibility || 0.7) * 1.1),
            }}
          />
        )
      })}
    </View>
  )
}

