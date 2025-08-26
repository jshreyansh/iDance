# Learning Playground Recording & Comparison Feature PRD

## 📋 **Product Requirements Document**

### **Feature Overview**
Add recording and comparison functionality to the Learning Playground screen, allowing users to practice dance steps by recording themselves and comparing against the reference video. The feature enforces a minimum 5-second recording duration and requires consecutive step selection for optimal learning experience.

---

## 🎯 **Business Objectives**

### **Primary Goals**
1. **Enhanced Learning Experience**: Enable users to practice dance steps with immediate visual feedback
2. **Skill Development**: Provide comparison tools to improve dance technique
3. **User Engagement**: Increase time spent in the Learning Playground
4. **Learning Retention**: Reinforce learning through active practice

### **Success Metrics**
- User engagement time in Learning Playground
- Number of practice sessions completed
- User feedback scores
- Feature adoption rate

---

## 👥 **User Stories**

### **Primary User Story**
As a dance learner, I want to record myself practicing specific dance steps and compare my performance with the reference video so that I can identify areas for improvement and perfect my technique.

### **Supporting User Stories**
1. **Step Selection**: I want to select multiple consecutive steps to practice so that I can work on longer choreography segments
2. **Duration Validation**: I want the system to ensure I select enough steps for meaningful practice (minimum 5 seconds)
3. **Visual Feedback**: I want to see checkmarks on selected steps so I know which steps are included in my practice session
4. **Error Prevention**: I want clear feedback when my step selection doesn't meet requirements
5. **Seamless Recording**: I want to start recording immediately after valid step selection

---

## 🏗️ **Technical Requirements**

### **Platform-Specific Implementation**

#### **Mobile Learning Playground (LearningPlaygroundScreen)**
- **Single-Panel Layout**: Video player with overlay controls
- **Bottom Drawer**: Step details and information
- **Step Navigation Dots**: Visual step indicators at bottom
- **Modal-Based Recording**: Full-screen recording interface

#### **Desktop Learning Playground (DesktopLearningPlaygroundScreen)**
- **Three-Panel Layout**: 
  - Left Panel: Controls and Steps List
  - Center Panel: Video Player
  - Right Panel: Camera Preview
- **Integrated Recording**: Recording controls within existing layout
- **Side-by-Side Comparison**: In-panel comparison without modal

### **Core Functionality**

#### **1. Step Selection System**
- **Mobile**: Checkboxes in step list modal with bottom drawer
- **Desktop**: Checkboxes in left panel steps list
- **Selection State Management**: Track selected steps and their total duration
- **Visual Feedback**: Highlight selected steps with checkmarks and visual indicators
- **Consecutive Validation**: Ensure selected steps are consecutive (no gaps)

#### **2. Duration Validation**
- **Minimum Duration**: 5 seconds total for selected steps
- **Real-time Calculation**: Calculate total duration as user selects/deselects steps
- **Validation Feedback**: Clear messaging when duration requirements aren't met

#### **3. Recording Interface**
- **Mobile**: Full-screen recording modal with camera integration
- **Desktop**: Integrated recording in right panel camera preview
- **Camera Integration**: Reuse existing camera setup from ChallengeRecordingScreen
- **Recording Controls**: Play/pause, stop, and retake functionality
- **Duration Display**: Show recording timer and step progress

#### **4. Comparison Interface**
- **Mobile**: Modal-based side-by-side comparison
- **Desktop**: In-panel side-by-side comparison
- **Synchronized Playback**: Play both videos simultaneously
- **Speed Control**: Adjust playback speed for detailed analysis
- **Loop Functionality**: Repeat comparison for practice

### **Data Models**

#### **Step Selection State**
```typescript
interface StepSelectionState {
  selectedSteps: number[]
  totalDuration: number
  isConsecutive: boolean
  isValidForRecording: boolean
  segmentStartTime: number  // Start time of first selected step
  segmentEndTime: number    // End time of last selected step
  segmentSteps: StepInfo[]  // Array of selected step objects
}
```

#### **Recording Session**
```typescript
interface RecordingSession {
  selectedSteps: number[]
  segmentStartTime: number
  segmentEndTime: number
  totalDuration: number
  originalVideoUrl: string  // Full video URL for segment playback
  userRecordingBlob: Blob | null
  userRecordingUrl: string | null
  recordingState: 'idle' | 'recording' | 'review' | 'comparing'
}
```

#### **Video Segment Configuration**
```typescript
interface VideoSegment {
  startTime: number
  endTime: number
  selectedSteps: number[]
  totalDuration: number
  playbackRate: number
  isLooping: boolean
}
```

### **Client-Side Video Segment Playback**

#### **Segment Definition**
```typescript
interface VideoSegment {
  startTime: number      // Start timestamp of first selected step
  endTime: number        // End timestamp of last selected step
  selectedSteps: number[] // Array of consecutive step indices
  totalDuration: number  // Calculated duration of segment
}
```

#### **Video Playback Strategy**
- **Full Video URL**: Use original breakdown video URL
- **Timestamp-Based Seeking**: Seek to segment start time
- **Duration Monitoring**: Stop playback at segment end time
- **Cross-Platform Compatibility**: Handle web and mobile video APIs

#### **No Backend Processing Required**
- Eliminates video generation API calls
- Reduces server load and processing time
- Immediate segment playback without delays
- Simplified architecture and maintenance

---

## 🎨 **User Interface Design**

### **Step Selection Interface**

#### **Mobile Step Selection**
- **Step List Modal**: Enhanced step list with checkboxes
- **Selection Counter**: Show "X steps selected (Y seconds)" in modal header
- **Visual States**:
  - Unselected: Default appearance
  - Selected: Checkmark + tinted background
  - Invalid: Red border + warning icon
  - Valid: Green border + success icon

#### **Desktop Step Selection**
- **Left Panel Integration**: Checkboxes in existing steps list
- **Selection Status**: Display in left panel header
- **Visual States**: Same as mobile with desktop-specific styling
- **Timeline Integration**: Highlight selected steps in timeline bar

#### **Selection Feedback**
```typescript
// Mobile: Selection status in modal
<View style={styles.selectionStatus}>
  <Text>{selectedSteps.length} steps selected</Text>
  <Text>{totalDuration.toFixed(1)}s total</Text>
  {!isConsecutive && <WarningIcon />}
  {totalDuration < 5 && <DurationWarning />}
</View>

// Desktop: Selection status in left panel
<View style={styles.leftPanelHeader}>
  <Text>Selected: {selectedSteps.length} steps ({totalDuration.toFixed(1)}s)</Text>
  {!isConsecutive && <WarningIcon />}
  {totalDuration < 5 && <DurationWarning />}
</View>
```

### **Recording Interface**

#### **Mobile Recording Interface**
```typescript
// Full-screen recording modal
<Modal visible={showRecordingModal}>
  <View style={styles.recordingContainer}>
    {/* Camera Preview */}
    <View style={styles.cameraPreview}>
      <video ref={cameraRef} autoPlay playsInline muted />
    </View>
    
    {/* Recording Controls */}
    <View style={styles.recordingControls}>
      <TouchableOpacity onPress={startRecording}>
        <MaterialIcons name="fiber-manual-record" size={32} color="red" />
      </TouchableOpacity>
      <TouchableOpacity onPress={stopRecording}>
        <MaterialIcons name="stop" size={32} color="white" />
      </TouchableOpacity>
    </View>
    
    {/* Recording Timer */}
    <Text style={styles.recordingTimer}>{formatTime(recordingTime)}</Text>
  </View>
</Modal>
```

#### **Desktop Recording Interface**
```typescript
// Integrated recording in right panel
<View style={styles.cameraPanel}>
  {/* Enhanced Camera Header */}
  <View style={styles.cameraHeader}>
    <Text>Practice Mirror</Text>
    <Text>Selected: {selectedSteps.length} steps ({totalDuration}s)</Text>
  </View>
  
  {/* Camera Feed with Recording Overlay */}
  <View style={styles.cameraFeed}>
    <video ref={cameraRef} autoPlay playsInline muted />
    
    {/* Recording Status Overlay */}
    {isRecording && (
      <View style={styles.recordingOverlay}>
        <MaterialIcons name="fiber-manual-record" size={24} color="red" />
        <Text>{formatTime(recordingTime)}</Text>
      </View>
    )}
  </View>
  
  {/* Enhanced Camera Controls */}
  <View style={styles.cameraControls}>
    <TouchableOpacity onPress={startRecording}>
      <Text>Start Recording</Text>
    </TouchableOpacity>
    <TouchableOpacity onPress={stopRecording}>
      <Text>Stop Recording</Text>
    </TouchableOpacity>
    <TouchableOpacity onPress={handleRetake}>
      <Text>Retake</Text>
    </TouchableOpacity>
  </View>
</View>
```

#### **Recording Controls**
- **Record Button**: Start recording with countdown
- **Stop Button**: End recording and show comparison
- **Retake Button**: Clear recording and start over
- **Step Progress**: Show current step being practiced

### **Comparison Interface**

#### **Mobile Comparison Modal**
```typescript
// Full-screen comparison modal
<Modal visible={showComparisonModal}>
  <View style={styles.comparisonContainer}>
    {/* Reference Video Panel */}
    <View style={styles.videoPanel}>
      <Text>Reference (Steps {startStep}-{endStep})</Text>
      <Video 
        source={{ uri: originalVideoUrl }}
        onLoad={() => seekToSegmentStart()}
      />
    </View>
    
    {/* User Recording Panel */}
    <View style={styles.videoPanel}>
      <Text>Your Practice</Text>
      <Video source={{ uri: userRecordingUrl }} />
    </View>
    
    {/* Synchronized Controls */}
    <View style={styles.controls}>
      <PlayPauseButton />
      <SpeedSlider />
      <LoopToggle />
      <RetakeButton onPress={handleRetake} />
      <CloseButton onPress={handleClose} />
    </View>
  </View>
</Modal>
```

#### **Desktop Comparison Interface**
```typescript
// In-panel comparison (replaces camera panel)
<View style={styles.comparisonPanel}>
  {/* Split View Layout */}
  <View style={styles.splitContainer}>
    {/* Left: Reference Video */}
    <View style={styles.referencePanel}>
      <Text>Reference (Steps {startStep}-{endStep})</Text>
      <Video 
        source={{ uri: originalVideoUrl }}
        onLoad={() => seekToSegmentStart()}
      />
    </View>
    
    {/* Right: User Recording */}
    <View style={styles.recordingPanel}>
      <Text>Your Practice</Text>
      <Video source={{ uri: userRecordingUrl }} />
    </View>
  </View>
  
  {/* Comparison Controls */}
  <View style={styles.comparisonControls}>
    <PlayPauseButton />
    <SpeedSlider />
    <LoopToggle />
    <RetakeButton onPress={handleRetake} />
    <BackToCameraButton onPress={handleBackToCamera} />
  </View>
</View>
```

---

## 🔄 **User Flow**

### **Complete User Journey**

#### **1. Step Selection Phase**
1. User opens Learning Playground with dance breakdown
2. User clicks "Record & Compare" button
3. System shows step selection interface with checkboxes
4. User selects consecutive steps (minimum 5 seconds total)
5. System validates selection and provides feedback

#### **2. Recording Phase**
1. User confirms step selection
2. System generates reference video from selected steps
3. Camera setup and countdown (5-4-3-2-1)
4. Reference video plays while user records
5. Recording automatically stops when reference video ends

#### **3. Comparison Phase**
1. System shows comparison modal
2. Side-by-side view of reference vs user recording
3. Synchronized playback controls
4. User can loop, adjust speed, retake, or close

### **Error Handling Flows**

#### **Invalid Step Selection**
```typescript
// Duration too short
if (totalDuration < 5) {
  showModal({
    title: "Selection Too Short",
    message: "Please select at least 5 seconds of consecutive steps for practice.",
    actions: ["OK"]
  })
}

// Non-consecutive steps
if (!isConsecutive) {
  showModal({
    title: "Non-Consecutive Steps",
    message: "Please select consecutive steps for practice. Gaps are not allowed.",
    actions: ["OK"]
  })
}
```

#### **Recording Errors**
- Camera permission denied
- Recording failed
- Video processing error
- Network connectivity issues

---

## 🛠️ **Implementation Plan**

### **Phase 1: Step Selection System & UI**
**Duration**: 1-2 weeks
**Deliverable**: Fully functional step selection with validation for both mobile and desktop

#### **Testable Tasks**
1. **Mobile Step Selection**
   - [ ] Add checkboxes to step list modal
   - [ ] Implement checkbox state management
   - [ ] Add visual feedback for selected states
   - [ ] Test: Checkboxes appear and toggle correctly in modal

2. **Desktop Step Selection**
   - [ ] Add checkboxes to left panel steps list
   - [ ] Integrate with existing timeline bar
   - [ ] Add selection status to left panel header
   - [ ] Test: Checkboxes work in desktop layout

3. **Selection State Management**
   - [ ] Track selected steps array (shared logic)
   - [ ] Calculate total duration of selected steps
   - [ ] Validate consecutive step selection
   - [ ] Test: Selection state updates correctly on both platforms

4. **Validation Logic**
   - [ ] Implement minimum 5-second duration check
   - [ ] Implement consecutive step validation
   - [ ] Add error messages for invalid selections
   - [ ] Test: Validation works for all edge cases on both platforms

### **Phase 2: Client-Side Video Segment Playback**
**Duration**: 1-2 weeks
**Deliverable**: Video plays only selected segment with speed control

#### **Testable Tasks**
1. **Segment Playback Logic**
   - [ ] Implement timestamp-based video seeking
   - [ ] Add segment start/end time monitoring
   - [ ] Auto-pause video at segment end
   - [ ] Test: Video plays only selected segment

2. **Cross-Platform Video Handling**
   - [ ] Handle web video API differences
   - [ ] Handle mobile video API differences
   - [ ] Implement platform-specific seeking
   - [ ] Test: Works on web, iOS, and Android

3. **Speed Control for Segments**
   - [ ] Add speed slider for segment playback
   - [ ] Implement speed changes during segment play
   - [ ] Maintain speed across segment boundaries
   - [ ] Test: Speed control works within segments

4. **Segment Loop Functionality**
   - [ ] Add loop toggle for segment playback
   - [ ] Implement automatic segment restart
   - [ ] Handle loop state management
   - [ ] Test: Segment loops correctly

### **Phase 3: Camera Integration & Recording**
**Duration**: 2-3 weeks
**Deliverable**: Camera feed with recording and blob storage for both platforms

#### **Testable Tasks**
1. **Mobile Camera Setup**
   - [ ] Integrate camera permissions for mobile
   - [ ] Set up full-screen camera modal
   - [ ] Handle camera errors and fallbacks
   - [ ] Test: Camera works on mobile platforms

2. **Desktop Camera Setup**
   - [ ] Enhance existing right panel camera
   - [ ] Add recording overlay to camera feed
   - [ ] Integrate with existing camera controls
   - [ ] Test: Camera works in desktop layout

3. **Recording Functionality**
   - [ ] Implement MediaRecorder for web (desktop)
   - [ ] Implement camera recording for mobile
   - [ ] Create blob configuration for storage
   - [ ] Test: Recording creates valid video blob on both platforms

4. **Platform-Specific Recording Controls**
   - [ ] Mobile: Full-screen recording controls
   - [ ] Desktop: Integrated recording controls in right panel
   - [ ] Implement countdown before recording
   - [ ] Add recording timer display
   - [ ] Test: Recording controls work correctly on both platforms

5. **Recording State Management**
   - [ ] Track recording state (idle/recording/stopped)
   - [ ] Handle recording errors
   - [ ] Manage recording cleanup
   - [ ] Test: Recording states transition properly on both platforms

### **Phase 4: Synchronized Comparison Interface**
**Duration**: 2-3 weeks
**Deliverable**: Side-by-side comparison with synchronized playback for both platforms

#### **Testable Tasks**
1. **Mobile Comparison Modal**
   - [ ] Create full-screen comparison modal
   - [ ] Add side-by-side video layout
   - [ ] Add reference video panel (segment)
   - [ ] Add user recording panel
   - [ ] Test: Modal displays both videos correctly

2. **Desktop Comparison Interface**
   - [ ] Create in-panel comparison layout
   - [ ] Replace camera panel with split view
   - [ ] Add reference and recording video panels
   - [ ] Test: Comparison works in desktop layout

3. **Synchronized Playback**
   - [ ] Implement synchronized play/pause
   - [ ] Add synchronized seeking controls
   - [ ] Handle video synchronization errors
   - [ ] Test: Videos play in sync on both platforms

4. **Platform-Specific Comparison Controls**
   - [ ] Mobile: Modal-based controls with close/retake
   - [ ] Desktop: In-panel controls with back-to-camera
   - [ ] Add speed control for both videos
   - [ ] Add loop functionality for comparison
   - [ ] Test: All controls work correctly on both platforms

5. **State Management**
   - [ ] Handle modal state cleanup (mobile)
   - [ ] Handle panel state transitions (desktop)
   - [ ] Implement retake recording flow
   - [ ] Test: State management works properly on both platforms

### **Phase 5: Integration & Polish**
**Duration**: 1-2 weeks
**Deliverable**: Complete integrated feature with polish for both platforms

#### **Testable Tasks**
1. **Cross-Platform Integration**
   - [ ] Connect all phases together for mobile
   - [ ] Connect all phases together for desktop
   - [ ] Test complete user flow on both platforms
   - [ ] Handle edge cases and errors
   - [ ] Test: Complete flow works seamlessly on both platforms

2. **Performance Optimization**
   - [ ] Optimize video loading and seeking
   - [ ] Reduce memory usage
   - [ ] Improve UI responsiveness
   - [ ] Test: Performance meets requirements on both platforms

3. **Error Handling**
   - [ ] Add comprehensive error handling for mobile
   - [ ] Add comprehensive error handling for desktop
   - [ ] Implement user-friendly error messages
   - [ ] Add fallback behaviors
   - [ ] Test: Errors are handled gracefully on both platforms

4. **Platform-Specific UI/UX Polish**
   - [ ] Mobile: Add loading states and animations
   - [ ] Desktop: Enhance existing UI with new features
   - [ ] Improve visual feedback on both platforms
   - [ ] Add accessibility features
   - [ ] Test: UI/UX is polished and intuitive on both platforms

---

## 📊 **Technical Considerations**

### **Performance Requirements**
- **Video Seeking**: Segment seeking < 500ms
- **Recording Quality**: 720p minimum, 30fps
- **Memory Management**: Efficient video handling and cleanup
- **Client-Side Processing**: No backend video processing required

### **Compatibility**
- **Platforms**: iOS, Android, Web
- **Browsers**: Chrome, Safari, Firefox, Edge
- **Devices**: Mobile phones, tablets, desktop computers

### **Security & Privacy**
- **Camera Permissions**: Clear permission requests
- **Data Storage**: Secure video storage and processing
- **User Privacy**: Temporary video storage with automatic cleanup

---

## 🧪 **Testing Strategy**

### **Unit Testing**
- Step selection logic
- Duration calculation
- Validation functions
- Video processing utilities

### **Integration Testing**
- Camera integration
- Video recording flow
- Comparison modal functionality
- API endpoint testing

### **User Acceptance Testing**
- Step selection usability
- Recording experience
- Comparison effectiveness
- Error handling scenarios

### **Performance Testing**
- Video processing speed
- Memory usage optimization
- Network bandwidth usage
- Cross-device compatibility

---

## 📈 **Success Criteria**

### **Functional Requirements**
- ✅ Users can select consecutive steps (minimum 5 seconds)
- ✅ System validates step selection and provides clear feedback
- ✅ Client-side video segment playback works correctly
- ✅ Recording functionality integrates seamlessly
- ✅ Comparison modal provides effective side-by-side analysis
- ✅ All error scenarios are handled gracefully

### **Performance Requirements**
- ✅ Step selection response time < 100ms
- ✅ Video segment seeking < 500ms
- ✅ Recording starts within 2 seconds of confirmation
- ✅ Comparison modal loads within 3 seconds
- ✅ Video playback is smooth (30fps)

### **User Experience Requirements**
- ✅ Intuitive step selection interface
- ✅ Clear visual feedback for all states
- ✅ Smooth recording experience
- ✅ Effective comparison tools
- ✅ Responsive design across all devices

---

## 🔮 **Future Enhancements**

### **Advanced Features**
- **AI Feedback**: Automated technique analysis and suggestions
- **Progress Tracking**: Save practice sessions and track improvement
- **Social Features**: Share practice videos with community
- **Custom Routines**: Create practice sequences from multiple breakdowns
- **Advanced Segment Controls**: Frame-by-frame analysis, slow motion segments
- **Practice Analytics**: Track improvement over time with segment-specific metrics

### **Analytics & Insights**
- **Practice Analytics**: Track practice frequency and duration
- **Improvement Metrics**: Measure skill progression over time
- **Usage Patterns**: Understand how users interact with the feature

---

## 📝 **Documentation Requirements**

### **Technical Documentation**
- API endpoint specifications
- Component architecture
- State management patterns
- Error handling procedures

### **User Documentation**
- Feature walkthrough
- Troubleshooting guide
- Best practices for practice sessions
- FAQ section

---

## 🎯 **Conclusion**

The Learning Playground Recording & Comparison feature will significantly enhance the dance learning experience by providing users with immediate visual feedback and comparison tools. The client-side implementation approach eliminates backend complexity while delivering superior performance and user experience.

### **Key Benefits of Client-Side Approach**
- **Faster Development**: No backend video processing pipeline required
- **Better Performance**: Immediate segment playback without processing delays
- **Reduced Costs**: No server-side video processing resources needed
- **Simplified Maintenance**: Fewer moving parts and potential failure points

### **Phased Implementation Benefits**
- **Testable Deliverables**: Each phase produces working, testable functionality
- **Incremental Value**: Users can benefit from features as they're completed
- **Risk Mitigation**: Issues can be identified and resolved early
- **Flexible Development**: Phases can be adjusted based on feedback and priorities

The feature's success will be measured by increased user engagement, improved learning outcomes, and positive user feedback. The phased implementation approach ensures quality delivery while allowing for iterative improvements based on user testing and feedback.