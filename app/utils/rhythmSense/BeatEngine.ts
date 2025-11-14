import { DEFAULT_BAR_BEATS, DEFAULT_SUBDIVISIONS } from "./constants"
import type { BeatEvent, BeatSubdivision } from "./types"

type BeatCallback = (event: BeatEvent) => void

export interface BeatEngineOptions {
  bpm: number
  subdivisions?: number
  beatsPerBar?: number
}

export class BeatEngine {
  private bpm: number
  private subdivisions: number
  private beatsPerBar: number
  private callbacks = new Set<BeatCallback>()
  private isRunning = false
  private startTimestamp = 0
  private animationFrame?: number
  private lastFiredSubdivision = -1

  constructor({ bpm, subdivisions = DEFAULT_SUBDIVISIONS, beatsPerBar = DEFAULT_BAR_BEATS }: BeatEngineOptions) {
    this.bpm = bpm
    this.subdivisions = subdivisions
    this.beatsPerBar = beatsPerBar
  }

  updateTempo(bpm: number) {
    this.bpm = bpm
    this.resetInternal()
  }

  start(startTime = Date.now()) {
    if (this.isRunning) return
    this.isRunning = true
    this.startTimestamp = startTime
    this.lastFiredSubdivision = -1
    this.tick()
  }

  stop() {
    if (!this.isRunning) return
    this.isRunning = false
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame)
      this.animationFrame = undefined
    }
  }

  reset(startTime = Date.now()) {
    this.resetInternal()
    this.startTimestamp = startTime
  }

  private resetInternal() {
    this.lastFiredSubdivision = -1
    if (this.isRunning) {
      this.startTimestamp = Date.now()
    }
  }

  onBeat(callback: BeatCallback) {
    this.callbacks.add(callback)
    return () => this.callbacks.delete(callback)
  }

  getCurrentBeat(now = Date.now()): BeatEvent {
    const millisPerBeat = 60000 / this.bpm
    const millisPerSubdivision = millisPerBeat / this.subdivisions
    const elapsed = now - this.startTimestamp
    const subdivisionIndex = Math.max(0, Math.floor(elapsed / millisPerSubdivision))
    return this.toBeatEvent(subdivisionIndex, millisPerSubdivision)
  }

  private tick = () => {
    if (!this.isRunning) return
    const now = Date.now()
    const millisPerBeat = 60000 / this.bpm
    const millisPerSubdivision = millisPerBeat / this.subdivisions
    const elapsed = now - this.startTimestamp
    const subdivisionIndex = Math.floor(elapsed / millisPerSubdivision)

    if (subdivisionIndex !== this.lastFiredSubdivision) {
      this.lastFiredSubdivision = subdivisionIndex
      const event = this.toBeatEvent(subdivisionIndex, millisPerSubdivision)
      this.callbacks.forEach((cb) => cb(event))
    }

    this.animationFrame = requestAnimationFrame(this.tick)
  }

  private toBeatEvent(subdivisionIndex: number, millisPerSubdivision: number): BeatEvent {
    const beatIndex = Math.floor(subdivisionIndex / this.subdivisions)
    const bar = Math.floor(beatIndex / this.beatsPerBar)
    const beatWithinBar = beatIndex % this.beatsPerBar
    const subdivisionWithinBeat = subdivisionIndex % this.subdivisions
    const subdivisionLabel: BeatSubdivision = ["1", "e", "&", "a"][subdivisionWithinBeat] ?? "1"

    return {
      subdivisionIndex,
      beat: beatWithinBar + 1,
      bar,
      subdivision: subdivisionLabel,
      scheduledTime: this.startTimestamp + subdivisionIndex * millisPerSubdivision,
    }
  }
}


