# 🎬 Advanced Video Player Implementation Plan
## AppLearningPlaygroundScreen with react-native-video

### 📋 **Project Overview**
This document outlines the comprehensive implementation plan for building an advanced video player in the `AppLearningPlaygroundScreen` using `react-native-video` v6.16.1. The goal is to create a sophisticated video editing interface with microsecond-level precision for dance step learning and practice.

---

## 🎯 **Core Features & Requirements**

### **Primary Features:**
1. **Precise Segment Looping** - Microsecond-level timestamp accuracy
2. **Step Navigation** - Horizontal scrollable step timeline
3. **Advanced Playback Controls** - Speed (0.3x-2x), Mirroring, Volume
4. **Real-time Feedback** - Practice recording with overlay
5. **Interactive Timeline** - Drag-to-seek, step markers
6. **Multi-step Playback** - Consecutive step sequences
7. **State Persistence** - User preferences and settings

### **Technical Requirements:**
- **Precision**: Microsecond-level timestamp handling
- **Performance**: Smooth 60fps playback and seeking
- **Compatibility**: iOS/Android with Expo managed workflow
- **Theme Integration**: Full light/dark mode support
- **Memory Management**: Efficient resource handling

---

## 🏗️ **Architecture & Component Structure**

### **Main Components:**
```
AppLearningPlaygroundScreen/
├── VideoPlayer (react-native-video)
├── VideoControls
│   ├── PlayPauseButton
│   ├── VolumeControl
│   ├── ProgressBar
│   └── SettingsButton
├── StepNavigation
│   ├── StepTimeline
│   ├── StepMarkers
│   └── StepInfo
├── ControlsModal
│   ├── SpeedControl
│   ├── MirrorToggle
│   └── SettingsDisplay
├── StepsModal
│   ├── StepList
│   ├── StepDetails
│   └── DraggableHandle
└── RecordingOverlay (Future)
    ├── CameraPreview
    ├── VideoOverlay
    └── FeedbackSystem
```

---

## 📚 **Phase 1: Foundation Setup**

### **1.1 Dependencies & Configuration**
```bash
# Already installed: react-native-video@6.16.1
# Required additional packages:
npm install @react-native-community/slider
npm install react-native-gesture-handler
npm install @react-native-async-storage/async-storage
```

### **1.2 App Configuration (app.json)**
```json
{
  "expo": {
    "plugins": [
      [
        "react-native-video",
        {
          "enableNotificationControls": true,
          "enableBackgroundAudio": false,
          "androidExtensions": {
            "useExoplayerRtsp": false,
            "useExoplayerSmoothStreaming": false,
            "useExoplayerHls": true,
            "useExoplayerDash": false
          }
        }
      ]
    ]
  }
}
```

### **1.3 Type Definitions**
```typescript
interface VideoPlayerState {
  // Playback State
  paused: boolean;
  currentTime: number;
  duration: number;
  loading: boolean;
  error: string | null;
  
  // Advanced Controls
  playbackRate: number;
  isMirrored: boolean;
  volume: number;
  muted: boolean;
  
  // Segment Looping
  isLooping: boolean;
  loopStart: number;
  loopEnd: number;
  currentSegment: DanceStep | null;
  
  // UI State
  showControlsModal: boolean;
  showStepsModal: boolean;
  modalHeight: number;
}

interface SegmentLoopConfig {
  startTime: number;
  endTime: number;
  isActive: boolean;
  stepId?: string;
}
```

---

## 🎮 **Phase 2: Core Video Player Implementation**

### **2.1 Video Component Setup**
```typescript
// Core Video Component with react-native-video
<Video
  ref={videoRef}
  source={{ uri: breakdownData.playable_video_url }}
  style={[
    $videoPlayer,
    isMirrored && { transform: [{ scaleX: -1 }] }
  ]}
  
  // Playback Control
  paused={paused}
  rate={playbackRate}
  volume={volume}
  muted={muted}
  resizeMode="contain"
  
  // Event Handlers
  onLoad={handleVideoLoad}
  onProgress={handleVideoProgress}
  onEnd={handleVideoEnd}
  onError={handleVideoError}
  onLoadStart={handleLoadStart}
  onBuffer={handleBuffer}
  
  // Performance Optimization
  progressUpdateInterval={50} // 50ms for precision
  bufferConfig={{
    minBufferMs: 1000,
    maxBufferMs: 5000,
    bufferForPlaybackMs: 1000,
    bufferForPlaybackAfterRebufferMs: 2000
  }}
/>
```

### **2.2 Precise Seeking Implementation**
```typescript
// High-precision seeking with tolerance
const seekToTimestamp = (timestamp: number, tolerance: number = 0) => {
  if (videoRef.current) {
    // iOS: Use tolerance for precise seeking
    if (Platform.OS === 'ios') {
      videoRef.current.seek(timestamp, tolerance);
    } else {
      videoRef.current.seek(timestamp);
    }
    setCurrentTime(timestamp);
  }
};

// Handle initial timestamp after video loads
const handleVideoLoad = (data: any) => {
  setDuration(data.duration);
  setLoading(false);
  
  // Seek to initial timestamp if provided
  if (initialTimestamp && videoRef.current) {
    seekToTimestamp(initialTimestamp, 0); // Exact seeking
  }
};
```

---

## 🔄 **Phase 3: Segment Looping System**

### **3.1 Loop State Management**
```typescript
const [loopConfig, setLoopConfig] = useState<SegmentLoopConfig>({
  startTime: 0,
  endTime: 0,
  isActive: false,
  stepId: null
});

const [loopHistory, setLoopHistory] = useState<SegmentLoopConfig[]>([]);
```

### **3.2 Precise Loop Implementation**
```typescript
// Microsecond-precision looping
const handleVideoProgress = (data: any) => {
  const { currentTime } = data;
  setCurrentTime(currentTime);
  
  // Check if we need to loop
  if (loopConfig.isActive && currentTime >= loopConfig.endTime) {
    // Debounced seek to prevent rapid calls
    debouncedSeek(loopConfig.startTime);
  }
};

// Debounced seeking for performance
const debouncedSeek = useMemo(
  () => debounce((timestamp: number) => {
    seekToTimestamp(timestamp, 0);
  }, 10), // 10ms debounce
  []
);

// Start loop for specific step
const startStepLoop = (step: DanceStep) => {
  const config: SegmentLoopConfig = {
    startTime: step.start_timestamp,
    endTime: step.end_timestamp,
    isActive: true,
    stepId: step.step_number.toString()
  };
  
  setLoopConfig(config);
  seekToTimestamp(step.start_timestamp, 0);
  setPaused(false);
};

// Start multi-step sequence
const startMultiStepLoop = (steps: DanceStep[]) => {
  let currentStepIndex = 0;
  
  const playNextStep = () => {
    if (currentStepIndex < steps.length) {
      const step = steps[currentStepIndex];
      startStepLoop(step);
      
      // Calculate duration and schedule next step
      const stepDuration = step.end_timestamp - step.start_timestamp;
      setTimeout(() => {
        currentStepIndex++;
        playNextStep();
      }, stepDuration * 1000);
    }
  };
  
  playNextStep();
};
```

### **3.3 Loop Controls UI**
```typescript
// Loop control buttons
const LoopControls = () => (
  <View style={$loopControls}>
    <TouchableOpacity
      style={[$loopButton, loopConfig.isActive && $loopButtonActive]}
      onPress={toggleLoop}
    >
      <MaterialIcons 
        name="repeat" 
        size={24} 
        color={loopConfig.isActive ? theme.colors.palette.primary500 : theme.colors.textDim} 
      />
    </TouchableOpacity>
    
    <TouchableOpacity
      style={$loopButton}
      onPress={clearLoop}
    >
      <MaterialIcons name="stop" size={24} color={theme.colors.textDim} />
    </TouchableOpacity>
  </View>
);
```

---

## 🎛️ **Phase 4: Advanced Controls Implementation**

### **4.1 Speed Control Enhancement**
```typescript
// Enhanced speed control with persistence
const speedOptions = [0.3, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

const changePlaybackRate = async (rate: number) => {
  setPlaybackRate(rate);
  
  // Persist setting
  try {
    await AsyncStorage.setItem('playbackRate', rate.toString());
  } catch (error) {
    console.error('Failed to save playback rate:', error);
  }
};

// Load persisted settings
const loadPersistedSettings = async () => {
  try {
    const savedRate = await AsyncStorage.getItem('playbackRate');
    const savedMirror = await AsyncStorage.getItem('isMirrored');
    
    if (savedRate) setPlaybackRate(parseFloat(savedRate));
    if (savedMirror) setIsMirrored(savedMirror === 'true');
  } catch (error) {
    console.error('Failed to load settings:', error);
  }
};
```

### **4.2 Mirroring Implementation**
```typescript
// Video mirroring with transform
const toggleMirror = async () => {
  const newMirrorState = !isMirrored;
  setIsMirrored(newMirrorState);
  
  // Persist setting
  try {
    await AsyncStorage.setItem('isMirrored', newMirrorState.toString());
  } catch (error) {
    console.error('Failed to save mirror setting:', error);
  }
};

// Apply mirroring to video style
const videoStyle = [
  $videoPlayer,
  isMirrored && { transform: [{ scaleX: -1 }] }
];
```

---

## 📊 **Phase 5: Step Navigation System**

### **5.1 Step Timeline Component**
```typescript
interface StepTimelineProps {
  steps: DanceStep[];
  currentTime: number;
  duration: number;
  onStepSelect: (step: DanceStep) => void;
  onTimeSeek: (timestamp: number) => void;
}

const StepTimeline: React.FC<StepTimelineProps> = ({
  steps,
  currentTime,
  duration,
  onStepSelect,
  onTimeSeek
}) => {
  const [selectedStep, setSelectedStep] = useState<string | null>(null);
  
  return (
    <View style={$timelineContainer}>
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        style={$timelineScroll}
      >
        {steps.map((step, index) => (
          <TouchableOpacity
            key={step.step_number}
            style={[
              $stepMarker,
              currentTime >= step.start_timestamp && currentTime <= step.end_timestamp && $stepMarkerActive,
              selectedStep === step.step_number.toString() && $stepMarkerSelected
            ]}
            onPress={() => {
              setSelectedStep(step.step_number.toString());
              onStepSelect(step);
            }}
          >
            <View style={$stepDot} />
            <Text style={$stepNumber}>{step.step_number}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      
      {/* Progress indicator */}
      <View style={$timelineProgress}>
        <View 
          style={[
            $timelineProgressBar,
            { width: `${(currentTime / duration) * 100}%` }
          ]} 
        />
      </View>
    </View>
  );
};
```

### **5.2 Step Information Display**
```typescript
const StepInfo: React.FC<{ step: DanceStep | null }> = ({ step }) => {
  if (!step) return null;
  
  return (
    <View style={$stepInfoContainer}>
      <Text style={$stepInfoTitle}>Step {step.step_number}</Text>
      <Text style={$stepInfoName}>{step.step_name}</Text>
      <Text style={$stepInfoTime}>
        {formatTime(step.start_timestamp)} - {formatTime(step.end_timestamp)}
      </Text>
      <Text style={$stepInfoDescription}>{step.global_description}</Text>
    </View>
  );
};
```

---

## 🎨 **Phase 6: UI/UX Enhancements**

### **6.1 Draggable Modals**
```typescript
// Enhanced draggable modal with height control
const DraggableModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title: string;
}> = ({ visible, onClose, children, title }) => {
  const [modalHeight, setModalHeight] = useState(0.5);
  const translateY = useRef(new Animated.Value(screenHeight)).current;
  
  const onPanGestureEvent = Animated.event(
    [{ nativeEvent: { translationY: translateY } }],
    { useNativeDriver: true }
  );
  
  const onPanHandlerStateChange = (event: any) => {
    if (event.nativeEvent.state === State.END) {
      const { translationY, velocityY } = event.nativeEvent;
      const currentHeight = modalHeight * screenHeight;
      const newHeight = currentHeight - translationY;
      
      // Calculate new height percentage
      let newHeightPercent = newHeight / screenHeight;
      newHeightPercent = Math.max(0.3, Math.min(0.9, newHeightPercent));
      
      setModalHeight(newHeightPercent);
      
      // Animate to new position
      Animated.spring(translateY, {
        toValue: screenHeight * (1 - newHeightPercent),
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }).start();
    }
  };
  
  return (
    <Modal visible={visible} transparent animationType="none">
      <GestureHandlerRootView style={$modalOverlay}>
        <Animated.View 
          style={[
            $modalContainer(theme),
            { 
              height: screenHeight * modalHeight,
              transform: [{ translateY }]
            }
          ]}
        >
          <PanGestureHandler
            onGestureEvent={onPanGestureEvent}
            onHandlerStateChange={onPanHandlerStateChange}
          >
            <View style={$modalHeader(theme)}>
              <View style={$modalHandle(theme)} />
              <Text style={$modalTitle(theme)}>{title}</Text>
              <TouchableOpacity onPress={onClose} style={$closeButton}>
                <MaterialIcons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>
          </PanGestureHandler>
          
          <ScrollView style={$modalContent}>
            {children}
          </ScrollView>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
};
```

### **6.2 Theme-Compatible Styling**
```typescript
// All styles as theme functions
const $videoPlayer = (theme: AppTheme) => ({
  width: '100%',
  height: 250,
  backgroundColor: theme.colors.background,
});

const $controlsContainer = (theme: AppTheme) => ({
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  justifyContent: 'space-between' as const,
  paddingHorizontal: theme.spacing.md,
  paddingVertical: theme.spacing.sm,
  backgroundColor: theme.colors.background,
  borderTopWidth: 1,
  borderTopColor: theme.colors.border,
});

const $stepMarker = (theme: AppTheme) => ({
  alignItems: 'center' as const,
  marginHorizontal: theme.spacing.xs,
  paddingVertical: theme.spacing.sm,
});

const $stepMarkerActive = (theme: AppTheme) => ({
  backgroundColor: theme.colors.palette.primary100,
  borderRadius: theme.borderRadius.md,
  paddingHorizontal: theme.spacing.sm,
});
```

---

## ⚡ **Phase 7: Performance Optimization**

### **7.1 Memory Management**
```typescript
// Cleanup on unmount
useEffect(() => {
  return () => {
    // Clear any pending seeks
    if (seekTimeout) clearTimeout(seekTimeout);
    
    // Clear intervals
    if (loopInterval) clearInterval(loopInterval);
    
    // Pause video
    if (videoRef.current) {
      videoRef.current.pause();
    }
  };
}, []);

// Debounced operations
const debouncedSeek = useMemo(
  () => debounce((timestamp: number) => {
    seekToTimestamp(timestamp, 0);
  }, 10),
  []
);

const debouncedProgressUpdate = useMemo(
  () => debounce((currentTime: number) => {
    setCurrentTime(currentTime);
  }, 50),
  []
);
```

### **7.2 Component Optimization**
```typescript
// Memoized components
const VideoControls = React.memo(() => {
  // Component implementation
});

const StepTimeline = React.memo(({ steps, currentTime, onStepSelect }) => {
  // Component implementation
});

// Optimized progress handling
const handleVideoProgress = useCallback((data: any) => {
  const { currentTime } = data;
  
  // Only update if significant change
  if (Math.abs(currentTime - currentTime) > 0.1) {
    debouncedProgressUpdate(currentTime);
  }
  
  // Handle looping
  if (loopConfig.isActive && currentTime >= loopConfig.endTime) {
    debouncedSeek(loopConfig.startTime);
  }
}, [loopConfig, debouncedSeek, debouncedProgressUpdate]);
```

---

## 🧪 **Phase 8: Testing & Validation**

### **8.1 Unit Tests**
```typescript
// Test segment looping precision
describe('Segment Looping', () => {
  it('should loop with microsecond precision', () => {
    const startTime = 10.123456;
    const endTime = 15.789012;
    
    // Test implementation
  });
  
  it('should handle rapid seek operations', () => {
    // Test debounced seeking
  });
  
  it('should persist user settings', () => {
    // Test AsyncStorage integration
  });
});
```

### **8.2 Performance Tests**
```typescript
// Performance monitoring
const performanceMonitor = {
  startTime: 0,
  endTime: 0,
  
  start: () => {
    performanceMonitor.startTime = performance.now();
  },
  
  end: () => {
    performanceMonitor.endTime = performance.now();
    const duration = performanceMonitor.endTime - performanceMonitor.startTime;
    console.log(`Operation took ${duration}ms`);
  }
};
```

---

## 🚀 **Phase 9: Future Enhancements**

### **9.1 Recording Overlay System**
```typescript
// Future: Recording with video overlay
interface RecordingOverlayProps {
  isRecording: boolean;
  videoOpacity: number;
  onRecordStart: () => void;
  onRecordStop: () => void;
}

const RecordingOverlay: React.FC<RecordingOverlayProps> = ({
  isRecording,
  videoOpacity,
  onRecordStart,
  onRecordStop
}) => {
  // Implementation for camera recording with video overlay
};
```

### **9.2 Real-time Feedback System**
```typescript
// Future: AI-powered feedback
interface FeedbackSystemProps {
  currentStep: DanceStep;
  userPerformance: any;
  onFeedbackUpdate: (feedback: string) => void;
}

const FeedbackSystem: React.FC<FeedbackSystemProps> = ({
  currentStep,
  userPerformance,
  onFeedbackUpdate
}) => {
  // Implementation for real-time dance feedback
};
```

---

## 📋 **Implementation Checklist**

### **Phase 1: Foundation** ✅
- [x] Dependencies installed
- [x] App configuration updated
- [x] Basic video player implemented
- [x] Theme integration completed

### **Phase 2: Core Player** 🔄
- [ ] Precise seeking implementation
- [ ] Performance optimization
- [ ] Error handling
- [ ] Loading states

### **Phase 3: Segment Looping** 📋
- [ ] Loop state management
- [ ] Microsecond precision implementation
- [ ] Multi-step sequence support
- [ ] Loop controls UI

### **Phase 4: Advanced Controls** 📋
- [ ] Enhanced speed control
- [ ] Mirroring implementation
- [ ] Settings persistence
- [ ] Controls modal

### **Phase 5: Step Navigation** 📋
- [ ] Step timeline component
- [ ] Step markers
- [ ] Step information display
- [ ] Timeline scrubbing

### **Phase 6: UI/UX** 📋
- [ ] Draggable modals
- [ ] Theme-compatible styling
- [ ] Responsive design
- [ ] Accessibility

### **Phase 7: Performance** 📋
- [ ] Memory management
- [ ] Component optimization
- [ ] Debounced operations
- [ ] Performance monitoring

### **Phase 8: Testing** 📋
- [ ] Unit tests
- [ ] Performance tests
- [ ] Cross-device testing
- [ ] User acceptance testing

### **Phase 9: Future** 📋
- [ ] Recording overlay
- [ ] Real-time feedback
- [ ] Advanced analytics
- [ ] Social features

---

## 🎯 **Success Metrics**

### **Performance Targets:**
- **Seek Precision**: < 10ms accuracy
- **Loop Precision**: < 50ms deviation
- **Frame Rate**: 60fps during playback
- **Memory Usage**: < 100MB peak
- **Load Time**: < 2 seconds

### **User Experience:**
- **Intuitive Controls**: Easy to use interface
- **Responsive UI**: < 100ms response time
- **Smooth Animations**: 60fps transitions
- **Accessibility**: Full screen reader support

---

## 📚 **Resources & References**

### **Documentation:**
- [react-native-video v6.16.1 Docs](https://github.com/TheWidlarzGroup/react-native-video)
- [Expo Video Plugin](https://docs.expo.dev/versions/latest/sdk/video/)
- [React Native Gesture Handler](https://docs.swmansion.com/react-native-gesture-handler/)

### **Best Practices:**
- [Video Performance Optimization](https://docs.expo.dev/versions/latest/sdk/video/#performance)
- [Memory Management](https://reactnative.dev/docs/performance)
- [Accessibility Guidelines](https://reactnative.dev/docs/accessibility)

---

## 🎬 **Conclusion**

This implementation plan provides a comprehensive roadmap for building an advanced video player with microsecond-level precision using react-native-video. The phased approach ensures systematic development while maintaining code quality and performance.

**Key Success Factors:**
1. **Precision**: Microsecond-level timestamp handling
2. **Performance**: Optimized for smooth 60fps playback
3. **User Experience**: Intuitive and responsive interface
4. **Maintainability**: Clean, well-documented code
5. **Scalability**: Architecture ready for future enhancements

**Next Steps:**
1. Begin Phase 2 implementation
2. Set up performance monitoring
3. Create comprehensive test suite
4. Plan user testing sessions

---

*This document will be updated as implementation progresses and new requirements emerge.*
