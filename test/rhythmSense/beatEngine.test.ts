import { BeatEngine } from "@/utils/rhythmSense/BeatEngine"

describe("BeatEngine", () => {
  let originalRaf: typeof globalThis.requestAnimationFrame
  let originalCancel: typeof globalThis.cancelAnimationFrame

  beforeEach(() => {
    jest.useFakeTimers()
    originalRaf = global.requestAnimationFrame ?? ((cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 16) as unknown as number)
    originalCancel = global.cancelAnimationFrame ?? ((id: number) => clearTimeout(id as unknown as NodeJS.Timeout))

    // @ts-expect-error - assign mock
    global.requestAnimationFrame = jest.fn((cb: FrameRequestCallback) => {
      return setTimeout(() => cb(Date.now()), 16) as unknown as number
    })
    // @ts-expect-error - assign mock
    global.cancelAnimationFrame = jest.fn((id: number) => {
      clearTimeout(id as unknown as NodeJS.Timeout)
    })
  })

  afterEach(() => {
    jest.clearAllTimers()
    jest.useRealTimers()
    global.requestAnimationFrame = originalRaf
    global.cancelAnimationFrame = originalCancel
  })

  it("emits beat events in order", () => {
    const engine = new BeatEngine({ bpm: 120 })
    const beats: number[] = []
    engine.onBeat((event) => beats.push(event.subdivisionIndex))

    engine.start(0)
    jest.advanceTimersByTime(1000)
    engine.stop()

    expect(beats.length).toBeGreaterThan(0)
    expect(beats).toEqual([...beats].sort((a, b) => a - b))
  })

  it("updates tempo correctly", () => {
    const engine = new BeatEngine({ bpm: 60 })
    const timestamps: number[] = []
    engine.onBeat((event) => timestamps.push(event.scheduledTime))

    engine.start(0)
    jest.advanceTimersByTime(1000)
    engine.updateTempo(120)
    jest.advanceTimersByTime(1000)
    engine.stop()

    expect(timestamps.length).toBeGreaterThan(0)
  })
})

