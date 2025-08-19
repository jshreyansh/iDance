# Recording and Comparison Feature Implementation Plan

## Overview
Add recording and comparison functionality to LearningPlaygroundScreen that allows users to record themselves performing specific dance steps and compare with the demo video side-by-side.

## Key Requirements
1. **Step-specific recording**: Only record and play the selected step duration
2. **Modal-based interface**: Overlay modal without replacing the main screen
3. **Side-by-side comparison**: Demo video and recorded video synchronized playback
4. **No submission flow**: Local recording and comparison only
5. **Camera permission**: Request on modal open
6. **Consecutive step selection**: Optional feature for recording multiple consecutive steps

## Implementation Plan

### Phase 1: Basic UI Components and State Setup

#### Step 1.1: Add Recording State Management
- Add recording-related state variables to both `LearningPlaygroundScreen.tsx` and `DesktopLearningPlaygroundScreen.tsx`:
  ```typescript
  // Recording states
  const [showRecordingModal, setShowRecordingModal] = useState(false)
  const [recordingState, setRecordingState] = useState<'preview' | 'countdown' | 'recording' | 'review'>('preview')
  const [selectedSteps, setSelectedSteps] = useState<number[]>([])
  const [countdownNumber, setCountdownNumber] = useState(5)
  const [recordedVideoUri, setRecordedVideoUri] = useState<string | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const [recordingTimer, setRecordingTimer] = useState<NodeJS.Timeout | null>(null)
  
  // Camera states
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [cameraAllowed, setCameraAllowed] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  
  // Comparison states
  const [isPlayingComparison, setIsPlayingComparison] = useState(false)
  const [comparisonCurrentTime, setComparisonCurrentTime] = useState(0)
  ```

#### Step 1.2: Add Recording Button to Step Cards
- Modify step cards in both screens to include a "Record" button
- Add checkbox functionality for consecutive step selection
- Implement step selection validation (consecutive only)

#### Step 1.3: Create Recording Modal Component
- Create `StepRecordingModal.tsx` component
- Implement modal overlay with proper z-index
- Add basic modal structure with header, content, and actions

### Phase 2: Camera Integration

#### Step 2.1: Camera Setup and Permissions
- Implement camera permission request on modal open
- Add camera stream initialization using `navigator.mediaDevices.getUserMedia()`
- Handle camera permission denial gracefully
- Add camera cleanup on modal close

#### Step 2.2: Camera Preview
- Add camera video element to modal
- Implement camera mirror toggle
- Add camera pause/resume functionality
- Handle camera stream updates

### Phase 3: Recording Functionality

#### Step 3.1: Recording Logic
- Implement MediaRecorder setup for web
- Add recording start/stop logic
- Implement step-specific recording duration calculation
- Add recording timer and progress tracking

#### Step 3.2: Countdown and Recording Flow
- Implement 5-second countdown before recording
- Synchronize demo video playback with recording start
- Auto-stop recording when step duration ends
- Handle recording completion and blob creation

### Phase 4: Video Comparison Interface

#### Step 4.1: Comparison Modal Layout
- Create side-by-side video layout
- Add demo video player (step-specific duration)
- Add recorded video player
- Implement responsive design for different screen sizes

#### Step 4.2: Synchronized Playback Controls
- Implement synchronized play/pause functionality
- Add synchronized seek functionality
- Add time display and progress tracking
- Implement playback rate controls

#### Step 4.3: Comparison Controls
- Add play/pause toggle button
- Add time display showing current position
- Add "Synchronized Playback" label
- Implement proper video synchronization

### Phase 5: User Actions and Workflow

#### Step 5.1: Recording Actions
- Implement "Start Recording" button
- Add "Cancel" button to close modal
- Handle recording state transitions

#### Step 5.2: Comparison Actions
- Implement "Retake" button (resets to recording state)
- Add "Close" button to exit modal
- Handle video cleanup on modal close

#### Step 5.3: Error Handling
- Add error states for camera issues
- Handle recording failures
- Implement graceful fallbacks

### Phase 6: Integration and Polish

#### Step 6.1: Desktop vs Mobile Integration
- Ensure functionality works in both `LearningPlaygroundScreen.tsx` and `DesktopLearningPlaygroundScreen.tsx`
- Test responsive design and layout
- Verify camera functionality across platforms

#### Step 6.2: State Management
- Implement proper cleanup on component unmount
- Handle navigation events and modal state
- Ensure no memory leaks from camera streams

#### Step 6.3: UI/UX Polish
- Add loading states and transitions
- Implement proper error messages
- Add visual feedback for recording states
- Ensure consistent theming

## Technical Implementation Details

### Recording Modal Component Structure
```typescript
interface StepRecordingModalProps {
  visible: boolean
  selectedSteps: number[]
  stepInfo: StepInfo[]
  breakdownData: DanceBreakdownResponse
  onClose: () => void
  onRetake: () => void
}
```

### Recording States
1. **preview**: Camera preview, ready to record
2. **countdown**: 5-second countdown before recording
3. **recording**: Active recording with synchronized demo playback
4. **review**: Side-by-side comparison view

### Video Synchronization
- Use refs to maintain video player references
- Implement synchronized time tracking
- Handle video loading and error states
- Ensure proper cleanup of video resources

### Camera Management
- Request camera permissions on modal open
- Initialize camera stream with proper constraints
- Handle camera stream cleanup on modal close
- Implement camera mirror and pause functionality

### Recording Workflow
1. User selects step(s) and clicks "Record"
2. Modal opens with camera preview
3. User clicks "Start Recording"
4. 5-second countdown begins
5. Recording starts with synchronized demo video
6. Recording stops when step duration ends
7. Comparison view shows side-by-side videos
8. User can retake or close modal

## File Structure Changes

### New Files
- `app/components/StepRecordingModal.tsx` - Main recording modal component

### Modified Files
- `app/screens/LearningPlaygroundScreen.tsx` - Add recording functionality
- `app/screens/DesktopLearningPlaygroundScreen.tsx` - Add recording functionality

## Testing Checklist

### Phase 1 Testing
- [ ] Recording button appears on step cards
- [ ] Modal opens when recording button is clicked
- [ ] Step selection works correctly
- [ ] Consecutive step validation works

### Phase 2 Testing
- [ ] Camera permission request works
- [ ] Camera preview displays correctly
- [ ] Camera mirror toggle works
- [ ] Camera cleanup works on modal close

### Phase 3 Testing
- [ ] Recording starts after countdown
- [ ] Recording stops at correct step duration
- [ ] Demo video plays synchronized with recording
- [ ] Recording blob is created successfully

### Phase 4 Testing
- [ ] Side-by-side comparison displays correctly
- [ ] Synchronized playback controls work
- [ ] Video seeking works for both videos
- [ ] Time display shows correct values

### Phase 5 Testing
- [ ] Retake functionality works
- [ ] Close modal works
- [ ] Error handling works for various scenarios
- [ ] State cleanup works properly

### Phase 6 Testing
- [ ] Works on both desktop and mobile layouts
- [ ] Responsive design works correctly
- [ ] No memory leaks detected
- [ ] Performance is acceptable

## Success Criteria

1. **Functional Requirements**
   - Users can record specific dance steps
   - Recording duration matches step duration exactly
   - Side-by-side comparison works with synchronized playback
   - Retake functionality works correctly
   - Modal can be closed and reopened

2. **Technical Requirements**
   - No memory leaks from camera or video resources
   - Proper error handling for all failure scenarios
   - Responsive design works on all screen sizes
   - Performance is smooth and responsive

3. **User Experience Requirements**
   - Intuitive workflow from step selection to comparison
   - Clear visual feedback for all recording states
   - Smooth transitions between modal states
   - Consistent theming with existing app design

## Future Enhancements

1. **Multi-step Recording**: Allow recording of consecutive steps
2. **Analysis Integration**: Add AI analysis similar to challenge recording
3. **Recording History**: Save recordings locally for later review
4. **Advanced Controls**: Add playback speed controls for comparison
5. **Export Functionality**: Allow users to save their recordings 