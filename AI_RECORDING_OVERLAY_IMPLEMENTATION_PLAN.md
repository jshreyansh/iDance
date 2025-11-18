# 🎯 AI Recording Overlay - Comprehensive Implementation Plan

## 📋 Executive Summary

Create a new `AIRecordingOverlay` component that combines:
- **UX Excellence** from `RecordingOverlay`: PIP form factor, modal overlay, smooth state transitions
- **AI Capabilities** from `ChallengeRecordingScreen`: Real-time pose detection, live scoring, feedback

**Goal**: Provide users with a premium recording experience with AI-powered real-time feedback while maintaining the non-intrusive overlay UX.

---

## 🏗️ Architecture Overview

### Component Structure

```
app/components/
  ├── RecordingOverlay.tsx          (Existing - unchanged)
  └── AIRecordingOverlay.tsx        (NEW - with AI features)
      ├── Main Component
      ├── AIFeedbackOverlay         (Score display, animations)
      ├── ReviewDrawer              (Enhanced with AI score history)
      └── AISettingsPanel           (Optional: AI toggle, config)
```

### Service Dependencies

```
app/services/
  ├── realtimeFeedback.ts           (✅ Exists - orchestration)
  ├── poseDetection.ts              (✅ Exists - MediaPipe/MLKit)
  ├── nativePoseDetection.ts        (✅ Exists - VisionCamera wrapper)
  └── dtwScoring.ts                 (✅ Exists - similarity calculation)
```

---

## 📐 Component Interface Design

### Props Interface

```typescript
interface AIRecordingOverlayProps {
  // Core props (same as RecordingOverlay)
  visible: boolean
  videoUrl: string
  initialTimestamp?: number
  practiceMode?: {
    isActive: boolean
    segmentStart: number
    segmentEnd: number
    playbackSpeed: number
    isLooping: boolean
  }
  onClose: () => void
  onSave?: (videoUri: string, duration: number, aiScore?: number) => void
  
  // AI-specific props
  enableAI?: boolean              // Default: true - AI enabled by default
  aiConfig?: {
    windowSize?: number           // Default: 30 frames
    smoothingFactor?: number      // Default: 0.3
    minConfidence?: number        // Default: 0.5
    targetFPS?: number            // Default: 30
    showScoreOverlay?: boolean    // Default: true
    showGreatAnimation?: boolean  // Default: true
  }
}
```

### State Management Structure

```typescript
// Recording states (from RecordingOverlay)
const [recordingState, setRecordingState] = useState<RecordingState>('loading')
const [cameraReady, setCameraReady] = useState(false)
const [referenceVideoLoaded, setReferenceVideoLoaded] = useState(false)
const [referenceVideoSeeked, setReferenceVideoSeeked] = useState(false)
const [isRecordingActive, setIsRecordingActive] = useState(false)
const [recordedVideo, setRecordedVideo] = useState<RecordedVideo | null>(null)

// AI-specific states
const [aiEnabled, setAiEnabled] = useState(enableAI ?? true)
const [aiInitialized, setAiInitialized] = useState(false)
const [aiInitializing, setAiInitializing] = useState(false)
const [aiScore, setAiScore] = useState<number>(0)
const [aiFeedback, setAiFeedback] = useState<FeedbackState | null>(null)
const [showGreatFeedback, setShowGreatFeedback] = useState(false)
const [aiError, setAiError] = useState<string | null>(null)
const [aiScoreHistory, setAiScoreHistory] = useState<number[]>([]) // For review drawer
```

---

## 🔄 Complete Flow Diagram

### User Flow

```
1. User taps "Record with AI" button in VideoReelScreen
   ↓
2. AIRecordingOverlay opens (visible=true)
   ↓
3. INITIALIZATION PHASE (parallel):
   - Camera permission request
   - VisionCamera initialization
   - Reference video loading
   - AI Service initialization (if enabled)
     - Extract poses from reference video (background task)
     - Initialize pose detector
   ↓
4. LOADING STATE:
   - Show progress indicators for each step
   - Camera: ✅ / ⏳
   - Video: ✅ / ⏳
   - AI: ✅ / ⏳ / ❌ (optional - doesn't block if fails)
   ↓
5. PREVIEW STATE:
   - Reference video paused at correct timestamp
   - PIP camera showing user
   - "Start Recording" button
   - AI toggle visible (if needed)
   ↓
6. User taps "Start Recording"
   ↓
7. COUNTDOWN STATE:
   - 5-4-3-2-1-GO! animation
   ↓
8. RECORDING STATE:
   - Reference video plays
   - Camera records
   - AI processes frames (if enabled):
     - Frame processor detects poses (30fps)
     - Poses sent to realtimeFeedbackService
     - Score calculated in real-time
     - Score overlay updates
     - "Great!" animation triggers (score > 80%)
   ↓
9. User stops recording / Auto-stop at segment end
   ↓
10. REVIEW STATE:
    - Bottom drawer slides up
    - Side-by-side video comparison
    - AI score summary (if available)
    - Frame-by-frame score graph
    - Actions: Retake, Save, Get Detailed Score
    ↓
11. User chooses action → onSave or onClose
```

---

## 🧩 Implementation Details

### Phase 1: Component Foundation

#### Step 1.1: Create Base Component

**File**: `app/components/AIRecordingOverlay.tsx`

**Initial Structure**:
```typescript
import React, { useState, useRef, useEffect, useCallback } from 'react'
import { View, Text, TouchableOpacity, Modal, Platform, ActivityIndicator } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import Video from 'react-native-video'
import { useCameraDevice, useCameraPermission, useCameraFormat, useFrameProcessor, Camera, runOnJS } from 'react-native-vision-camera'
import { detectPoseFromFrame } from '@/services/nativePoseDetection'
import { realtimeFeedbackService, FeedbackState } from '@/services/realtimeFeedback'
import { BlurView } from 'expo-blur'
import * as FileSystem from 'expo-file-system'

// ... rest of imports
```

#### Step 1.2: Copy Core Structure from RecordingOverlay

- Copy all recording state management
- Copy VisionCamera setup
- Copy reference video handling
- Copy state machine logic (loading → preview → countdown → recording → review)
- Copy review drawer structure

### Phase 2: AI Service Integration

#### Step 2.1: Reference Video Pose Extraction (CRITICAL CHALLENGE)

**Problem**: `realtimeFeedbackService.initialize()` expects `HTMLVideoElement`, but we're on native using `react-native-video`.

**Solution Options**:

**Option A: Native Video Frame Extraction (Recommended)**
```typescript
// Create helper function for native pose extraction
async function extractPosesFromNativeVideo(
  videoUrl: string,
  segmentStart?: number,
  segmentEnd?: number
): Promise<PoseLandmarks[]> {
  // Use expo-av Video component temporarily
  const { Video: AVVideo } = await import('expo-av')
  
  // Create hidden video element
  const videoRef = useRef<AVVideo>(null)
  
  const poses: PoseLandmarks[] = []
  const frameRate = 30
  const frameDuration = 1 / frameRate
  
  const startTime = segmentStart || 0
  const endTime = segmentEnd || (await getVideoDuration(videoUrl))
  
  // Load video and extract frames
  for (let time = startTime; time < endTime; time += frameDuration) {
    // Seek to frame
    await videoRef.current?.setPositionAsync(time * 1000)
    
    // Extract frame (convert to ImageData/Canvas)
    // Use poseDetectionService.detectPose(frame)
    // Add to poses array
  }
  
  return poses
}
```

**Option B: Pre-extract on Backend (Performance Optimized)**
- Backend extracts poses when video is analyzed/uploaded
- Store poses as JSON in video metadata
- AIRecordingOverlay fetches poses from API
- Fallback to Option A if not available

**Option C: Hybrid Approach (Best UX)**
- Check if poses cached/pre-extracted
- If yes: Use cached poses (instant)
- If no: Extract on first load (show progress)
- Cache extracted poses locally

**Recommended**: **Option C (Hybrid)** - Best balance of performance and reliability.

#### Step 2.2: AI Initialization Logic

```typescript
useEffect(() => {
  if (!visible || !aiEnabled) {
    // Cleanup if closing or AI disabled
    if (!visible) {
      cleanupAI()
    }
    return
  }

  initializeAIService()
}, [visible, aiEnabled, videoUrl, practiceMode])

const initializeAIService = async () => {
  try {
    setAiInitializing(true)
    setAiError(null)
    
    // Step 1: Initialize pose detector
    await poseDetectionService.initialize()
    
    // Step 2: Extract reference poses
    const segmentStart = practiceMode?.segmentStart || 0
    const segmentEnd = practiceMode?.segmentEnd || await getVideoDuration(videoUrl)
    
    const referencePoses = await extractPosesFromNativeVideo(
      videoUrl,
      segmentStart,
      segmentEnd
    )
    
    if (referencePoses.length === 0) {
      throw new Error('No poses extracted from reference video')
    }
    
    // Step 3: Initialize realtime feedback service
    // Need to modify realtimeFeedbackService to accept poses directly
    // OR create native video wrapper
    await realtimeFeedbackService.initializeWithPoses(referencePoses, {
      windowSize: aiConfig?.windowSize || 30,
      smoothingFactor: aiConfig?.smoothingFactor || 0.3,
      minConfidence: aiConfig?.minConfidence || 0.5,
      targetFPS: aiConfig?.targetFPS || 30,
    })
    
    // Step 4: Register callbacks
    realtimeFeedbackService.onFeedback((feedback: FeedbackState) => {
      setAiFeedback(feedback)
      setAiScore(feedback.currentScore)
      
      // Track score history
      setAiScoreHistory(prev => [...prev, feedback.currentScore])
      
      // Trigger "Great!" animation
      if (feedback.currentScore >= 80 && !showGreatFeedback && aiConfig?.showGreatAnimation !== false) {
        setShowGreatFeedback(true)
        setTimeout(() => setShowGreatFeedback(false), 2000)
      }
    })
    
    setAiInitialized(true)
    console.log(`✅ AI initialized: ${referencePoses.length} reference poses`)
    
  } catch (error) {
    console.error('❌ AI initialization failed:', error)
    setAiError(error instanceof Error ? error.message : 'AI feedback unavailable')
    // Continue without AI - graceful degradation
    setAiEnabled(false)
  } finally {
    setAiInitializing(false)
  }
}
```

**Note**: Need to add `initializeWithPoses()` method to `realtimeFeedbackService` or create wrapper.

#### Step 2.3: Frame Processor Integration

```typescript
// Handler for detected poses
const handlePoseDetected = useCallback((pose: PoseLandmarks, timestamp: number) => {
  if (aiEnabled && aiInitialized && isRecordingActive) {
    realtimeFeedbackService.processFrame(pose, timestamp)
  }
}, [aiEnabled, aiInitialized, isRecordingActive])

// Frame processor for VisionCamera
const frameProcessor = useFrameProcessor((frame) => {
  'worklet'
  
  if (!aiEnabled || !isRecordingActive) {
    return
  }
  
  // Throttle to target FPS
  runAtTargetFps(aiConfig?.targetFPS || 30, () => {
    try {
      // Detect pose from frame
      const pose = detectPoseFromFrame(frame)
      
      if (pose) {
        // Send to JS thread for processing
        runOnJS(handlePoseDetected)(pose, Date.now())
      }
    } catch (error) {
      // Silently fail - don't crash recording
      console.error('Frame processing error:', error)
    }
  })
}, [aiEnabled, isRecordingActive, handlePoseDetected])

// Apply to VisionCamera
<Camera
  ref={cameraRef}
  device={frontDevice}
  format={cameraFormat}
  isActive={true}
  frameProcessor={frameProcessor}  // ADD THIS
  video={true}
  audio={false}
  onInitialized={() => setCameraReady(true)}
/>
```

#### Step 2.4: Start/Stop AI Processing

```typescript
// In startRecording()
const startRecording = async () => {
  // ... existing recording setup ...
  
  // Start AI processing
  if (aiEnabled && aiInitialized) {
    try {
      realtimeFeedbackService.start()
      console.log('🎯 AI feedback started')
    } catch (error) {
      console.error('⚠️ Failed to start AI feedback:', error)
      // Continue recording without AI
    }
  }
  
  // ... rest of recording logic ...
}

// In stopRecording()
const stopRecording = async () => {
  // ... existing stop logic ...
  
  // Stop AI processing
  if (aiEnabled) {
    realtimeFeedbackService.stop()
    console.log('⏹️ AI feedback stopped')
  }
  
  // ... rest of stop logic ...
}
```

### Phase 3: UI Components

#### Step 3.1: AI Loading Indicator

**Location**: Loading state overlay

**Add to Loading State** (lines 638-752 in RecordingOverlay):
```typescript
{recordingState === 'loading' && (
  <View style={styles.loadingOverlay}>
    {/* Existing indicators */}
    <View style={styles.progressIndicator}>
      <MaterialIcons name={cameraReady ? "check-circle" : "radio-button-unchecked"} />
      <Text>Camera</Text>
    </View>
    <View style={styles.progressIndicator}>
      <MaterialIcons name={referenceVideoLoaded ? "check-circle" : "radio-button-unchecked"} />
      <Text>Video</Text>
    </View>
    
    {/* NEW: AI Initialization Indicator */}
    {aiEnabled && (
      <View style={styles.progressIndicator}>
        <MaterialIcons 
          name={
            aiInitialized 
              ? "check-circle" 
              : aiInitializing 
              ? "hourglass-empty" 
              : aiError 
              ? "warning" 
              : "radio-button-unchecked"
          } 
          color={
            aiInitialized 
              ? "#4CAF50" 
              : aiError 
              ? "#FF9800" 
              : undefined
          }
        />
        <Text>
          {aiInitialized 
            ? "AI Ready" 
            : aiInitializing 
            ? "Analyzing video..." 
            : aiError 
            ? "AI Unavailable" 
            : "AI"}
        </Text>
        {aiInitializing && (
          <Text style={styles.subText}>
            Extracting poses from reference video...
          </Text>
        )}
      </View>
    )}
  </View>
)}
```

#### Step 3.2: Live Score Overlay

**Location**: During recording state (bottom-right, above stop button)

**Component**:
```typescript
{isRecordingActive && aiEnabled && aiInitialized && aiFeedback && (
  <View style={[
    styles.aiScoreOverlay,
    {
      position: 'absolute',
      bottom: 160, // Above stop button
      right: 20,
      backgroundColor: getScoreColor(aiScore) + 'E6',
      borderColor: getScoreColor(aiScore),
    }
  ]}>
    {/* Score Badge */}
    <View style={styles.scoreBadge}>
      <Text style={styles.scoreLabel}>LIVE SCORE</Text>
      <Text style={[styles.scoreValue, { color: getScoreColor(aiScore) }]}>
        {Math.round(aiScore)}%
      </Text>
      <Text style={styles.scoreSubtext}>
        {aiFeedback.frameCount} frames
      </Text>
      {aiFeedback.confidence < 0.5 && (
        <Text style={styles.confidenceWarning}>
          Low confidence
        </Text>
      )}
    </View>
    
    {/* Score Bar (optional visual indicator) */}
    <View style={styles.scoreBarContainer}>
      <View 
        style={[
          styles.scoreBar,
          { 
            width: `${aiScore}%`,
            backgroundColor: getScoreColor(aiScore)
          }
        ]} 
      />
    </View>
  </View>
)}
```

**Styling**:
```typescript
const aiScoreOverlay = {
  padding: 12,
  borderRadius: 16,
  borderWidth: 2,
  minWidth: 90,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.3,
  shadowRadius: 4,
  elevation: 5,
}

const scoreBadge = {
  alignItems: 'center',
}

const scoreLabel = {
  fontSize: 8,
  fontWeight: '700',
  color: 'rgba(255,255,255,0.9)',
  textTransform: 'uppercase',
  letterSpacing: 1,
  marginBottom: 4,
}

const scoreValue = {
  fontSize: 28,
  fontWeight: 'bold',
  marginBottom: 2,
}

const scoreSubtext = {
  fontSize: 8,
  color: 'rgba(255,255,255,0.7)',
  marginTop: 2,
}
```

#### Step 3.3: "Great!" Animation

**Location**: Centered overlay during recording

**Component**:
```typescript
{showGreatFeedback && (
  <View style={styles.greatFeedbackOverlay}>
    <Animated.View
      style={[
        styles.greatFeedbackContainer,
        {
          // Animation: fade in + scale up
          opacity: greatAnimation,
          transform: [{ scale: greatAnimation }],
        }
      ]}
    >
      <MaterialIcons name="emoji-events" size={56} color="#FFD700" />
      <Text style={styles.greatFeedbackText}>Great!</Text>
      <Text style={styles.greatFeedbackSubtext}>
        Keep it up! Score: {Math.round(aiScore)}%
      </Text>
    </Animated.View>
  </View>
)}

// Animation setup
const greatAnimation = useRef(new Animated.Value(0)).current

useEffect(() => {
  if (showGreatFeedback) {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(greatAnimation, {
          toValue: 1,
          friction: 3,
          tension: 40,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(1500),
      Animated.timing(greatAnimation, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start()
  }
}, [showGreatFeedback])
```

#### Step 3.4: AI Toggle (Optional in Preview)

**Location**: Top-left corner in preview state

**Component**:
```typescript
{recordingState === 'preview' && (
  <TouchableOpacity
    style={[
      styles.aiToggleButton,
      {
        backgroundColor: aiEnabled 
          ? theme.colors.tint + '80' 
          : 'rgba(0,0,0,0.6)',
      }
    ]}
    onPress={() => {
      if (aiEnabled && !aiInitialized) {
        // Can't disable if still initializing
        return
      }
      setAiEnabled(!aiEnabled)
    }}
    disabled={aiInitializing}
  >
    <MaterialIcons 
      name={aiEnabled ? "auto-awesome" : "auto-awesome-outline"} 
      size={20} 
      color={aiEnabled ? "#FFD700" : "white"} 
    />
    <Text style={styles.aiToggleText}>
      {aiInitializing ? "Loading..." : aiEnabled ? "AI ON" : "AI OFF"}
    </Text>
  </TouchableOpacity>
)}
```

#### Step 3.5: Enhanced Review Drawer

**Enhancement**: Add AI score summary to ReviewDrawer

**Add to ReviewDrawer component**:
```typescript
// AI Score Summary Section (if available)
{aiEnabled && aiScoreHistory.length > 0 && (
  <View style={styles.aiScoreSummary}>
    <View style={styles.aiScoreHeader}>
      <MaterialIcons name="auto-awesome" size={20} color={theme.colors.tint} />
      <Text style={styles.aiScoreTitle}>AI Performance Summary</Text>
    </View>
    
    {/* Average Score */}
    <View style={styles.aiScoreCard}>
      <Text style={styles.aiScoreLabel}>Average Score</Text>
      <Text style={styles.aiScoreValue}>
        {Math.round(
          aiScoreHistory.reduce((a, b) => a + b, 0) / aiScoreHistory.length
        )}%
      </Text>
    </View>
    
    {/* Peak Score */}
    <View style={styles.aiScoreCard}>
      <Text style={styles.aiScoreLabel}>Peak Score</Text>
      <Text style={styles.aiScoreValue}>
        {Math.round(Math.max(...aiScoreHistory))}%
      </Text>
    </View>
    
    {/* Frame-by-Frame Graph (if available) */}
    {aiScoreHistory.length > 0 && (
      <View style={styles.scoreGraph}>
        {aiScoreHistory.map((score, index) => (
          <View
            key={index}
            style={[
              styles.scoreBar,
              {
                height: `${score}%`,
                backgroundColor: getScoreColor(score),
              }
            ]}
          />
        ))}
      </View>
    )}
  </View>
)}
```

### Phase 4: Service Modifications

#### Step 4.1: Extend realtimeFeedbackService

**Add method to accept pre-extracted poses**:

```typescript
// In app/services/realtimeFeedback.ts

/**
 * Initialize with pre-extracted poses (for native video)
 * 
 * @param referencePoses - Pre-extracted pose landmarks from reference video
 * @param config - Optional custom configuration
 */
async initializeWithPoses(
  referencePoses: PoseLandmarks[],
  config?: Partial<RealtimeFeedbackConfig>
): Promise<void> {
  console.log('🚀 Initializing real-time feedback with pre-extracted poses...')
  
  if (config) {
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.scoreSmoothing = new ScoreSmoothing(this.config.smoothingFactor)
    this.frameInterval = 1000 / this.config.targetFPS
  }

  // Initialize pose detector (for user camera frames)
  await poseDetectionService.initialize()

  // Use provided reference poses
  this.referencePoses = referencePoses
  
  // Adjust for practice mode if needed (segment subset)
  if (config?.segmentStart !== undefined && config?.segmentEnd !== undefined) {
    const startIndex = Math.floor(config.segmentStart * 30) // 30fps
    const endIndex = Math.floor(config.segmentEnd * 30)
    this.referencePoses = referencePoses.slice(startIndex, endIndex)
  }

  console.log(`✅ Real-time feedback ready: ${this.referencePoses.length} reference poses loaded`)
}
```

#### Step 4.2: Native Video Pose Extraction Helper

**Create**: `app/utils/nativeVideoPoseExtraction.ts`

```typescript
import { Video } from 'expo-av'
import { poseDetectionService, PoseLandmarks } from '@/services/poseDetection'
import { Platform } from 'react-native'

/**
 * Extract poses from native video file
 * Uses expo-av for frame extraction
 */
export async function extractPosesFromNativeVideo(
  videoUrl: string,
  options?: {
    segmentStart?: number
    segmentEnd?: number
    frameRate?: number
    onProgress?: (progress: number) => void
  }
): Promise<PoseLandmarks[]> {
  const {
    segmentStart = 0,
    segmentEnd,
    frameRate = 30,
    onProgress,
  } = options || {}

  console.log('📹 Extracting poses from native video...')
  const poses: PoseLandmarks[] = []
  const frameDuration = 1 / frameRate

  // Initialize pose detector
  await poseDetectionService.initialize()

  // Create video instance
  const { Video: AVVideo } = await import('expo-av')
  
  // Get video duration if not provided
  let duration = segmentEnd
  if (!duration) {
    // Use expo-av to get duration
    const videoRef = React.createRef<AVVideo>()
    // ... get duration logic
  }

  const totalFrames = Math.floor((duration - segmentStart) * frameRate)
  let currentFrame = 0

  // Extract poses frame by frame
  for (let time = segmentStart; time < duration; time += frameDuration) {
    // Method 1: Use canvas to capture frame (if available)
    // Method 2: Use expo-av Video.currentTime + canvas
    // Method 3: Use native frame extraction API
    
    // For now, placeholder - need to implement frame extraction
    const pose = await extractPoseFromVideoFrame(videoUrl, time)
    
    if (pose) {
      poses.push(pose)
    }

    currentFrame++
    if (onProgress) {
      onProgress((currentFrame / totalFrames) * 100)
    }
  }

  console.log(`✅ Extracted ${poses.length} poses from video`)
  return poses
}

async function extractPoseFromVideoFrame(
  videoUrl: string,
  timestamp: number
): Promise<PoseLandmarks | null> {
  // Implementation: Use canvas or native frame extraction
  // This is the challenging part - need platform-specific solution
  
  // Option 1: Use react-native-video-frame-processor (if available)
  // Option 2: Use expo-gl + expo-av for frame capture
  // Option 3: Pre-process on backend (recommended for production)
  
  return null // Placeholder
}
```

**Note**: This is the most complex part. Consider pre-processing on backend for production.

### Phase 5: Error Handling & Graceful Degradation

#### Step 5.1: AI Failure Scenarios

**Scenario 1: AI Initialization Fails**
```typescript
if (aiInitializing && aiError) {
  // Show warning but continue
  Alert.alert(
    'AI Feedback Unavailable',
    'Real-time scoring is not available. Recording will continue normally.',
    [{ text: 'OK' }]
  )
  setAiEnabled(false)
  // Continue with regular recording
}
```

**Scenario 2: Pose Detection Fails During Recording**
```typescript
// In frame processor
const pose = detectPoseFromFrame(frame)
if (!pose) {
  // Silently continue - don't show errors during recording
  return
}
```

**Scenario 3: Low Confidence Scores**
```typescript
if (aiFeedback?.confidence < 0.3) {
  // Show subtle warning in score overlay
  // "Low confidence - ensure full body is visible"
}
```

#### Step 5.2: Fallback Strategy

```typescript
// If AI fails, component behaves exactly like RecordingOverlay
const recordingWorksWithoutAI = true

// AI is purely additive - never blocks core functionality
```

### Phase 6: Performance Optimization

#### Step 6.1: Pose Extraction Optimization

**Pre-extraction Strategy**:
- Extract poses once per video
- Cache in AsyncStorage/MMKV with video URL as key
- TTL: 7 days (poses invalidate if video updates)

**Cache Structure**:
```typescript
interface CachedPoses {
  videoUrl: string
  poses: PoseLandmarks[]
  segmentStart?: number
  segmentEnd?: number
  extractedAt: number
  version: string // Pose extraction model version
}

// Cache key: `poses_cache:${hash(videoUrl)}:${segmentStart}:${segmentEnd}`
```

**Cache Logic**:
```typescript
const getCachedPoses = async (videoUrl: string, segmentStart?: number, segmentEnd?: number): Promise<PoseLandmarks[] | null> => {
  const cacheKey = `poses_cache:${hashString(videoUrl)}:${segmentStart}:${segmentEnd}`
  const cached = await AsyncStorage.getItem(cacheKey)
  
  if (cached) {
    const data: CachedPoses = JSON.parse(cached)
    const age = Date.now() - data.extractedAt
    const maxAge = 7 * 24 * 60 * 60 * 1000 // 7 days
    
    if (age < maxAge && data.videoUrl === videoUrl) {
      console.log('✅ Using cached poses')
      return data.poses
    }
  }
  
  return null
}

const cachePoses = async (videoUrl: string, poses: PoseLandmarks[], segmentStart?: number, segmentEnd?: number) => {
  const cacheKey = `poses_cache:${hashString(videoUrl)}:${segmentStart}:${segmentEnd}`
  const data: CachedPoses = {
    videoUrl,
    poses,
    segmentStart,
    segmentEnd,
    extractedAt: Date.now(),
    version: '1.0',
  }
  
  await AsyncStorage.setItem(cacheKey, JSON.stringify(data))
}
```

#### Step 6.2: Frame Processing Optimization

**Throttling**:
- Already handled in `runAtTargetFps(30)` - don't process more than 30fps
- Frame processor runs in worklet (native thread) - fast

**Memory Management**:
```typescript
// Clear pose history when not needed
useEffect(() => {
  if (!isRecordingActive && aiScoreHistory.length > 100) {
    // Keep only last 100 scores
    setAiScoreHistory(prev => prev.slice(-100))
  }
}, [isRecordingActive])
```

### Phase 7: Integration with VideoReelScreen

#### Step 7.1: Add State for AI Overlay

```typescript
// In VideoReelScreen.tsx
const [showAIRecordingOverlay, setShowAIRecordingOverlay] = useState(false)
```

#### Step 7.2: Update Button/Link

**Option A: Two Separate Buttons**
```typescript
{/* Simple Recording */}
<TouchableOpacity onPress={() => setShowRecordingOverlay(true)}>
  <Text>Record</Text>
</TouchableOpacity>

{/* AI Recording */}
<TouchableOpacity onPress={() => setShowAIRecordingOverlay(true)}>
  <MaterialIcons name="auto-awesome" />
  <Text>Record with AI</Text>
</TouchableOpacity>
```

**Option B: Single Button with Toggle (Recommended)**
```typescript
const [preferAIRecording, setPreferAIRecording] = useState(true) // Default AI

<TouchableOpacity
  onPress={() => {
    if (preferAIRecording) {
      setShowAIRecordingOverlay(true)
    } else {
      setShowRecordingOverlay(true)
    }
  }}
>
  {preferAIRecording && <MaterialIcons name="auto-awesome" size={16} />}
  <Text>Dance</Text>
</TouchableOpacity>

{/* Small toggle nearby */}
<Switch 
  value={preferAIRecording} 
  onValueChange={setPreferAIRecording}
  accessibilityLabel="Enable AI feedback"
/>
```

**Option C: Smart Default (Best UX)**
```typescript
// Always use AI by default, but make it transparent
<TouchableOpacity onPress={() => setShowAIRecordingOverlay(true)}>
  <Text>Dance</Text>
</TouchableOpacity>

// Simple recording hidden/advanced option only
```

#### Step 7.3: Add Component

```typescript
import { AIRecordingOverlay } from '@/components/AIRecordingOverlay'

{/* Add alongside existing RecordingOverlay */}
<AIRecordingOverlay
  visible={showAIRecordingOverlay}
  videoUrl={items[currentIndex]?.videoUrl || ''}
  initialTimestamp={currentTime}
  practiceMode={
    practiceOn
      ? {
          isActive: true,
          segmentStart: showTrimMode ? loopStartTime : 0,
          segmentEnd: showTrimMode ? loopEndTime : videoDuration,
          playbackSpeed: playbackSpeed,
          isLooping: isLooping,
        }
      : undefined
  }
  enableAI={true}
  aiConfig={{
    windowSize: 30,
    smoothingFactor: 0.3,
    minConfidence: 0.5,
    targetFPS: 30,
    showScoreOverlay: true,
    showGreatAnimation: true,
  }}
  onClose={() => setShowAIRecordingOverlay(false)}
  onSave={(videoUri, duration, aiScore) => {
    console.log('Recorded video:', videoUri, 'AI Score:', aiScore)
    setShowAIRecordingOverlay(false)
    // Handle save...
  }}
/>
```

---

## 📊 State Machine Diagram

```
┌───────────┐
│  HIDDEN   │ ← Component not visible
└─────┬─────┘
      │ visible=true
      ↓
┌───────────┐
│  LOADING  │ ← Camera + Video + AI initialization
└─────┬─────┘
      │ all ready
      ↓
┌───────────┐
│  PREVIEW  │ ← User can see themselves + reference video
└─────┬─────┘
      │ start button
      ↓
┌───────────┐
│ COUNTDOWN │ ← 5-4-3-2-1-GO!
└─────┬─────┘
      │ GO!
      ↓
┌───────────┐
│ RECORDING │ ← Recording + AI processing (if enabled)
└─────┬─────┘
      │ stop/auto-stop
      ↓
┌───────────┐
│  REVIEW   │ ← Side-by-side comparison + AI summary
└─────┬─────┘
      │ retake/save/close
      ↓
┌───────────┐
│  HIDDEN   │
└───────────┘
```

---

## 🎨 Visual Design Specifications

### Score Overlay Dimensions

```
┌─────────────────┐
│   LIVE SCORE    │ ← 8px font, uppercase
│                 │
│      87%        │ ← 28px font, bold
│                 │
│   156 frames    │ ← 8px font, muted
│   Confidence    │ ← 8px font, muted
│      85%        │
└─────────────────┘
Width: 90-100px
Height: ~80px
Position: bottom-right, 160px from bottom, 20px from right
Border: 2px, colored by score
Background: Score color + 90% opacity (E6)
```

### "Great!" Animation

```
┌─────────────────────┐
│                     │
│      🏆             │ ← 56px icon, gold
│                     │
│      Great!         │ ← 32px font, bold, white
│                     │
│  Keep it up!        │ ← 14px font, muted
│  Score: 87%         │
│                     │
└─────────────────────┘
Position: Center of screen
Animation: Scale 0→1 (spring) → hold 1.5s → fade out
Duration: ~2 seconds total
```

### Color Coding

```typescript
const getScoreColor = (score: number): string => {
  if (score >= 90) return '#00FF00'  // Bright green - Excellent
  if (score >= 80) return '#7FFF00'  // Green-yellow - Great
  if (score >= 70) return '#FFFF00'  // Yellow - Good
  if (score >= 60) return '#FFA500'  // Orange - Fair
  if (score >= 50) return '#FF6B00'  // Dark orange - Needs work
  return '#FF0000'                   // Red - Keep practicing
}
```

---

## 🔧 Technical Challenges & Solutions

### Challenge 1: Native Video Pose Extraction

**Problem**: `realtimeFeedbackService.initialize()` expects `HTMLVideoElement`, but we use `react-native-video`.

**Solutions**:

1. **Backend Pre-processing (Recommended for Production)**
   - Extract poses when video is analyzed/uploaded
   - Store in video metadata/separate endpoint
   - AIRecordingOverlay fetches poses via API
   - **Pros**: Fast, reliable, no device load
   - **Cons**: Requires backend changes

2. **Native Frame Extraction (Recommended for MVP)**
   - Use `expo-av` Video component
   - Extract frames using canvas/ImageData
   - Use `poseDetectionService.detectPose()` on each frame
   - **Pros**: No backend changes, works offline
   - **Cons**: Slow, device-intensive

3. **Hybrid Approach (Best Long-term)**
   - Check backend for cached poses first
   - Fallback to on-device extraction if not available
   - Cache extracted poses locally

**Implementation Priority**: Start with Solution 2 (native extraction), optimize to Solution 3 later.

### Challenge 2: Frame Processing Performance

**Problem**: Processing 30fps + pose detection + scoring might lag on lower-end devices.

**Solutions**:
- Throttling already handled (`runAtTargetFps(30)`)
- Frame processor runs on native thread (fast)
- Scoring is lightweight (Euclidean distance)
- If still slow, reduce `targetFPS` to 15-20fps for lower-end devices

### Challenge 3: Reference Video Segment Handling

**Problem**: Practice mode might use video segment (e.g., 10s-20s), but poses extracted from full video.

**Solution**:
```typescript
// In initializeWithPoses()
if (practiceMode?.isActive) {
  const segmentStart = practiceMode.segmentStart
  const segmentEnd = practiceMode.segmentEnd
  const frameRate = 30
  
  const startFrame = Math.floor(segmentStart * frameRate)
  const endFrame = Math.floor(segmentEnd * frameRate)
  
  this.referencePoses = referencePoses.slice(startFrame, endFrame)
  this.referenceFrameIndex = 0 // Reset for segment
}
```

---

## 📝 Implementation Phases

### Phase 1: Foundation (Week 1)
- ✅ Create `AIRecordingOverlay.tsx` file
- ✅ Copy base structure from `RecordingOverlay.tsx`
- ✅ Add AI state management
- ✅ Set up component props and interface
- ✅ Test basic overlay works (without AI)

**Deliverable**: Working overlay with same UX as RecordingOverlay

### Phase 2: Native Video Pose Extraction (Week 1-2)
- ✅ Create `nativeVideoPoseExtraction.ts` utility
- ✅ Implement frame extraction from `expo-av` Video
- ✅ Integrate with `poseDetectionService`
- ✅ Add progress callback for loading state
- ✅ Test pose extraction on sample videos

**Deliverable**: Can extract poses from native video files

### Phase 3: Service Integration (Week 2)
- ✅ Extend `realtimeFeedbackService.initializeWithPoses()`
- ✅ Add frame processor to VisionCamera
- ✅ Connect pose detection to feedback service
- ✅ Test start/stop lifecycle
- ✅ Handle errors gracefully

**Deliverable**: AI processing works during recording

### Phase 4: UI Components (Week 2-3)
- ✅ Add AI loading indicator
- ✅ Create live score overlay
- ✅ Implement "Great!" animation
- ✅ Add AI toggle (optional)
- ✅ Enhance review drawer with AI summary

**Deliverable**: Complete UI with AI feedback

### Phase 5: Optimization (Week 3)
- ✅ Implement pose caching system
- ✅ Optimize frame processing
- ✅ Add performance monitoring
- ✅ Test on lower-end devices
- ✅ Handle edge cases

**Deliverable**: Optimized, production-ready component

### Phase 6: Integration (Week 3)
- ✅ Integrate with VideoReelScreen
- ✅ Add user-facing controls (button/toggle)
- ✅ Test full user flow
- ✅ Handle all edge cases
- ✅ Documentation

**Deliverable**: Fully integrated feature

### Phase 7: Testing & Refinement (Week 4)
- ✅ Unit tests for AI logic
- ✅ Integration tests for full flow
- ✅ Performance testing
- ✅ User testing
- ✅ Bug fixes and polish

**Deliverable**: Production-ready feature

---

## 🧪 Testing Strategy

### Unit Tests

```typescript
// Test pose extraction
describe('extractPosesFromNativeVideo', () => {
  it('should extract poses from video segment', async () => {
    const poses = await extractPosesFromNativeVideo(videoUrl, {
      segmentStart: 0,
      segmentEnd: 10,
      frameRate: 30,
    })
    expect(poses.length).toBeGreaterThan(0)
  })
})

// Test AI initialization
describe('AI Initialization', () => {
  it('should initialize with cached poses', async () => {
    // Test cache hit
  })
  
  it('should fallback to extraction if cache miss', async () => {
    // Test cache miss
  })
  
  it('should handle initialization failure gracefully', async () => {
    // Test error handling
  })
})
```

### Integration Tests

```typescript
// Test full recording flow with AI
describe('AIRecordingOverlay Integration', () => {
  it('should record with AI feedback', async () => {
    // Mock pose extraction
    // Mock frame processor
    // Test full flow
  })
  
  it('should continue recording if AI fails', async () => {
    // Test graceful degradation
  })
})
```

### Manual Testing Checklist

- [ ] AI initializes correctly with reference video
- [ ] Score overlay appears during recording
- [ ] "Great!" animation triggers at right score
- [ ] Review drawer shows AI summary
- [ ] Recording works without AI (fallback)
- [ ] Performance is acceptable on iPhone X
- [ ] Performance is acceptable on lower-end Android
- [ ] No memory leaks on repeated use
- [ ] Error states handled gracefully

---

## 🚀 Deployment Strategy

### Phase 1: Internal Testing
- Deploy to TestFlight/Internal Testing
- Test with beta users
- Gather feedback on UX and performance

### Phase 2: Gradual Rollout
- Release to 10% of users
- Monitor crash rates and performance
- Collect analytics on AI usage

### Phase 3: Full Rollout
- Release to 100% of users
- Monitor for issues
- Iterate based on feedback

---

## 📈 Success Metrics

### Performance Metrics
- AI initialization time: < 5 seconds
- Frame processing: < 33ms per frame (30fps)
- Memory usage: < 100MB additional
- Battery impact: < 10% additional drain

### User Metrics
- AI feature adoption rate
- Average AI score during sessions
- User retention with AI vs without
- Feature satisfaction score

---

## 🔮 Future Enhancements

### Short-term (v1.1)
- Backend pose pre-extraction
- Pose caching optimization
- More granular score breakdown (rhythm, technique, etc.)

### Medium-term (v1.2)
- AI feedback suggestions ("Move left arm higher")
- Historical score comparison
- Goal setting based on AI scores

### Long-term (v2.0)
- Real-time movement correction hints
- Multi-person pose detection
- Advanced choreography analysis

---

## 📚 Documentation Requirements

### Developer Documentation
- Component API reference
- Service integration guide
- Performance optimization tips
- Troubleshooting guide

### User Documentation
- Feature explanation (optional)
- How to interpret AI scores
- Tips for better AI feedback

---

## ✅ Final Checklist

### Pre-Implementation
- [ ] Review plan with team
- [ ] Confirm service modifications needed
- [ ] Set up testing environment
- [ ] Prepare sample videos for testing

### During Implementation
- [ ] Follow phase-by-phase approach
- [ ] Test each phase before moving on
- [ ] Document decisions and challenges
- [ ] Keep original RecordingOverlay unchanged

### Pre-Launch
- [ ] Complete testing checklist
- [ ] Performance benchmarks met
- [ ] Error handling verified
- [ ] User-facing documentation ready
- [ ] Analytics tracking added

---

## 🎯 Summary

This plan provides a comprehensive roadmap for implementing AI Recording Overlay:

1. **Base Structure**: Copy from RecordingOverlay, maintain UX
2. **AI Integration**: Add pose detection, feedback service, scoring
3. **UI Enhancements**: Score overlay, animations, AI summary
4. **Optimization**: Caching, performance, graceful degradation
5. **Integration**: Seamless addition to VideoReelScreen
6. **Testing**: Thorough testing strategy
7. **Deployment**: Phased rollout approach

**Key Principle**: AI is additive enhancement - never blocks core recording functionality. If AI fails, component works exactly like RecordingOverlay.



