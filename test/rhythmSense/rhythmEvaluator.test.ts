import { RhythmEvaluator } from "@/utils/rhythmSense/RhythmEvaluator"
import type { BeatEvent } from "@/utils/rhythmSense/types"

const beatAt = (time: number): BeatEvent => ({
  subdivisionIndex: time,
  beat: 1,
  bar: 0,
  subdivision: "1",
  scheduledTime: time,
})

describe("RhythmEvaluator", () => {
  it("assigns accuracy buckets based on delta", () => {
    const evaluator = new RhythmEvaluator()
    const updates: string[] = []
    evaluator.onScore((snapshot, payload) => {
      updates.push(payload.bucket)
    })

    evaluator.registerBeat(beatAt(0))

    evaluator.registerGesture({ gesture: "head", intensity: 1, timestamp: 50 })
    evaluator.registerGesture({ gesture: "head", intensity: 1, timestamp: 180 })
    evaluator.registerGesture({ gesture: "head", intensity: 1, timestamp: 320 })
    evaluator.registerGesture({ gesture: "head", intensity: 1, timestamp: 900 })

    expect(updates).toEqual(["green", "yellow", "red", "miss"])
    const score = evaluator.getScore()
    expect(score.totalGestures).toBe(4)
    expect(score.scoredGestures).toBe(3)
    expect(score.greens).toBe(1)
    expect(score.yellows).toBe(1)
    expect(score.reds).toBe(1)
  })
})


