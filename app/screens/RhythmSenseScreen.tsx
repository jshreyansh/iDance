import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Alert,
  Dimensions,
  ImageBackground,
  Modal,
  Platform,
  StatusBar,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
  Animated,
  ScrollView,
} from "react-native"
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native"
import { SafeAreaView } from "react-native-safe-area-context"
import { LinearGradient } from "expo-linear-gradient"
import { BlurView } from "expo-blur"
import { Audio } from "expo-av"
import * as Haptics from "expo-haptics"
const bassAsset = require("../../assets/base.mp3")
const snareAsset = require("../../assets/snare.mp3")
const hihatAsset = require("../../assets/hihat.mp3")
import AsyncStorage from "@react-native-async-storage/async-storage"

import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { useAppTheme } from "@/theme/context"
import { AccuracyBucket, BeatEngine, BeatEvent, RhythmEvaluator, RhythmScoreSnapshot } from "@/utils/rhythmSense"
import { Analytics } from "@/services/analytics"
import { SkeletonOverlay } from "@/components/SkeletonOverlay"
import { detectPoseFromFrame } from "@/services/nativePoseDetection"
import { PoseLandmark, PoseLandmarks } from "@/services/poseDetection"
import { Camera, useCameraDevice, useCameraPermission, useFrameProcessor, runAtTargetFps } from "react-native-vision-camera"
import { Worklets } from "react-native-worklets-core"
import { VisionCameraProxy } from "react-native-vision-camera"

if (Platform.OS !== "web" && VisionCameraProxy) {
  try {
    VisionCameraProxy.initFrameProcessorPlugin?.()
  } catch (error) {
    console.warn("[RhythmSense] VisionCameraProxy init failed", error)
  }
}

const SCREEN = Dimensions.get("window")
const STORAGE_KEY = "rhythmSense.bestScore"

type Stage = "intro" | "levels" | "play" | "results"

type SoundPool = {
  sounds: Audio.Sound[]
  nextIndex: number
  poolSize: number
}

interface FeedbackState {
  bucket: AccuracyBucket
  deltaMs: number
  label: string
  timestamp: number
}

const BEAT_WORDS = ["1", "2", "3", "4", "5", "6", "7", "8"]
const SUBDIVISION_LABELS: Record<string, string> = {
  e: "e",
  "&": "&",
  a: "a",
}
const SUBDIVISION_COUNT = 16

const formatBeatLabel = (beat?: BeatEvent) => {
  if (!beat) return "Miss"
  const beatWord = BEAT_WORDS[beat.beat - 1] ?? `${beat.beat}`
  const subdivisionLabel = SUBDIVISION_LABELS[beat.subdivision]
  if (!subdivisionLabel) {
    return beatWord
  }
  return `${beatWord}${subdivisionLabel}`
}

type RhythmLevel = {
  id: string
  title: string
  description: string
  pattern: number[]
  displayPattern: string
}

type MotionSample = {
  x: number
  y: number
  timestamp: number
  span?: number
}

const LOWER_BODY_INDICES = [
  PoseLandmark.LEFT_HIP,
  PoseLandmark.RIGHT_HIP,
  PoseLandmark.LEFT_KNEE,
  PoseLandmark.RIGHT_KNEE,
  PoseLandmark.LEFT_ANKLE,
  PoseLandmark.RIGHT_ANKLE,
]

const LEVELS: RhythmLevel[] = [
  {
    id: "level-1",
    title: "Level 1",
    description: "Downbeats only",
    pattern: [0, 4, 8, 12],
    displayPattern: "1 • 2 • 3 • 4",
  },
  {
    id: "level-2",
    title: "Level 2",
    description: "Add the 4& pickup",
    pattern: [0, 4, 8, 12, 14],
    displayPattern: "1 • 2 • 3 • 4 • 4&",
  },
  {
    id: "level-3",
    title: "Level 3",
    description: "Syncopated hits",
    pattern: [0, 4, 6, 8, 12, 14],
    displayPattern: "1 • 2 • 2& • 3 • 4 • 4&",
  },
  {
    id: "level-4",
    title: "Level 4",
    description: "Add the triplet push",
    pattern: [0, 3, 4, 7, 8, 11, 12, 15],
    displayPattern: "1 • 1a • 2 • 2a • 3 • 3a • 4 • 4a",
  },
  {
    id: "level-5",
    title: "Level 5",
    description: "Offbeats & anticipations",
    pattern: [2, 4, 7, 8, 10, 13, 15],
    displayPattern: "1& • 2 • 2a • 3 • 3& • 4e • 4a",
  },
  {
    id: "level-6",
    title: "Level 6",
    description: "Broken sixteenth run",
    pattern: [1, 2, 5, 6, 9, 11, 13, 15],
    displayPattern: "1e • 1& • 2e • 2& • 3e • 3a • 4e • 4a",
  },
  {
    id: "level-7",
    title: "Level 7",
    description: "Offset pickups",
    pattern: [2, 5, 7, 10, 11, 12, 13, 15],
    displayPattern: "1& • 2e • 2a • 3& • 3a • 4 • 4e • 4a",
  },
  {
    id: "level-8",
    title: "Level 8",
    description: "Stacked sixteenth grid",
    pattern: [0, 1, 2, 3, 6, 9, 10, 14],
    displayPattern: "1 • 1e • 1& • 1a • 2& • 3e • 3& • 4&",
  },
  {
    id: "level-9",
    title: "Level 9",
    description: "Full syncopation challenge",
    pattern: [0, 3, 5, 6, 9, 11, 12, 14, 15],
    displayPattern: "1 • 1a • 2e • 2& • 3e • 3a • 4 • 4& • 4a",
  },
]

const LOCKED_LEVEL_MIN = 4

const createSoundPool = async (
  asset: number,
  options?: {
    poolSize?: number
    volume?: number
  },
): Promise<SoundPool> => {
  const poolSize = options?.poolSize ?? 3
  const volume = options?.volume ?? 1
  const sounds: Audio.Sound[] = []

  for (let i = 0; i < poolSize; i++) {
    const sound = new Audio.Sound()
    await sound.loadAsync(asset, { shouldPlay: false, volume })
    sounds.push(sound)
  }

  return { sounds, nextIndex: 0, poolSize }
}

const playFromPool = (pool: SoundPool | null) => {
  if (!pool || pool.poolSize === 0) return
  const sound = pool.sounds[pool.nextIndex]
  pool.nextIndex = (pool.nextIndex + 1) % pool.poolSize

  sound
    .setPositionAsync(0)
    .then(() => sound.playAsync().catch(() => sound.replayAsync().catch(() => {})))
    .catch(() => sound.replayAsync().catch(() => {}))
}

const BASE_BPM = 140

export const RhythmSenseScreen: React.FC = () => {
  const navigation = useNavigation()
  const route = useRoute<any>()
  const { theme } = useAppTheme()
  const isPoseSupported = Platform.OS !== "web"
  
  // Get BPM from route params or use default
  const routeBPM = route.params?.bpm
  const bpm = routeBPM && typeof routeBPM === 'number' && routeBPM > 0 ? routeBPM : BASE_BPM

  const [stage, setStage] = useState<Stage>("intro")
  const [selectedLevel, setSelectedLevel] = useState<RhythmLevel>(LEVELS[0])
  const [activePattern, setActivePattern] = useState<number[]>(LEVELS[0].pattern)
  const [score, setScore] = useState<RhythmScoreSnapshot | null>(null)
  const [bestScore, setBestScore] = useState<number | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(20)
  const [feedback, setFeedback] = useState<FeedbackState | null>(null)
  const [currentSubdivision, setCurrentSubdivision] = useState(0)
  const stageRef = useRef<Stage>(stage)
  const feedbackAnim = useRef(new Animated.Value(0)).current
  const tapPulseAnim = useRef(new Animated.Value(1)).current
  const beatPulseAnim = useRef(new Animated.Value(1)).current

  const beatEngineRef = useRef<BeatEngine | null>(null)
  const evaluatorRef = useRef<RhythmEvaluator | null>(null)
  const countdownTimerRef = useRef<NodeJS.Timeout | null>(null)
  const beatUnsubscribeRef = useRef<(() => void) | null>(null)
  const metronomeReadyRef = useRef(false)
  const metronomeSoundsRef = useRef<{
    accent: SoundPool | null
    snare: SoundPool | null
    hihat: SoundPool | null
  }>({
    accent: null,
    snare: null,
    hihat: null,
  })
  const patternSetRef = useRef(new Set(activePattern))
  const [poseInputEnabled, setPoseInputEnabled] = useState(false)
  const [poseDetected, setPoseDetected] = useState(false)
  const [poseDetectionQuality, setPoseDetectionQuality] = useState(0)
  const [poseStatusMessage, setPoseStatusMessage] = useState<string | null>(null)
  const [currentPose, setCurrentPose] = useState<PoseLandmarks | null>(null)
  const lastVirtualTapRef = useRef(0)
  const lastPoseUpdateRef = useRef(0)
  const lowerBodyHistoryRef = useRef<MotionSample | null>(null)
  const lowerBodyBufferRef = useRef<MotionSample[]>([])
  const lowerBodyStableRef = useRef<MotionSample | null>(null)
  const lowerBodyVisibilityFramesRef = useRef(0)
  const lastMotionTriggerRef = useRef(0)
  const { hasPermission: hasCameraPermission, requestPermission: requestCameraPermission } = useCameraPermission()
  const frontCamera = useCameraDevice("front")
  const poseInputAvailable = isPoseSupported && !!frontCamera
  const poseCameraActive = poseInputEnabled && poseInputAvailable && hasCameraPermission && stage === "play"

  useEffect(() => {
    stageRef.current = stage
  }, [stage])

  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: false,
      staysActiveInBackground: false,
      playThroughEarpieceAndroid: false,
    }).catch(() => {})
  }, [])

  useEffect(() => {
    patternSetRef.current = new Set(activePattern)
  }, [activePattern])

  useEffect(() => {
    if (!poseCameraActive) {
      setCurrentPose(null)
      setPoseDetected(false)
      setPoseDetectionQuality(0)
      setPoseStatusMessage(null)
      lowerBodyHistoryRef.current = null
      lowerBodyBufferRef.current = []
      lowerBodyStableRef.current = null
      lowerBodyVisibilityFramesRef.current = 0
    }
  }, [poseCameraActive])

  useEffect(() => {
    if (!poseCameraActive) return
    const watchdog = setInterval(() => {
      if (Date.now() - lastPoseUpdateRef.current > 900) {
        setPoseDetected(false)
        setPoseDetectionQuality(0)
        setCurrentPose(null)
      }
    }, 400)
    return () => clearInterval(watchdog)
  }, [poseCameraActive])

  useEffect(() => {
    if (!isPoseSupported && poseInputEnabled) {
      setPoseInputEnabled(false)
    }
  }, [isPoseSupported, poseInputEnabled])

  const cleanupBeatEngine = useCallback(() => {
    beatUnsubscribeRef.current?.()
    beatUnsubscribeRef.current = null
    beatEngineRef.current?.stop()
    beatEngineRef.current = null
  }, [])

  const ensureMetronomeSounds = useCallback(async () => {
    if (!metronomeReadyRef.current) {
      const accent = await createSoundPool(hihatAsset, { poolSize: 4, volume: 1 })
      const snare = await createSoundPool(snareAsset, { poolSize: 4, volume: 0.9 })
      const hihat = await createSoundPool(bassAsset, { poolSize: 4, volume: 0.8 })

      metronomeSoundsRef.current = { accent, snare, hihat }
      metronomeReadyRef.current = true
    }
    return metronomeSoundsRef.current
  }, [])

  useFocusEffect(
    useCallback(() => {
      // Track Rhythm Sense started
      Analytics.rhythmSenseStart()

      return () => {
        cleanupBeatEngine()
      }
    }, []),
  )

  useEffect(() => {
    const loadBestScore = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY)
        if (stored) {
          setBestScore(parseInt(stored, 10))
        }
      } catch (error) {
        console.warn("[RhythmSense] failed to load best score", error)
      }
    }
    loadBestScore()
  }, [])

  useEffect(() => {
    ensureMetronomeSounds().catch((error) => {
      console.warn("[RhythmSense] metronome preload failed", error)
    })
  }, [ensureMetronomeSounds])

  const handlePoseInputToggle = useCallback(
    async (value: boolean) => {
      if (!value) {
        setPoseInputEnabled(false)
        return
      }

      if (!isPoseSupported) {
        Alert.alert("Not supported", "Motion input is available on iOS and Android only.")
        return
      }

      if (!frontCamera) {
        Alert.alert("Camera unavailable", "We couldn't find a front-facing camera.")
        return
      }

      if (!hasCameraPermission) {
        const granted = await requestCameraPermission()
        if (!granted) {
          Alert.alert("Camera permission needed", "Allow camera access to track your footwork.")
          return
        }
      }

      setPoseInputEnabled(true)
    },
    [frontCamera, hasCameraPermission, isPoseSupported, requestCameraPermission],
  )

  useEffect(() => {
    if (!feedback) return
    feedbackAnim.setValue(1)
    Animated.timing(feedbackAnim, {
      toValue: 0,
      duration: 600,
      useNativeDriver: true,
    }).start()
  }, [feedback, feedbackAnim])

  useEffect(() => {
    if (stage !== "play") return
    const position = currentSubdivision % 16
    if (!activePattern.includes(position)) return
    Animated.sequence([
      Animated.timing(beatPulseAnim, { toValue: 1.1, duration: 90, useNativeDriver: true }),
      Animated.timing(beatPulseAnim, { toValue: 1, duration: 140, useNativeDriver: true }),
    ]).start()
  }, [stage, currentSubdivision, beatPulseAnim, activePattern])

  const playMetronomeClick = useCallback(
    (event: BeatEvent) => {
      const position = event.subdivisionIndex % 16
      if (!patternSetRef.current.has(position)) return

      const { accent, snare, hihat } = metronomeSoundsRef.current

      let soundPool: SoundPool | null = accent
      if (event.subdivision === "&") {
        soundPool = snare ?? accent
      } else if (event.subdivision === "e" || event.subdivision === "a") {
        soundPool = hihat ?? accent
      }

      playFromPool(soundPool)

      requestAnimationFrame(() => {
        Animated.sequence([
          Animated.timing(tapPulseAnim, {
            toValue: 1.08,
            duration: 90,
            useNativeDriver: true,
          }),
          Animated.timing(tapPulseAnim, {
            toValue: 1,
            duration: 120,
            useNativeDriver: true,
          }),
        ]).start()
      })
    },
    [tapPulseAnim],
  )

  const handleRoundComplete = useCallback(async () => {
    if (stageRef.current === "results") return
    cleanupBeatEngine()
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current)
      countdownTimerRef.current = null
    }
    setStage("results")
    if (score?.accuracyPercent) {
      // Track Rhythm Sense completion
      const durationMs = selectedLevel.duration * 1000 // Convert seconds to milliseconds
      Analytics.rhythmSenseComplete(Math.round(score.accuracyPercent), durationMs)

      setBestScore((prev) => {
        if (prev === null || score.accuracyPercent > prev) {
          AsyncStorage.setItem(STORAGE_KEY, score.accuracyPercent.toString()).catch(() => null)
          return score.accuracyPercent
        }
        return prev
      })
    }
  }, [cleanupBeatEngine, score])

  const handleStartGame = useCallback(
    async (level: RhythmLevel) => {
      if (!level) return
      setSelectedLevel(level)
      setActivePattern(level.pattern)
      patternSetRef.current = new Set(level.pattern)
      setStage("play")
      setScore(null)
      setFeedback(null)
      setRemainingSeconds(20)
      setCurrentSubdivision(0)
      try {
        await cleanupBeatEngine()
        await ensureMetronomeSounds()
        evaluatorRef.current = new RhythmEvaluator()
        setScore(evaluatorRef.current.getScore())
        const beatEngine = new BeatEngine({ bpm: bpm })
        beatEngineRef.current = beatEngine

        beatUnsubscribeRef.current = beatEngine.onBeat((event) => {
          const position = event.subdivisionIndex % SUBDIVISION_COUNT
          setCurrentSubdivision(event.subdivisionIndex)
          if (!patternSetRef.current.has(position)) {
            return
          }
          evaluatorRef.current?.registerBeat(event)
          playMetronomeClick(event)
        })

        evaluatorRef.current.onScore((snapshot, payload) => {
          setScore(snapshot)
        const label = formatBeatLabel(payload.tapBeat ?? payload.beat)
          setFeedback({
            bucket: payload.bucket,
            deltaMs: payload.deltaMs,
            label,
            timestamp: Date.now(),
          })
        })

        beatEngine.start(Date.now())

        countdownTimerRef.current = setInterval(() => {
          setRemainingSeconds((prev) => {
            if (prev <= 1) {
              if (countdownTimerRef.current) {
                clearInterval(countdownTimerRef.current)
                countdownTimerRef.current = null
              }
              handleRoundComplete()
              return 0
            }
            return prev - 1
          })
        }, 1000)
      } catch (error) {
        console.error("[RhythmSense] failed to start game", error)
      }
  },
    [cleanupBeatEngine, ensureMetronomeSounds, handleRoundComplete, playMetronomeClick, bpm],
  )

  // Auto-start game if BPM is provided via route params (from Rhythm Drill)
  const hasAutoStartedRef = useRef(false)
  useFocusEffect(
    useCallback(() => {
      // If BPM is provided and we haven't auto-started yet, go directly to play mode
      if (routeBPM && typeof routeBPM === 'number' && routeBPM > 0 && !hasAutoStartedRef.current && stage === "intro") {
        hasAutoStartedRef.current = true
        // Auto-start with Level 1
        handleStartGame(LEVELS[0])
      }
      return () => {
        // Reset on unmount so it can auto-start again if navigated back with BPM
        hasAutoStartedRef.current = false
      }
    }, [routeBPM, handleStartGame, stage])
  )

  const handleTapInput = useCallback(() => {
    if (stage !== "play") return
    const now = Date.now()
    const tapBeat = beatEngineRef.current?.getCurrentBeat(now)
    evaluatorRef.current?.registerGesture({
      gesture: "tap",
      intensity: 1,
      timestamp: now,
      approximateBeat: tapBeat ?? undefined,
    })
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
  }, [stage])

  const triggerVirtualTap = useCallback(() => {
    const now = Date.now()
    if (now - lastVirtualTapRef.current < 220) {
      return
    }
    lastVirtualTapRef.current = now
    handleTapInput()
  }, [handleTapInput])

  const detectMotionGestures = useCallback(
    (pose: PoseLandmarks, timestampMs: number) => {
      const anchors = LOWER_BODY_INDICES
        .map((idx) => pose.landmarks[idx])
        .filter((kp) => kp && typeof kp.visibility === "number" && kp.visibility > 0.45)

      if (anchors.length < 3) {
        lowerBodyVisibilityFramesRef.current = Math.max(lowerBodyVisibilityFramesRef.current - 1, -6)
        if (lowerBodyVisibilityFramesRef.current <= -6) {
          lowerBodyHistoryRef.current = null
          lowerBodyBufferRef.current = []
          lowerBodyStableRef.current = null
        }
        return
      }

      lowerBodyVisibilityFramesRef.current = Math.min(lowerBodyVisibilityFramesRef.current + 1, 12)

      const avg = anchors.reduce(
        (acc, kp) => {
          acc.x += kp.x
          acc.y += kp.y
          return acc
        },
        { x: 0, y: 0 },
      )
      const avgX = avg.x / anchors.length
      const avgY = avg.y / anchors.length
      const minY = Math.min(...anchors.map((kp) => kp.y))
      const maxY = Math.max(...anchors.map((kp) => kp.y))
      const spanY = Math.max(0.15, maxY - minY)

      const sample: MotionSample = { x: avgX, y: avgY, timestamp: timestampMs, span: spanY }
      const prev = lowerBodyHistoryRef.current

      if (prev) {
        const deltaTime = sample.timestamp - prev.timestamp
        if (deltaTime > 1500) {
          lowerBodyStableRef.current = prev
        }
      }

      lowerBodyHistoryRef.current = sample

      const buffer = lowerBodyBufferRef.current
      buffer.push(sample)
      if (buffer.length > 6) {
        buffer.shift()
      }

      const smoothed = buffer.reduce(
        (acc, item) => {
          acc.x += item.x
          acc.y += item.y
          acc.span = (acc.span || 0) + (item.span || spanY)
          return acc
        },
        { x: 0, y: 0, span: 0 },
      )
      const frameCount = buffer.length
      const smoothSample: MotionSample = {
        x: smoothed.x / frameCount,
        y: smoothed.y / frameCount,
        timestamp: sample.timestamp,
        span: (smoothed.span || 0) / frameCount,
      }

      const baseline = lowerBodyStableRef.current
      if (!baseline) {
        lowerBodyStableRef.current = { ...smoothSample }
        return
      }

      const timeSinceBaseline = smoothSample.timestamp - baseline.timestamp
      if (timeSinceBaseline < 120) {
        return
      }

      const spanValue = smoothSample.span ?? spanY
      const spanScale = 0.5 + Math.min(Math.max(spanValue, 0.15), 0.7) * 1.2
      const stepThreshold = 0.035 * spanScale
      const jumpThreshold = 0.028 * spanScale
      const depthThreshold = 0.18
      const baselineSpan = baseline.span ?? spanValue

      const deltaX = Math.abs(smoothSample.x - baseline.x)
      const deltaY = baseline.y - smoothSample.y
      const spanRatio = Math.abs(spanValue - baselineSpan) / Math.max(baselineSpan, 0.2)

      const stepDetected = deltaX > stepThreshold
      const jumpDetected = Math.abs(deltaY) > jumpThreshold
      const depthDetected = spanRatio > depthThreshold

      const sinceLastTrigger = smoothSample.timestamp - lastMotionTriggerRef.current

      if (
        (stepDetected || jumpDetected || depthDetected) &&
        timeSinceBaseline <= 1000 &&
        sinceLastTrigger > 90
      ) {
        triggerVirtualTap()
        lastMotionTriggerRef.current = smoothSample.timestamp
        lowerBodyStableRef.current = { ...smoothSample }
        lowerBodyBufferRef.current = []
        return
      }

      const stabilityThresholdX = stepThreshold * 0.45
      const stabilityThresholdY = jumpThreshold * 0.45
      const stabilitySpan = depthThreshold * 0.4

      if (
        deltaX < stabilityThresholdX &&
        Math.abs(deltaY) < stabilityThresholdY &&
        spanRatio < stabilitySpan
      ) {
        lowerBodyStableRef.current = { ...smoothSample }
      } else if (timeSinceBaseline > 1400) {
        lowerBodyStableRef.current = { ...smoothSample }
      }
    },
    [triggerVirtualTap],
  )

  const handlePoseDetected = useCallback(
    (pose: PoseLandmarks | null, timestampMs: number) => {
      if (!poseInputEnabled || stage !== "play") {
        return
      }

      if (!pose || !pose.landmarks) {
        setPoseDetected(false)
        setPoseDetectionQuality(0)
        setPoseStatusMessage("Move into frame so we can track your movement")
        setCurrentPose(null)
        lowerBodyHistoryRef.current = null
        lowerBodyBufferRef.current = []
        lowerBodyStableRef.current = null
        lowerBodyVisibilityFramesRef.current = 0
        return
      }

      lastPoseUpdateRef.current = Date.now()
      setCurrentPose(pose)

      const visibleLandmarks = pose.landmarks.filter(
        (kp) => kp && typeof kp.visibility === "number" && kp.visibility > 0.35,
      )
      const quality = Math.min(100, (visibleLandmarks.length / 20) * 100)
      setPoseDetectionQuality(quality)
      const detected = visibleLandmarks.length >= 16
      setPoseDetected(detected)

      const lowerBodyVisible = LOWER_BODY_INDICES.filter((idx) => {
        const kp = pose.landmarks[idx]
        return kp && typeof kp.visibility === "number" && kp.visibility > 0.5
      }).length >= 4

      if (!detected || !lowerBodyVisible) {
        setPoseStatusMessage("Step back so we can see your hips, knees, and ankles")
        lowerBodyHistoryRef.current = null
        lowerBodyBufferRef.current = []
        lowerBodyStableRef.current = null
        lowerBodyVisibilityFramesRef.current = 0
        return
      }

      if (quality < 60) {
        setPoseStatusMessage("Keep lighting even so your lower body stays visible")
      } else {
        setPoseStatusMessage(null)
      }

      detectMotionGestures(pose, timestampMs)
    },
    [detectMotionGestures, poseInputEnabled, stage],
  )

  const handlePoseDetectedWorklet = useMemo(() => {
    if (Platform.OS === "web") {
      return () => {}
    }
    return Worklets.createRunOnJS(handlePoseDetected)
  }, [handlePoseDetected])

  const poseFrameActive = poseInputEnabled && stage === "play" && Platform.OS !== "web"

  const frameProcessor = useFrameProcessor(
    (frame) => {
      "worklet"

      if (!poseFrameActive) {
        return
      }

      runAtTargetFps(30, () => {
        try {
          const frameTimestamp = frame?.timestamp ? frame.timestamp * 1000 : Date.now()
          const pose = detectPoseFromFrame(frame, frameTimestamp)
          if (pose && pose.landmarks && pose.landmarks.length > 0) {
            handlePoseDetectedWorklet(pose, pose.timestamp || frameTimestamp)
          }
        } catch (error) {
          // Swallow errors inside worklet; occasional failures are expected
        }
      })
    },
    [handlePoseDetectedWorklet, poseFrameActive],
  )

  const renderStage = useMemo(() => {
    switch (stage) {
      case "intro":
        return (
          <IntroStage
            activeLevel={selectedLevel}
            bestScore={bestScore}
            onStart={() => handleStartGame(LEVELS[0])}
            onSelectLevels={() => setStage("levels")}
            poseInputEnabled={poseInputEnabled}
            poseInputSupported={poseInputAvailable}
            onTogglePoseInput={handlePoseInputToggle}
          />
        )
      case "levels":
        return (
          <LevelSelectStage
            levels={LEVELS}
            selectedLevel={selectedLevel}
            onSelectLevel={(level) => setSelectedLevel(level)}
            onStartLevel={(level) => handleStartGame(level)}
            onBack={() => setStage("intro")}
          />
        )
      case "play":
      case "results":
        return (
          <PlayStage
            stage={stage}
            level={selectedLevel}
            pattern={activePattern}
            score={score}
            feedback={feedback}
            feedbackAnim={feedbackAnim}
            tapPulseAnim={tapPulseAnim}
            beatPulseAnim={beatPulseAnim}
            remainingSeconds={remainingSeconds}
            onExit={() => {
              cleanupBeatEngine()
              if (countdownTimerRef.current) clearInterval(countdownTimerRef.current)
              setStage("intro")
              setScore(null)
              setFeedback(null)
              setRemainingSeconds(20)
              setCurrentSubdivision(0)
            }}
            currentSubdivision={currentSubdivision}
            bestScore={bestScore}
            onReplay={() => handleStartGame(selectedLevel)}
            onChangeLevel={() => setStage("levels")}
            onTapInput={handleTapInput}
            poseInputPreference={poseInputEnabled}
            poseCameraActive={poseCameraActive}
            poseDetected={poseDetected}
            poseDetectionQuality={poseDetectionQuality}
            poseStatusMessage={poseStatusMessage}
            onTogglePoseInput={handlePoseInputToggle}
            poseInputAvailable={poseInputAvailable}
            bpm={bpm}
          />
        )
      default:
        return null
    }
  }, [
    stage,
    bestScore,
    selectedLevel,
    activePattern,
    score,
    feedback,
    feedbackAnim,
    remainingSeconds,
    currentSubdivision,
    cleanupBeatEngine,
    handleStartGame,
    handleTapInput,
    poseInputEnabled,
    poseCameraActive,
    poseDetected,
    poseDetectionQuality,
    poseStatusMessage,
    handlePoseInputToggle,
    poseInputAvailable,
  ])

  return (
    <View style={{ flex: 1, backgroundColor: "black" }}>
      {poseCameraActive && frontCamera ? (
        <View style={StyleSheet.absoluteFill}>
          <Camera
            style={StyleSheet.absoluteFill}
            device={frontCamera}
            isActive={poseCameraActive}
            video
            audio={false}
            frameProcessor={frameProcessor}
            frameProcessorFps={30}
          />
          {currentPose?.landmarks?.length ? (
            <SkeletonOverlay
              landmarks={currentPose.landmarks}
              width={SCREEN.width}
              height={SCREEN.height}
              color={theme.colors.white}
            />
          ) : null}
          <LinearGradient
            colors={["rgba(0,0,0,0.3)", "rgba(0,0,0,0.85)"]}
            style={StyleSheet.absoluteFillObject}
            pointerEvents="none"
          />
        </View>
      ) : null}
      <StatusBar hidden />
      <Screen preset="fixed" backgroundColor={poseCameraActive ? "transparent" : "black"}>
        {renderStage}
      </Screen>
      <SafeAreaView style={styles.topOverlay} pointerEvents="box-none">
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
          style={styles.closeButton}
        >
          <Text style={styles.closeButtonLabel}>✕</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  )
}

const IntroStage: React.FC<{
  activeLevel: RhythmLevel
  bestScore: number | null
  onStart: () => void
  onSelectLevels: () => void
  poseInputEnabled: boolean
  poseInputSupported: boolean
  onTogglePoseInput: (value: boolean) => void
}> = ({ activeLevel, bestScore, onStart, onSelectLevels, poseInputEnabled, poseInputSupported, onTogglePoseInput }) => {
  const {
    theme: { colors },
  } = useAppTheme()

  return (
    <LinearGradient
      colors={[colors.palette.neutral900, colors.palette.neutral700]}
      style={styles.stageContainer}
    >
      <ImageBackground
        source={{
          uri: "https://images.unsplash.com/photo-1545239351-1141bd82e8a6?auto=format&fit=crop&w=1400&q=80",
        }}
        blurRadius={24}
        style={styles.backgroundArtwork}
      >
        <BlurView intensity={50} tint="dark" style={StyleSheet.absoluteFillObject} />
      </ImageBackground>
      <View style={styles.introContent}>
        <Text preset="heading" style={styles.introTitle}>
          Rhythm Sense
        </Text>
        <Text style={[styles.introSubtitle, { color: colors.textDim }]}>
          A 20-second rhythm drill at 60 BPM. Tap precisely when the highlighted beats trigger.
        </Text>
        <View style={[styles.levelSummary, { borderColor: colors.tint + "33" }]}>
          <Text style={[styles.levelSummaryTitle, { color: colors.textDim }]}>Active Level</Text>
          <Text style={[styles.levelSummaryName, { color: colors.tint }]}>{activeLevel.title}</Text>
          <Text style={[styles.levelSummaryPattern, { color: colors.textDim }]}>{activeLevel.displayPattern}</Text>
        </View>
        {bestScore !== null ? (
          <View style={[styles.bestScorePill, { borderColor: colors.tint + "55" }]}>
            <Text style={{ color: colors.tint, fontWeight: "600" }}>Best accuracy: {bestScore}%</Text>
          </View>
        ) : null}
        <View
          style={[
            styles.poseToggleCard,
            { borderColor: colors.border + "66", backgroundColor: colors.background + "F0" },
            !poseInputSupported && { opacity: 0.6 },
          ]}
        >
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[styles.poseToggleTitle, { color: colors.text }]}>Motion Input (Beta)</Text>
            <Text style={[styles.poseToggleDescription, { color: colors.textDim }]}>
              Step or hop in place to register taps like a DJ.
            </Text>
            {!poseInputSupported ? (
              <Text style={[styles.poseToggleHint, { color: colors.textDim }]}>Available on iOS / Android</Text>
            ) : null}
          </View>
          <Switch
            value={poseInputEnabled}
            disabled={!poseInputSupported}
            onValueChange={onTogglePoseInput}
            trackColor={{ false: colors.tintInactive + "55", true: colors.tint + "55" }}
            thumbColor={poseInputEnabled ? colors.tint : "#f4f3f4"}
            ios_backgroundColor={colors.tintInactive + "55"}
          />
        </View>
        <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.tint }]} onPress={onStart}>
          <Text style={styles.primaryButtonText}>Start</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={onSelectLevels}>
          <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Select Levels</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  )
}

const LevelSelectStage: React.FC<{
  levels: RhythmLevel[]
  selectedLevel: RhythmLevel
  onSelectLevel: (level: RhythmLevel) => void
  onStartLevel: (level: RhythmLevel) => void
  onBack: () => void
}> = ({ levels, selectedLevel, onSelectLevel, onStartLevel, onBack }) => {
  const {
    theme: { colors },
  } = useAppTheme()
  const selectedLevelNumber =
    parseInt(selectedLevel.title.replace(/[^0-9]/g, ""), 10) || levels.findIndex((lvl) => lvl.id === selectedLevel.id) + 1 || 1
  const selectedIsLocked = selectedLevelNumber >= LOCKED_LEVEL_MIN

  const showLockedAlert = () => {
    Alert.alert("Locked Level", "Improve your level to unlock.")
  }

  return (
    <View style={styles.stageContainer}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.levelScrollContent}>
        <Text preset="heading" style={styles.sectionTitle}>
          Choose a level
        </Text>
        <Text style={[styles.sectionSubtitle, { color: colors.textDim }]}>
          Each level adds more hits to the four-count groove.
        </Text>
        <View style={styles.cardGrid}>
          {levels.map((level, index) => {
            const levelNumber = parseInt(level.title.replace(/[^0-9]/g, ""), 10) || index + 1
            const isLocked = levelNumber >= LOCKED_LEVEL_MIN
            const isActive = level.id === selectedLevel.id
            return (
              <TouchableOpacity
                key={level.id}
                onPress={() => {
                  if (isLocked) {
                    showLockedAlert()
                    return
                  }
                  onSelectLevel(level)
                }}
                activeOpacity={0.85}
                style={[
                  styles.trackCard,
                  { borderColor: isActive ? colors.tint : colors.palette.neutral500 },
                  isActive && { backgroundColor: colors.tint + "1A" },
                  isLocked && styles.lockedTrackCard,
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.trackTitle, { color: colors.text }]}>{level.title}</Text>
                  <Text style={[styles.trackMeta, { color: colors.textDim }]}>{level.description}</Text>
                </View>
                {isLocked ? (
                  <View style={styles.lockedBadge}>
                    <Text style={[styles.lockedBadgeText, { color: colors.text }]}>Locked</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            )
          })}
        </View>
      </ScrollView>
      <SafeAreaView edges={["bottom"]} style={styles.levelActionsSafeArea}>
        <View style={[styles.levelActionsBar, { backgroundColor: colors.background + "F2" }]}>
          <TouchableOpacity
            style={[
              styles.primaryButton,
              { backgroundColor: colors.tint, flex: 1, opacity: selectedIsLocked ? 0.55 : 1 },
            ]}
            onPress={() => {
              if (selectedIsLocked) {
                showLockedAlert()
                return
              }
              onStartLevel(selectedLevel)
            }}
          >
            <Text style={styles.primaryButtonText}>
              {selectedIsLocked ? "Locked" : "Start Level"}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.floatingSecondaryButton, { borderColor: colors.text + "33" }]}
            onPress={onBack}
          >
            <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  )
}

const PlayStage: React.FC<{
  stage: Stage
  level: RhythmLevel | null
  pattern: number[]
  score: RhythmScoreSnapshot | null
  feedback: FeedbackState | null
  feedbackAnim: Animated.Value
  tapPulseAnim: Animated.Value
  beatPulseAnim: Animated.Value
  remainingSeconds: number
  currentSubdivision: number
  bestScore: number | null
  onReplay: () => void
  onChangeLevel: () => void
  onExit: () => void
  onTapInput: () => void
  poseInputPreference: boolean
  poseCameraActive: boolean
  poseDetected: boolean
  poseDetectionQuality: number
  poseStatusMessage: string | null
  onTogglePoseInput: (value: boolean) => void
  poseInputAvailable: boolean
  bpm: number
}> = ({
  stage,
  level,
  pattern,
  score,
  feedback,
  feedbackAnim,
  tapPulseAnim,
  beatPulseAnim,
  remainingSeconds,
  currentSubdivision,
  bestScore,
  onReplay,
  onChangeLevel,
  onExit,
  onTapInput,
  poseInputPreference,
  poseCameraActive,
  poseDetected,
  poseDetectionQuality,
  poseStatusMessage,
  onTogglePoseInput,
  poseInputAvailable,
  bpm,
}) => {
  const {
    theme: { colors },
  } = useAppTheme()
  const patternSet = useMemo(() => new Set(pattern), [pattern])
  const showStageGradient = !poseCameraActive
  const gradientColors: [string, string] = ["rgba(10,10,20,0.9)", "rgba(0,0,0,0.92)"]
  const renderMotionToggleInline = () => (
    <View
      style={[
        styles.motionInlineContainer,
        { backgroundColor: colors.background + "E6", borderColor: colors.border + "33" },
      ]}
    >
      <View style={styles.motionInlineRow}>
        <Text style={[styles.motionInlineLabel, { color: colors.textDim }]}>Motion</Text>
        <Switch
          value={poseInputPreference}
          onValueChange={onTogglePoseInput}
          trackColor={{ false: colors.tintInactive + "55", true: colors.tint + "55" }}
          thumbColor={poseInputPreference ? colors.tint : "#f4f3f4"}
          ios_backgroundColor={colors.tintInactive + "55"}
          disabled={!poseInputAvailable && !poseInputPreference}
          style={styles.motionInlineSwitch}
        />
      </View>
      {poseInputPreference ? (
        <Text style={[styles.motionInlineStatus, { color: colors.text }]}>
          {poseStatusMessage || (poseDetected ? `Tracking ${Math.round(poseDetectionQuality)}%` : "Searching...")}
        </Text>
      ) : null}
    </View>
  )

  const renderTopHUD = () => (
    <View style={styles.beatScaleWrapper}>
      <View style={styles.beatScaleHeader}>
        <View style={styles.hudChip}>
          <Text style={[styles.hudChipLabel, { color: colors.textDim }]}>Level</Text>
          <Text style={[styles.hudChipValue, { color: colors.text }]}>{level?.title ?? "Level 1"}</Text>
        </View>
        <View style={styles.hudChip}>
          <Text style={[styles.hudChipLabel, { color: colors.textDim }]}>BPM</Text>
          <Text style={[styles.hudChipValue, { color: colors.text }]}>{bpm}</Text>
        </View>
      </View>
      <View style={styles.beatScaleContainer}>
        <View style={styles.beatScaleRail} />
        <View style={styles.beatScaleTicks}>
          {Array.from({ length: 16 }).map((_, index) => {
            const beat = Math.floor(index / 4)
            const subdivision = ["1", "e", "&", "a"][index % 4]
            const isPrimary = subdivision === "1"
            const positionInPattern = patternSet.has(index)
            const isActive = stage === "play" && currentSubdivision % 16 === index
            return (
              <Animated.View
                key={index}
                style={[
                  styles.beatTick,
                  positionInPattern && isActive ? { transform: [{ scale: beatPulseAnim }] } : undefined,
                ]}
              >
                <View
                  style={[
                    styles.beatTickLine,
                    isPrimary ? styles.beatTickLineAccent : styles.beatTickLineMinor,
                    positionInPattern ? { backgroundColor: colors.tint + "55" } : null,
                    isActive ? { backgroundColor: colors.tint } : null,
                  ]}
                />
                <Text
                  style={[
                    styles.beatTickLabel,
                    isPrimary ? styles.beatTickLabelAccent : styles.beatTickLabelMinor,
                    positionInPattern ? { color: colors.tint } : null,
                    isActive ? { color: colors.tint } : null,
                  ]}
                >
                  {isPrimary ? beat + 1 : subdivision}
                </Text>
              </Animated.View>
            )
          })}
        </View>
      </View>
      <View style={styles.motionInlineWrapper}>{renderMotionToggleInline()}</View>
    </View>
  )

  const renderFeedback = () =>
    feedback ? (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.feedbackBanner,
          styles.feedbackFloating,
          {
            opacity: feedbackAnim,
            backgroundColor:
              feedback?.bucket === "green"
                ? "#2ecc71"
                : feedback?.bucket === "yellow"
                ? "#f1c40f"
                : feedback?.bucket === "red"
                ? "#e74c3c"
                : "rgba(255,255,255,0.12)",
          },
        ]}
      >
        <Text style={styles.feedbackText}>
          {`${feedback.bucket === "green" ? "Match" : "Miss"} - ${feedback.label}`}
        </Text>
      </Animated.View>
    ) : null

  const renderAccuracyBar = () => {
    const percent = Math.max(0, Math.min(100, score?.accuracyPercent ?? 0))
    return (
      <View style={styles.accuracyBarContainer}>
        <View style={styles.accuracyBarHeader}>
          <Text style={[styles.accuracyBarTitle, { color: colors.textDim }]}>Rhythm Accuracy</Text>
          <Text style={[styles.accuracyBarPercent, { color: colors.text }]}>{percent}%</Text>
        </View>
        <View style={[styles.accuracyBarTrack, { backgroundColor: colors.palette.neutral700 + "55" }]}>
          <View style={[styles.accuracyBarFill, { width: `${percent}%`, backgroundColor: colors.tint }]} />
        </View>
      </View>
    )
  }

  const renderBottomHud = () => (
    <View style={styles.bottomHud}>
      <View style={styles.timerPill}>
        <Text style={[styles.timerText, { color: colors.text }]}>{remainingSeconds}s</Text>
      </View>
    </View>
  )

  const renderResultsModal = () =>
    stage === "results" ? (
      <ResultsModal
        level={level}
        score={score}
        bestScore={bestScore}
        onReplay={onReplay}
        onChangeLevel={onChangeLevel}
        onExit={onExit}
      />
    ) : null

  return (
    <View style={StyleSheet.absoluteFillObject}>
      {showStageGradient ? (
        <LinearGradient colors={gradientColors} style={StyleSheet.absoluteFillObject} />
      ) : (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="none" />
      )}
      {renderTopHUD()}
      {renderAccuracyBar()}
      <View style={styles.tapModeContent}>
        {renderFeedback()}
        <Text style={[styles.tapModeTitle, { color: colors.text }]}>
          {poseInputPreference ? "Flick with the beat" : "Tap with the beat"}
        </Text>
        <Text style={[styles.tapModeSubtitle, { color: colors.textDim }]}>
          {level?.displayPattern}
          {poseInputPreference ? "  •  Keep hips + knees in frame" : ""}
        </Text>
        {renderBottomHud()}
        <View style={styles.tapPadContainer}>
          <Animated.View style={{ transform: [{ scale: tapPulseAnim }] }}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onTapInput}
              style={[styles.tapPad, { borderColor: colors.tint, backgroundColor: colors.tint + "15" }]}
            >
              <Text style={[styles.tapPadLabel, { color: colors.tint }]}>Tap</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </View>

      {renderResultsModal()}
    </View>
  )
}

const ResultsModal: React.FC<{
  level: RhythmLevel | null
  score: RhythmScoreSnapshot | null
  bestScore: number | null
  onReplay: () => void
  onChangeLevel: () => void
  onExit: () => void
}> = ({ level, score, bestScore, onReplay, onChangeLevel, onExit }) => {
  const {
    theme: { colors },
  } = useAppTheme()

  return (
    <Modal visible transparent animationType="fade">
      <BlurView intensity={60} tint="dark" style={styles.resultsOverlay}>
        <View style={[styles.resultsCard, { backgroundColor: colors.background }]}>
          <Text preset="heading" style={[styles.resultsTitle, { color: colors.text }]}>
            Round Completed
          </Text>
          <Text style={[styles.resultsSubtitle, { color: colors.textDim }]}>
            Accuracy {score?.accuracyPercent ?? 0}% • Max Combo {score?.maxCombo ?? 0}
          </Text>
          {level ? (
            <Text style={[styles.resultsSubtitle, { color: colors.textDim }]}>Level: {level.title}</Text>
          ) : null}

          <View style={styles.resultsStatsRow}>
            <StatBubble label="Perfect" value={score?.greens ?? 0} color="#2ecc71" />
            <StatBubble label="Almost" value={score?.yellows ?? 0} color="#f1c40f" />
            <StatBubble label="Late" value={score?.reds ?? 0} color="#e67e22" />
          </View>

          {bestScore !== null && (
            <Text style={[styles.bestScoreNote, { color: colors.textDim }]}>
              Personal best: {bestScore}% accuracy
            </Text>
          )}

          <View style={styles.resultsActions}>
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: colors.tint, flex: 1 }]}
              onPress={onReplay}
            >
              <Text style={styles.primaryButtonText}>Replay</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.secondaryAction]} onPress={onChangeLevel}>
              <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Levels</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={onExit} style={styles.resultsClose}>
            <Text style={[styles.secondaryButtonText, { color: colors.textDim }]}>Exit</Text>
          </TouchableOpacity>
        </View>
      </BlurView>
    </Modal>
  )
}

const StatBubble: React.FC<{ label: string; value: number; color: string }> = ({ label, value, color }) => (
  <View style={[styles.statBubble, { borderColor: color }]}>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
)

const styles = StyleSheet.create({
  stageContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 120,
  },
  backgroundArtwork: {
    ...StyleSheet.absoluteFillObject,
  },
  introContent: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  introTitle: {
    color: "white",
    textAlign: "left",
  },
  levelSummary: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginTop: 24,
    marginBottom: 16,
  },
  poseToggleCard: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    marginBottom: 24,
  },
  poseToggleTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  poseToggleDescription: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  poseToggleHint: {
    fontSize: 12,
    marginTop: 8,
  },
  levelSummaryTitle: {
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  levelSummaryName: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 8,
  },
  levelSummaryPattern: {
    marginTop: 4,
    fontSize: 14,
  },
  topOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  closeButtonLabel: {
    color: "white",
    fontSize: 18,
    fontWeight: "600",
  },
  introSubtitle: {
    fontSize: 18,
    marginTop: 16,
    marginBottom: 24,
    maxWidth: 320,
  },
  bestScorePill: {
    alignSelf: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 24,
  },
  primaryButton: {
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 16,
    letterSpacing: 0.5,
  },
  secondaryButton: {
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  secondaryButtonText: {
    fontWeight: "600",
  },
  sectionTitle: {
    color: "white",
    textAlign: "left",
  },
  sectionSubtitle: {
    fontSize: 16,
    marginTop: 8,
    marginBottom: 20,
  },
  cardGrid: {
    flexDirection: "column",
    gap: 14,
  },
  trackCard: {
    flexDirection: "row",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 16,
  },
  lockedTrackCard: {
    opacity: 0.55,
  },
  trackArtwork: {
    width: 64,
    height: 64,
    borderRadius: 16,
  },
  trackTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 4,
  },
  trackMeta: {
    fontSize: 12,
    marginBottom: 4,
  },
  lockedBadge: {
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    backgroundColor: "rgba(0,0,0,0.2)",
  },
  lockedBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  trackBlurb: {
    fontSize: 14,
  },
  gestureCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 20,
  },
  gestureEmoji: {
    fontSize: 28,
    marginBottom: 12,
  },
  gestureTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  gestureDescription: {
    fontSize: 14,
    marginTop: 6,
  },
  beatScaleWrapper: {
    position: "absolute",
    top: SCREEN.height * 0.18,
    left: 20,
    right: 20,
    paddingTop: 12,
  },
  beatScaleHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  beatScaleContainer: {
    paddingTop: 12,
  },
  beatScaleRail: {
    height: 2,
    backgroundColor: "rgba(255,255,255,0.35)",
    borderRadius: 1,
  },
  beatScaleTicks: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -14,
  },
  beatTick: {
    alignItems: "center",
  },
  beatTickLine: {
    width: 2,
    height: 14,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 1,
    marginBottom: 6,
  },
  beatTickLineAccent: {
    height: 34,
    backgroundColor: "white",
  },
  beatTickLineMinor: {
    height: 22,
  },
  beatTickLabel: {
    fontSize: 12,
    color: "rgba(255,255,255,0.65)",
    fontWeight: "600",
  },
  beatTickLabelAccent: {
    fontSize: 16,
    color: "white",
  },
  beatTickLabelMinor: {
    fontSize: 11,
    fontWeight: "500",
  },
  patternSubtitle: {
    marginTop: 12,
    textAlign: "center",
    fontSize: 12,
    letterSpacing: 0.8,
  },
  hudChip: {
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  hudChipLabel: {
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  hudChipValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  feedbackBanner: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 999,
  },
  feedbackFloating: {
    position: "absolute",
    top: -56,
    alignSelf: "center",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  feedbackText: {
    fontWeight: "600",
    color: "white",
    letterSpacing: 0.5,
  },
  bottomHud: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 32,
    paddingHorizontal: 12,
    marginTop: 16,
  },
  timerPill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  timerText: {
    fontSize: 16,
    fontWeight: "600",
  },
  accuracyBarContainer: {
    marginHorizontal: 20,
    marginTop: 110,
    marginBottom: 48,
  },
  accuracyBarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  accuracyBarTitle: {
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    fontWeight: "600",
  },
  accuracyBarPercent: {
    fontSize: 18,
    fontWeight: "700",
  },
  accuracyBarTrack: {
    height: 8,
    borderRadius: 999,
    overflow: "hidden",
  },
  accuracyBarFill: {
    height: "100%",
    borderRadius: 999,
  },
  tapModeContent: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 24,
    marginTop: 220,
    width: "100%",
    position: "relative",
  },
  tapModeTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 24,
  },
  tapModeSubtitle: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 24,
  },
  motionInlineWrapper: {
    alignItems: "flex-end",
    marginTop: 12,
  },
  motionInlineContainer: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 140,
  },
  motionInlineRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  motionInlineLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginRight: 6,
    textTransform: "uppercase",
  },
  motionInlineStatus: {
    fontSize: 11,
    marginTop: 4,
    textAlign: "right",
  },
  motionInlineSwitch: {
    transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }],
  },
  tapPadContainer: {
    marginTop: "auto",
    alignItems: "center",
    paddingBottom: 48,
    width: "100%",
  },
  tapPad: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
  },
  tapPadLabel: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 1,
  },
  resultsOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  resultsCard: {
    width: "100%",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
  },
  resultsTitle: {
    textAlign: "center",
  },
  resultsSubtitle: {
    textAlign: "center",
    marginTop: 8,
    marginBottom: 24,
  },
  statBubble: {
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    alignItems: "center",
    minWidth: 90,
  },
  statValue: {
    fontSize: 22,
    fontWeight: "700",
  },
  statLabel: {
    color: "white",
    marginTop: 4,
  },
  resultsStatsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 20,
  },
  bestScoreNote: {
    fontSize: 12,
    marginBottom: 12,
  },
  resultsActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    width: "100%",
  },
  secondaryAction: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  resultsClose: {
    marginTop: 16,
  },
  hudCard: {
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 20,
    padding: 16,
  },
  backButton: {
    alignSelf: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  backButtonText: {
    color: "white",
    fontWeight: "600",
    letterSpacing: 0.4,
  },
  levelScrollContent: {
    paddingBottom: 200,
  },
  levelActionsSafeArea: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
  },
  levelActionsBar: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  floatingSecondaryButton: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
})

export default RhythmSenseScreen

