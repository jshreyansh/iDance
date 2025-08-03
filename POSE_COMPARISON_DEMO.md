# Pose Comparison Demo Screen

## Overview

The Pose Comparison Demo Screen is a comprehensive React Native implementation that demonstrates pose analysis functionality. It shows a reference video, allows users to submit their performance, and displays detailed analysis results including scores, timeline visualization, and performance tips.

## Features

### 🎯 Core Functionality

1. **Reference Video Display**
   - Shows the target dance move to emulate
   - Uses Expo Video component with native controls
   - Responsive design that works on all screen sizes

2. **Submit Button**
   - Simulates API call with loading state
   - 2-second delay to demonstrate loading UX
   - Disabled state during processing

3. **Analysis Results Display**
   - Overall performance score (0-100)
   - Color-coded score visualization
   - Motivational feedback messages

4. **Timeline Visualization**
   - Per-second performance breakdown
   - Color-coded segments (green/gold/orange/red)
   - Responsive timeline bar

5. **Performance Tips**
   - Timestamp-specific feedback
   - Actionable improvement suggestions
   - Color-coded tip indicators

6. **User Video Display**
   - Shows the submitted performance
   - Side-by-side comparison with reference

## 🎨 Design System Integration

### Theme Compatibility
- **Dark/Light Theme Support**: All colors use theme-defined values
- **Consistent Styling**: Follows existing component patterns
- **Accessibility**: Proper contrast ratios and touch targets

### Color Scheme
```typescript
// Score-based color mapping
score > 85: primary500 (green) - Excellent
score > 65: accent500 (gold) - Good  
score > 40: primary400 (orange) - Fair
score ≤ 40: error (red) - Needs improvement
```

## 📱 UI Components

### Sections
1. **Header**: Navigation with back button
2. **Reference Video**: Target performance display
3. **Submit Button**: Action trigger with loading state
4. **Overall Score**: Circular score display with feedback
5. **Timeline**: Visual performance breakdown
6. **Tips**: Detailed improvement suggestions
7. **User Video**: Submitted performance display

### Responsive Design
- Adapts to different screen sizes
- Proper spacing and padding
- Scrollable content for smaller screens

## 🔧 Technical Implementation

### State Management
```typescript
interface AnalysisReport {
  overall_score: number
  segment_scores: Record<string, number>
}

const [report, setReport] = useState<AnalysisReport | null>(null)
const [submitted, setSubmitted] = useState(false)
const [loading, setLoading] = useState(false)
```

### Mock Data Structure
```json
{
  "overall_score": 74.2,
  "segment_scores": {
    "0": 92,
    "1": 81,
    "2": 65,
    "3": 43,
    "4": 22,
    "5": 85,
    "6": 78,
    "7": 91,
    "8": 67,
    "9": 73
  }
}
```

## 🚀 Backend Integration

### API Endpoint Structure
```typescript
// POST /api/pose-analysis
interface PoseAnalysisRequest {
  referenceVideoUrl: string
  userVideoUrl: string
  userId: string
}

// Response matches AnalysisReport interface
interface PoseAnalysisResponse {
  overall_score: number
  segment_scores: Record<string, number>
  // Additional fields can be added:
  // joint_analysis?: JointAnalysis[]
  // improvement_suggestions?: string[]
  // confidence_score?: number
}
```

### Integration Steps

1. **Replace Mock Data**
   ```typescript
   const handleSubmit = async () => {
     setLoading(true)
     try {
       const response = await fetch('/api/pose-analysis', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({
           referenceVideoUrl: REFERENCE_VIDEO_URL,
           userVideoUrl: USER_VIDEO_URL,
           userId: currentUser.id
         })
       })
       const data = await response.json()
       setReport(data)
       setSubmitted(true)
     } catch (error) {
       Alert.alert('Error', 'Failed to analyze video')
     } finally {
       setLoading(false)
     }
   }
   ```

2. **Add Real Video Upload**
   ```typescript
   import * as ImagePicker from 'expo-image-picker'
   
   const pickVideo = async () => {
     const result = await ImagePicker.launchImageLibraryAsync({
       mediaTypes: ImagePicker.MediaTypeOptions.Videos,
       allowsEditing: true,
       quality: 1,
     })
     if (!result.canceled) {
       setUserVideoUri(result.assets[0].uri)
     }
   }
   ```

3. **Add Progress Tracking**
   ```typescript
   const [uploadProgress, setUploadProgress] = useState(0)
   
   // Use XMLHttpRequest for progress tracking
   const uploadWithProgress = (file, url) => {
     const xhr = new XMLHttpRequest()
     xhr.upload.addEventListener('progress', (e) => {
       if (e.lengthComputable) {
         setUploadProgress(e.loaded / e.total)
       }
     })
     // ... rest of upload logic
   }
   ```

## 🎯 UX Enhancements

### Loading States
- Submit button shows spinner during processing
- Progress bar for video upload
- Skeleton loading for results

### Error Handling
- Network error alerts
- Retry mechanisms
- Graceful fallbacks

### Accessibility
- Screen reader support
- Keyboard navigation
- High contrast mode support

## 📊 Analytics Integration

### Track User Interactions
```typescript
// Add analytics tracking
const trackPoseAnalysis = (score: number) => {
  analytics.track('pose_analysis_completed', {
    overall_score: score,
    user_id: currentUser.id,
    timestamp: new Date().toISOString()
  })
}
```

### Performance Metrics
- Analysis completion time
- User engagement duration
- Score improvement over time

## 🔮 Future Enhancements

### Advanced Features
1. **Real-time Analysis**: Live pose tracking during recording
2. **Multiple Reference Videos**: Different difficulty levels
3. **Social Features**: Share scores, challenge friends
4. **AI Coaching**: Personalized improvement suggestions
5. **Progress Tracking**: Historical performance data

### Technical Improvements
1. **Offline Support**: Cache analysis results
2. **Background Processing**: Analyze videos in background
3. **Push Notifications**: Remind users to practice
4. **Data Export**: Download performance reports

## 🧪 Testing

### Unit Tests
```typescript
describe('Pose Comparison Screen', () => {
  it('should display reference video', () => {
    // Test video component rendering
  })
  
  it('should handle submit button press', () => {
    // Test API call simulation
  })
  
  it('should display analysis results', () => {
    // Test score and timeline rendering
  })
})
```

### Integration Tests
- Video upload flow
- API response handling
- Error state management
- Theme switching

## 📱 Platform Considerations

### iOS
- Video compression for upload
- Background app refresh for analysis
- Privacy permissions for camera access

### Android
- File system access
- Background processing limits
- Memory management for video processing

### Web
- Browser compatibility
- File size limits
- Cross-origin resource sharing

## 🎨 Customization

### Theme Colors
```typescript
// Customize score colors
const getScoreColor = (score: number) => {
  if (score > 85) return theme.colors.success
  if (score > 65) return theme.colors.warning
  if (score > 40) return theme.colors.info
  return theme.colors.error
}
```

### Layout Adjustments
```typescript
// Customize timeline appearance
const timelineHeight = 20
const segmentGap = 4
const borderRadius = 4
```

## 📚 Resources

- [Expo Video Documentation](https://docs.expo.dev/versions/latest/sdk/video/)
- [React Native Performance](https://reactnative.dev/docs/performance)
- [Pose Estimation APIs](https://developers.google.com/ml-kit/vision/pose-detection)
- [Video Processing Best Practices](https://developer.apple.com/documentation/avfoundation)

---

**Note**: This demo screen is designed to be easily integrated with real backend services. The mock data structure matches common pose analysis API responses, making it simple to replace with actual API calls. 