# Compare and Record Feature - Product Requirements Document

## 📋 Overview

The Compare and Record feature is an advanced learning tool that allows users to practice dance steps with real-time ghost overlay feedback. When a user adds a video to the Learning Playground, they can access a "Record and Compare" button that transforms the entire player into a camera feed with ghost overlay functionality.

## 🎯 Core User Journey

### 1. **Entry Point**
- User uploads a dance video to the Learning Playground
- A prominent "Record and Compare" button appears in the video controls
- Button is positioned prominently in the Learning Playground interface

### 2. **Camera Activation**
- Upon clicking "Record and Compare", the entire video player background becomes the front camera feed
- The original dance video becomes a semi-transparent ghost overlay
- User can see themselves in real-time with the reference video overlaid

### 3. **Practice Mode**
- Ghost overlay plays the selected step on loop
- User can practice the movement while seeing the reference
- Opacity control allows users to adjust ghost visibility (30-80%)
- Step-specific looping ensures focused practice

### 4. **Recording Process**
- Record button initiates a 3-second countdown (3, 2, 1)
- Countdown is displayed prominently in the center of the screen
- After countdown, the step loop plays while recording starts
- Recording automatically stops when the step segment ends
- User's performance is captured during the exact step duration

### 5. **Comparison View**
- Side-by-side comparison of user's recording vs. reference video
- Top half: User's recorded performance
- Bottom half: Original reference video
- Synchronized playback for easy comparison
- Option to save or retry the recording

## 🔧 Technical Requirements

### Frontend Components

#### 1. **Learning Playground Integration**
```typescript
// Enhanced LearningPlaygroundScreen.tsx
interface CompareRecordState {
  isCompareMode: boolean
  isRecording: boolean
  isCountingDown: boolean
  countdownValue: number
  ghostOpacity: number
  currentStepDuration: number
  recordedVideoUri: string | null
  showComparison: boolean
}
```

#### 2. **Camera Integration**
- Use existing `expo-camera` setup from `ChallengeRecordingScreen.tsx`
- Front camera activation with proper permissions
- Real-time camera feed as background
- Camera quality optimization for mobile devices

#### 3. **Ghost Overlay System**
```typescript
// Ghost overlay component
interface GhostOverlayProps {
  videoUrl: string
  opacity: number
  isPlaying: boolean
  startTime: number
  endTime: number
  isLooping: boolean
}
```

#### 4. **Recording Controls**
- Record button with visual feedback
- Countdown timer with large, centered display
- Recording indicator (red dot + "Recording" text)
- Automatic stop based on step duration

### Backend Requirements

#### 1. **Video Processing**
- Real-time video synchronization
- Ghost overlay rendering with opacity control
- Step-specific video segment extraction
- Recording compression and optimization

#### 2. **Storage Management**
- Temporary recording storage during practice
- Comparison video generation
- User performance history tracking
- Cloud storage integration for saved recordings

#### 3. **API Endpoints**
```typescript
// New API endpoints needed
POST /api/compare-record/start-session
POST /api/compare-record/upload-recording
GET /api/compare-record/comparison-video/:sessionId
DELETE /api/compare-record/session/:sessionId
```

## 🎨 UI/UX Design Requirements

### 1. **Learning Playground Enhancement**
- Add "Record and Compare" button to existing video controls
- Button should be prominent and easily accessible
- Maintain existing theme colors and styling
- Smooth transition animation when entering compare mode

### 2. **Camera Interface**
- Full-screen camera feed as background
- Ghost overlay positioned centrally with opacity control
- Recording controls overlay at bottom
- Countdown display in center with large, bold numbers
- Recording indicator in top-right corner

### 3. **Controls Layout**
```
┌─────────────────────────────────┐
│ [Recording Indicator]           │
│                                 │
│        [Countdown]              │
│                                 │
│    [Ghost Overlay Video]        │
│                                 │
│ ┌─────────────────────────────┐ │
│ │ [Opacity Slider]            │ │
│ │ [Record Button]             │ │
│ │ [Back to Learning]          │ │
│ └─────────────────────────────┘ │
└─────────────────────────────────┘
```

### 4. **Comparison View**
- Split-screen layout (top: user, bottom: reference)
- Synchronized playback controls
- Save/Retry buttons
- Performance metrics display

## 🔄 User Flow States

### State 1: Learning Playground
- User is watching the breakdown video
- "Record and Compare" button is visible
- Normal video controls are available

### State 2: Camera Setup
- Camera permissions are requested
- Camera feed initializes
- Ghost overlay loads with current step

### State 3: Practice Mode
- User can see themselves with ghost overlay
- Opacity can be adjusted
- Step loops continuously
- Record button is available

### State 4: Countdown
- 3-second countdown displayed
- Camera feed remains active
- Ghost overlay continues playing

### State 5: Recording
- Recording indicator shows
- Step plays once while recording
- Automatic stop when step ends

### State 6: Comparison
- Side-by-side view of recordings
- Synchronized playback
- Save/Retry options

## 📱 Mobile Considerations

### 1. **Performance Optimization**
- Camera feed should be optimized for mobile devices
- Ghost overlay rendering should not impact performance
- Recording should use efficient compression
- Memory management for video processing

### 2. **Battery Management**
- Camera usage should be optimized for battery life
- Recording sessions should have time limits
- Background processing should be minimized

### 3. **Storage Management**
- Temporary files should be cleaned up
- Recording quality should be appropriate for mobile
- Cloud sync for saved recordings

## 🔒 Privacy & Permissions

### 1. **Camera Permissions**
- Clear permission request messaging
- Graceful handling of denied permissions
- Option to retry permission requests

### 2. **Data Privacy**
- Recordings are stored locally by default
- User consent for cloud storage
- Clear data retention policies
- Option to delete recordings

## 🧪 Testing Requirements

### 1. **Functional Testing**
- Camera permission flow
- Recording start/stop functionality
- Ghost overlay synchronization
- Step-specific looping
- Comparison video generation

### 2. **Performance Testing**
- Camera feed performance on various devices
- Recording quality and file size
- Memory usage during recording
- Battery consumption

### 3. **User Experience Testing**
- Intuitive button placement
- Clear visual feedback
- Smooth transitions
- Error handling

## 📊 Success Metrics

### 1. **Engagement Metrics**
- Percentage of users who try Record and Compare
- Average session duration in compare mode
- Number of recordings per user
- Retention rate for users who use the feature

### 2. **Technical Metrics**
- Recording success rate
- Camera permission grant rate
- Video processing time
- App performance impact

### 3. **Learning Outcomes**
- User improvement over time
- Practice session frequency
- Step mastery progression

## 🚀 Implementation Phases

### Phase 1: Core Camera Integration
- Add "Record and Compare" button to Learning Playground
- Implement camera feed as background
- Basic ghost overlay functionality
- Simple recording capability

### Phase 2: Enhanced Recording
- Step-specific looping
- Countdown functionality
- Automatic recording stop
- Basic comparison view

### Phase 3: Advanced Features
- Opacity controls
- Performance metrics
- Cloud storage integration
- Advanced comparison tools

### Phase 4: Optimization
- Performance improvements
- Battery optimization
- Enhanced UI/UX
- Analytics integration

## 🔗 Integration Points

### 1. **Existing Components**
- `LearningPlaygroundScreen.tsx` - Main integration point
- `ChallengeRecordingScreen.tsx` - Camera functionality reference
- `Video` component from expo-av
- `Camera` component from expo-camera

### 2. **Theme Integration**
- Use existing theme colors and styling
- Maintain dark/light mode compatibility
- Follow established design patterns

### 3. **Navigation**
- Seamless integration with existing navigation
- Proper back button handling
- State preservation during navigation

## 📝 Technical Notes

### 1. **Video Synchronization**
- Ensure ghost overlay timing matches step boundaries
- Handle video loading and buffering gracefully
- Maintain synchronization during recording

### 2. **Memory Management**
- Proper cleanup of camera resources
- Efficient video processing
- Temporary file management

### 3. **Error Handling**
- Camera permission denials
- Recording failures
- Video processing errors
- Network connectivity issues

## 🎯 Future Enhancements

### 1. **AI-Powered Feedback**
- Real-time form correction
- Performance scoring
- Personalized improvement suggestions

### 2. **Social Features**
- Share recordings with friends
- Community challenges
- Performance leaderboards

### 3. **Advanced Analytics**
- Detailed performance metrics
- Progress tracking over time
- Personalized learning paths

---

*This PRD outlines the complete implementation of the Compare and Record feature, ensuring seamless integration with the existing iDance app architecture while providing an intuitive and powerful learning experience for users.* 