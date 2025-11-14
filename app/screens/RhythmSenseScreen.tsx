import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Dimensions, ImageBackground, Modal, StatusBar, StyleSheet, TouchableOpacity, View, Animated } from "react-native"
import { useFocusEffect, useNavigation } from "@react-navigation/native"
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

const SCREEN = Dimensions.get("window")
const STORAGE_KEY = "rhythmSense.bestScore"

type Stage = "intro" | "levels" | "play" | "results"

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
]

const BASE_BPM = 80

export const RhythmSenseScreen: React.FC = () => {
  const navigation = useNavigation()
  const { theme } = useAppTheme()

  const [stage, setStage] = useState<Stage>("intro")
  const [selectedLevel, setSelectedLevel] = useState<RhythmLevel>(LEVELS[0])
  const [activePattern, setActivePattern] = useState<number[]>(LEVELS[0].pattern)
  const [score, setScore] = useState<RhythmScoreSnapshot | null>(null)
  const [bestScore, setBestScore] = useState<number | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(20)
  const [feedback, setFeedback] = useState<FeedbackState | null>(null)
  const [currentSubdivision, setCurrentSubdivision] = useState(0)
  const feedbackAnim = useRef(new Animated.Value(0)).current
  const tapPulseAnim = useRef(new Animated.Value(1)).current
  const beatPulseAnim = useRef(new Animated.Value(1)).current

  const beatEngineRef = useRef<BeatEngine | null>(null)
  const evaluatorRef = useRef<RhythmEvaluator | null>(null)
  const countdownTimerRef = useRef<NodeJS.Timeout | null>(null)
  const beatUnsubscribeRef = useRef<(() => void) | null>(null)
  const metronomeReadyRef = useRef(false)
  const metronomeSoundsRef = useRef<{
    accent: Audio.Sound | null
    snare: Audio.Sound | null
    hihat: Audio.Sound | null
  }>({
    accent: null,
    snare: null,
    hihat: null,
  })
  const patternSetRef = useRef(new Set(activePattern))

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

  const cleanupBeatEngine = useCallback(() => {
    beatUnsubscribeRef.current?.()
    beatUnsubscribeRef.current = null
    beatEngineRef.current?.stop()
    beatEngineRef.current = null
  }, [])

  const ensureMetronomeSounds = useCallback(async () => {
    if (!metronomeReadyRef.current) {
      const accent = new Audio.Sound()
      await accent.loadAsync(bassAsset, { shouldPlay: false, volume: 1 })

      const snare = new Audio.Sound()
      await snare.loadAsync(snareAsset, { shouldPlay: false, volume: 0.9 })

      const hihat = new Audio.Sound()
      await hihat.loadAsync(hihatAsset, { shouldPlay: false, volume: 0.8 })

      metronomeSoundsRef.current = { accent, snare, hihat }
      metronomeReadyRef.current = true
    }
    return metronomeSoundsRef.current
  }, [])

  useFocusEffect(
    useCallback(() => {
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

      const { accent, hihat } = metronomeSoundsRef.current as {
        accent: Audio.Sound | null
        snare: Audio.Sound | null
        hihat: Audio.Sound | null
      }

      const sound =
        event.subdivision === "&" || event.subdivision === "e" || event.subdivision === "a"
          ? hihat ?? accent
          : accent

      if (sound) {
        sound
          .setPositionAsync(0)
          .then(() => sound.playAsync().catch(() => sound.replayAsync().catch(() => {})))
          .catch(() => sound.replayAsync().catch(() => {}))
      }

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
    if (stage === "results") return
    cleanupBeatEngine()
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current)
      countdownTimerRef.current = null
    }
    setStage("results")
    if (score?.accuracyPercent) {
      setBestScore((prev) => {
        if (prev === null || score.accuracyPercent > prev) {
          AsyncStorage.setItem(STORAGE_KEY, score.accuracyPercent.toString()).catch(() => null)
          return score.accuracyPercent
        }
        return prev
      })
    }
  }, [cleanupBeatEngine, score, stage])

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
        const beatEngine = new BeatEngine({ bpm: BASE_BPM })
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
    [cleanupBeatEngine, ensureMetronomeSounds, handleRoundComplete, playMetronomeClick],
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

  const renderStage = useMemo(() => {
    switch (stage) {
      case "intro":
        return (
          <IntroStage
            activeLevel={selectedLevel}
            bestScore={bestScore}
            onStart={() => handleStartGame(LEVELS[0])}
            onSelectLevels={() => setStage("levels")}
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
  ])

  return (
    <View style={{ flex: 1, backgroundColor: "black" }}>
      <StatusBar hidden />
      <Screen preset="fixed" backgroundColor="black">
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
}> = ({ activeLevel, bestScore, onStart, onSelectLevels }) => {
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

  return (
    <View style={styles.stageContainer}>
      <Text preset="heading" style={styles.sectionTitle}>
        Choose a level
      </Text>
      <Text style={[styles.sectionSubtitle, { color: colors.textDim }]}>
        Each level adds more hits to the four-count groove.
      </Text>
      <View style={styles.cardGrid}>
        {levels.map((level) => {
          const isActive = level.id === selectedLevel.id
          return (
            <TouchableOpacity
              key={level.id}
              onPress={() => onSelectLevel(level)}
              activeOpacity={0.85}
              style={[
                styles.trackCard,
                { borderColor: isActive ? colors.tint : colors.palette.neutral500 },
                isActive && { backgroundColor: colors.tint + "1A" },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.trackTitle, { color: colors.text }]}>{level.title}</Text>
                <Text style={[styles.trackMeta, { color: colors.textDim }]}>{level.description}</Text>
                <Text style={[styles.trackMeta, { color: colors.textDim, marginTop: 6 }]}>{level.displayPattern}</Text>
              </View>
            </TouchableOpacity>
          )
        })}
      </View>
      <TouchableOpacity
        style={[styles.primaryButton, { backgroundColor: colors.tint, marginTop: 24 }]}
        onPress={() => onStartLevel(selectedLevel)}
      >
        <Text style={styles.primaryButtonText}>Start Level</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.secondaryButton, { marginTop: 16 }]} onPress={onBack}>
        <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Back</Text>
      </TouchableOpacity>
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
}) => {
  const {
    theme: { colors },
  } = useAppTheme()
  const patternSet = useMemo(() => new Set(pattern), [pattern])

  const renderTopHUD = () => (
    <View style={styles.beatScaleWrapper}>
      <View style={styles.beatScaleHeader}>
        <View style={styles.hudChip}>
          <Text style={[styles.hudChipLabel, { color: colors.textDim }]}>Level</Text>
          <Text style={[styles.hudChipValue, { color: colors.text }]}>{level?.title ?? "Level 1"}</Text>
        </View>
        <View style={styles.hudChip}>
          <Text style={[styles.hudChipLabel, { color: colors.textDim }]}>BPM</Text>
          <Text style={[styles.hudChipValue, { color: colors.text }]}>{BASE_BPM}</Text>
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
      <LinearGradient colors={["rgba(10,10,20,0.9)", "rgba(0,0,0,0.92)"]} style={StyleSheet.absoluteFillObject} />
      {renderTopHUD()}
      {renderAccuracyBar()}
      <View style={styles.tapModeContent}>
        {renderFeedback()}
        <Text style={[styles.tapModeTitle, { color: colors.text }]}>Tap with the beat</Text>
        <Text style={[styles.tapModeSubtitle, { color: colors.textDim }]}>{level?.displayPattern}</Text>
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
})

export default RhythmSenseScreen

