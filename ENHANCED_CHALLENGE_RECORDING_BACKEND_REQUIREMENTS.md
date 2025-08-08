# 🎯 Enhanced Challenge Recording Backend Requirements

## Overview

This document outlines the backend requirements for implementing the enhanced challenge recording flow with ghost overlay, countdown, and side-by-side comparison features.

## 🚀 New API Endpoints Required

### 1. **Recording Submission Endpoint**

**POST** `/api/challenges/{challengeId}/submit-recording`

**Purpose**: Submit recorded video for analysis with enhanced processing

**Request**:
```typescript
// Multipart form data
{
  video: File, // Recorded video file
  challenge_id: string,
  metadata?: {
    recording_duration: number,
    ghost_opacity_used: number,
    challenge_video_duration: number
  }
}
```

**Response**:
```typescript
{
  success: boolean,
  submission_id: string,
  analysis: {
    score: number,
    breakdown: {
      balance: number,
      rhythm: number,
      smoothness: number,
      creativity: number
    },
    feedback: string[],
    confidence: number,
    pose_data_url: string
  },
  processing_time: number,
  download_url?: string // For comparison video
}
```

### 2. **Video Comparison Generation Endpoint**

**POST** `/api/videos/generate-comparison`

**Purpose**: Generate downloadable 9:16 portrait video with side-by-side comparison and score overlay

**Request**:
```typescript
{
  user_video_url: string,
  challenge_video_url: string,
  score: number,
  breakdown: {
    balance: number,
    rhythm: number,
    smoothness: number,
    creativity: number
  },
  metadata?: {
    challenge_title: string,
    user_name: string,
    recording_date: string
  }
}
```

**Response**:
```typescript
{
  success: boolean,
  download_url: string, // Direct download link
  video_id: string,
  processing_time: number,
  file_size_mb: number,
  duration_seconds: number
}
```

### 3. **Recording Session Status Endpoint**

**GET** `/api/recordings/{sessionId}/status`

**Purpose**: Check status of recording session and analysis progress

**Response**:
```typescript
{
  session_id: string,
  status: 'recording' | 'processing' | 'completed' | 'failed',
  progress_percentage: number,
  estimated_time_remaining?: number,
  error_message?: string
}
```

## 🎬 Video Processing Pipeline

### **1. Ghost Overlay Processing**

**Requirements**:
- Real-time video synchronization between challenge video and user recording
- Opacity control for ghost overlay (0-100%)
- Frame-by-frame alignment for accurate overlay
- Performance optimization for mobile devices

**Technical Implementation**:
```python
# Example using OpenCV and FFmpeg
def create_ghost_overlay(challenge_video, user_video, opacity=0.3):
    # Synchronize videos by duration
    # Apply opacity to challenge video
    # Overlay on user video
    # Return processed video
```

### **2. Side-by-Side Video Generation**

**Requirements**:
- 9:16 portrait aspect ratio (1080x1920 recommended)
- Top half: User video
- Bottom half: Challenge reference video
- Score overlay in center
- Smooth transitions and professional quality

**Technical Implementation**:
```python
def generate_comparison_video(user_video, challenge_video, score_data):
    # Create 9:16 canvas
    # Split into top and bottom sections
    # Add score overlay in center
    # Apply professional styling
    # Export as MP4 with H.264 encoding
```

### **3. Score Overlay Rendering**

**Requirements**:
- Dynamic score display with animations
- Breakdown visualization (balance, rhythm, smoothness, creativity)
- Professional typography and styling
- Branded elements and colors

**Technical Implementation**:
```python
def render_score_overlay(score, breakdown):
    # Create score visualization
    # Add breakdown charts
    # Apply animations and styling
    # Return overlay video
```

## 🗄️ Database Schema Updates

### **New Tables Required**

#### **1. Recording Sessions**
```sql
CREATE TABLE recording_sessions (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    challenge_id UUID REFERENCES challenges(id),
    status VARCHAR(20) DEFAULT 'recording',
    ghost_opacity DECIMAL(3,2) DEFAULT 0.3,
    recording_duration INTEGER,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

#### **2. Video Comparisons**
```sql
CREATE TABLE video_comparisons (
    id UUID PRIMARY KEY,
    submission_id UUID REFERENCES submissions(id),
    user_video_url TEXT,
    challenge_video_url TEXT,
    comparison_video_url TEXT,
    score INTEGER,
    breakdown JSONB,
    download_url TEXT,
    file_size_mb DECIMAL(10,2),
    duration_seconds INTEGER,
    created_at TIMESTAMP DEFAULT NOW()
);
```

#### **3. Enhanced Submissions**
```sql
ALTER TABLE submissions ADD COLUMN recording_session_id UUID;
ALTER TABLE submissions ADD COLUMN ghost_opacity_used DECIMAL(3,2);
ALTER TABLE submissions ADD COLUMN comparison_video_id UUID;
```

## 🔧 Backend Services Required

### **1. Video Processing Service**

**Technology Stack**:
- **FFmpeg**: Video processing and manipulation
- **OpenCV**: Computer vision and image processing
- **Python**: Processing logic and API endpoints
- **Redis**: Job queue for video processing
- **AWS S3**: Video storage and delivery

**Key Features**:
- Asynchronous video processing
- Progress tracking and status updates
- Error handling and retry mechanisms
- Quality optimization for mobile devices
- CDN integration for fast delivery

### **2. Real-time Processing Queue**

**Implementation**:
```python
# Using Celery with Redis
from celery import Celery

app = Celery('video_processing')

@app.task
def process_challenge_recording(submission_id, video_url):
    # Process video with ghost overlay
    # Generate analysis
    # Create comparison video
    # Update database
    return result
```

### **3. File Storage and CDN**

**Requirements**:
- **S3 Bucket**: Raw video storage
- **CloudFront**: CDN for fast video delivery
- **Presigned URLs**: Secure video access
- **Automatic cleanup**: Remove old videos after 30 days

## 📊 Performance Requirements

### **Processing Times**
- **Ghost Overlay Generation**: < 30 seconds
- **Video Analysis**: < 2 minutes
- **Comparison Video**: < 3 minutes
- **Total Processing**: < 5 minutes

### **File Size Limits**
- **Input Video**: Max 100MB
- **Output Comparison**: Max 50MB
- **Quality**: 1080p for comparison videos

### **Concurrent Processing**
- **Simultaneous Recordings**: 50+ users
- **Queue Management**: Priority-based processing
- **Error Recovery**: Automatic retry with exponential backoff

## 🔒 Security and Privacy

### **Video Security**
- **Encryption**: Videos encrypted at rest
- **Access Control**: Presigned URLs with expiration
- **Privacy**: User consent for video processing
- **GDPR Compliance**: Right to delete videos

### **API Security**
- **Rate Limiting**: Prevent abuse
- **Authentication**: JWT token validation
- **Input Validation**: Sanitize all inputs
- **CORS**: Proper cross-origin handling

## 🧪 Testing Requirements

### **Unit Tests**
- Video processing functions
- API endpoint validation
- Database operations
- Error handling scenarios

### **Integration Tests**
- End-to-end recording flow
- Video upload and processing
- Comparison video generation
- Performance under load

### **Load Testing**
- Concurrent user simulations
- Video processing queue stress tests
- Database performance under load
- CDN delivery performance

## 📱 Mobile App Integration

### **Frontend Requirements**
- **Camera Integration**: Expo Camera with permissions
- **Video Upload**: Multipart form data
- **Progress Tracking**: Real-time status updates
- **Error Handling**: User-friendly error messages

### **API Integration**
```typescript
// Example frontend integration
const submitRecording = async (videoFile: FormData) => {
  const response = await api.post(
    `/api/challenges/${challengeId}/submit-recording`,
    videoFile,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'multipart/form-data'
      }
    }
  );
  return response.data;
};
```

## 🚀 Deployment Requirements

### **Infrastructure**
- **Server**: High-performance video processing servers
- **Storage**: S3-compatible object storage
- **CDN**: Global content delivery network
- **Database**: PostgreSQL with JSONB support
- **Queue**: Redis for job management

### **Monitoring**
- **Video Processing Metrics**: Success rate, processing time
- **Storage Usage**: Track video storage growth
- **API Performance**: Response times, error rates
- **User Experience**: Recording success rates

## 📋 Implementation Checklist

### **Phase 1: Core Infrastructure**
- [ ] Set up video processing servers
- [ ] Configure S3 storage and CDN
- [ ] Implement database schema updates
- [ ] Create basic API endpoints

### **Phase 2: Video Processing**
- [ ] Implement ghost overlay functionality
- [ ] Create side-by-side video generation
- [ ] Add score overlay rendering
- [ ] Set up processing queue

### **Phase 3: API Integration**
- [ ] Complete all API endpoints
- [ ] Add authentication and security
- [ ] Implement error handling
- [ ] Add monitoring and logging

### **Phase 4: Testing & Optimization**
- [ ] Comprehensive testing suite
- [ ] Performance optimization
- [ ] Load testing and scaling
- [ ] Security audit

## 💰 Cost Estimation

### **Monthly Costs (Estimated)**
- **Video Processing**: $500-1000 (depending on usage)
- **Storage**: $200-500 (S3 + CDN)
- **Server Infrastructure**: $300-800
- **Total Estimated**: $1000-2300/month

### **Scaling Considerations**
- **Auto-scaling**: Based on queue length
- **Cost optimization**: Compress videos efficiently
- **Storage lifecycle**: Automatic cleanup of old videos
- **CDN caching**: Reduce processing costs

## 🎯 Success Metrics

### **Technical Metrics**
- **Processing Success Rate**: > 95%
- **Average Processing Time**: < 3 minutes
- **Video Quality**: 1080p comparison videos
- **Error Rate**: < 2%

### **User Experience Metrics**
- **Recording Success Rate**: > 90%
- **User Satisfaction**: > 4.5/5 stars
- **Feature Adoption**: > 60% of challenge participants
- **Video Downloads**: > 40% of completed challenges

---

**This document will be updated as implementation progresses and requirements evolve.** 