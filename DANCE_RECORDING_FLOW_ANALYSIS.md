# 🎥 Dance Recording & Scoring Flow - Complete Analysis

## 📋 Overview

This document provides a comprehensive analysis of how the iDance app captures user dance recordings and sends them to the backend for scoring comparison against reference videos.

**Date:** November 13, 2025  
**Analyzed By:** GitHub Copilot  
**Purpose:** Understanding the complete flow from video recording → upload → scoring

---

## 🎯 Main Entry Points

There are **TWO primary recording flows** in the app:

### **1. RecordingOverlay Component** (`app/components/RecordingOverlay.tsx`)
- **Usage:** Embedded overlay within VideoReelScreen
- **Purpose:** Quick practice recording with instant score feedback
- **Platform:** Native only (uses react-native-vision-camera)
- **Features:** 
  - Practice mode with segment selection
  - Live camera recording during video playback
  - Instant AI scoring comparison
  - Export side-by-side videos

### **2. ChallengeRecordingScreen** (`app/screens/ChallengeRecordingScreen.tsx`)
- **Usage:** Full-screen challenge submission
- **Purpose:** Official challenge submissions with leaderboard entry
- **Platform:** Web-based (uses MediaRecorder API)
- **Features:**
  - Challenge submission workflow
  - Full analysis with detailed breakdown
  - Leaderboard integration
  - Public feed sharing

---

## 🔍 Flow 1: RecordingOverlay (Native Practice Mode)

### **A. Recording Phase**

#### **1. Camera Initialization**
**Location:** `RecordingOverlay.tsx` lines 200-240

```typescript
// Request camera permissions
if (visionCameraPermission === false || visionCameraPermission === null) {
  const granted = await requestVisionCameraPermission()
  if (!granted) {
    Alert.alert('Camera Permission Required')
    return
  }
}

// Setup front camera with Vision Camera
const frontDevice = useCameraDevice('front')
const cameraFormat = useCameraFormat(frontDevice, [
  { videoResolution: { width: 1920, height: 1080 } },  // Full HD 1080p
  { fps: 30 },
  { videoStabilizationMode: 'auto' },
])
```

**Key Details:**
- Uses `react-native-vision-camera` for native recording
- Forces 1080p resolution at 30fps
- Front camera (selfie mode)
- Auto video stabilization enabled

---

#### **2. Recording Start**
**Location:** `RecordingOverlay.tsx` lines 305-410

```typescript
const startRecording = useCallback(async () => {
  // Start Vision Camera recording
  await cameraRef.current.startRecording({
    onRecordingFinished: async (video: any) => {
      setIsRecordingActive(false)
      
      if (video?.path) {
        const cameraDuration = video?.duration
        const timerDuration = (Date.now() - recordingStartTime) / 1000
        const actualDuration = cameraDuration || timerDuration
        
        // Construct proper file URI from tmp path
        const tmpUri = video.path.startsWith('file://') 
          ? video.path 
          : `file://${video.path}`
        
        // Copy from /tmp to writable cache directory
        const cachePath = await copyRecordingToCache(tmpUri)
        
        if (cachePath) {
          setRecordedVideo({ uri: cachePath, duration: actualDuration })
          setRecordingState('review')
        }
      }
    },
    onRecordingError: (error: any) => {
      console.error('❌ Recording error:', error)
      Alert.alert('Recording Failed', error.message)
      onClose()
    }
  })
  
  setIsRecordingActive(true)
  
  // Start timer
  recordingTimer.current = setInterval(() => {
    setRecordingTime(prev => {
      const newTime = prev + 0.1
      if (newTime >= 30) {
        stopRecording()  // Auto-stop at 30 seconds
      }
      return newTime
    })
  }, 100)
}, [])
```

**Recording Details:**
- **Recording starts:** When countdown finishes (5 seconds)
- **Simultaneous playback:** Reference video plays while user records
- **Duration tracking:** Both camera duration and timer are tracked
- **Auto-stop conditions:**
  - Maximum 30 seconds
  - Practice segment end (if in practice mode)
- **File handling:** Video saved to cache directory (`file:///path/to/cache/recording.mov`)

---

### **B. Upload Phase**

#### **3. Getting Upload URL**
**Location:** `RecordingOverlay.tsx` lines 1290-1300 & `video.api.ts` lines 3-22

```typescript
// Step 1: Get file size
const fileInfo = await FileSystem.getInfoAsync(recordedVideoUri)
const fileSizeMB = (fileInfo.size || 0) / (1024 * 1024)

// Step 2: Request temp upload URL from backend
const uploadResponse = await getTempVideoUploadUrl({
  file_extension: 'mov',
  content_type: 'video/quicktime',
  file_size_mb: fileSizeMB,
  original_filename: `recording_${Date.now()}.mov`
})
```

**API Call:**
```http
POST /api/s3/upload/temp-video
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json

{
  "file_extension": "mov",
  "content_type": "video/quicktime",
  "file_size_mb": 15.2,
  "original_filename": "recording_1699999999999.mov"
}
```

**Backend Response:**
```json
{
  "upload_url": "https://s3.amazonaws.com/bucket/temp/video.mov?signature=...",
  "file_url": "https://s3.amazonaws.com/bucket/temp/video.mov",
  "file_key": "temp/recordings/user123/1699999999999.mov"
}
```

---

#### **4. Uploading to S3**
**Location:** `RecordingOverlay.tsx` lines 1305-1320

```typescript
// Step 3: Upload video file to S3 directly using FileSystem
setScoringStep('Uploading video to S3...')
setScoringProgress(30)

const uploadResult = await FileSystem.uploadAsync(
  uploadResponse.upload_url,  // Pre-signed S3 URL
  recordedVideoUri,           // Local file path
  {
    httpMethod: 'PUT',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: {
      'Content-Type': 'video/quicktime',
    },
  }
)

if (uploadResult.status !== 200) {
  throw new Error(`Upload failed with status ${uploadResult.status}`)
}
```

**Upload Details:**
- **Method:** Direct S3 upload using pre-signed URL (no backend involved)
- **Format:** Binary content (raw video file)
- **Content-Type:** `video/quicktime` (.mov file)
- **File Size:** Typically 10-25 MB for 10-30 second clips
- **Progress Tracking:** Updates UI with progress percentage

---

### **C. Scoring Phase**

#### **5. Calling Scoring API**
**Location:** `RecordingOverlay.tsx` lines 1325-1365 & `video.api.ts` lines 124-178

```typescript
// Step 5: Call scoring API
setScoringStep('Comparing with reference...')
setScoringProgress(75)

// Calculate precise timestamps
const apiStartTime = practiceMode?.segmentStart || 0
const apiSpeed = practiceMode?.playbackSpeed || 1.0
const apiEndTime = practiceMode?.isActive 
  ? apiStartTime + recordedDuration  // Use actual recorded duration
  : recordedDuration

// Call external scoring API
const scoreResult = await getDanceScore(
  {
    url: videoUrl,                // Reference video URL
    start_time: apiStartTime,     // e.g., 10.50 seconds
    end_time: apiEndTime,         // e.g., 20.75 seconds
    speed: apiSpeed               // e.g., 0.75 (75% speed)
  },
  uploadResponse.file_url,        // User's uploaded video URL
  300000                          // 5 minutes timeout
)
```

**Scoring API Request:**
```http
POST https://dance-ai-app.azurewebsites.net/api/just-dance/ultra-fast-compare
Content-Type: application/json
X-Session-ID: reversed-roles-test-1699999999

{
  "reference_video": {
    "url": "https://s3.amazonaws.com/bucket/challenges/demo-video.mp4",
    "start_time": 10.50,
    "end_time": 20.75,
    "speed": 0.75
  },
  "user_video": {
    "url": "https://s3.amazonaws.com/bucket/temp/user-recording.mov"
  }
}
```

**Scoring API Response:**
```json
{
  "overall_score": 87.5,
  "breakdown": {
    "timing": 92.3,
    "accuracy": 85.7,
    "smoothness": 84.2,
    "energy": 88.9
  },
  "frame_scores": [
    { "frame": 0, "score": 85.2, "timestamp": 0.0 },
    { "frame": 1, "score": 86.1, "timestamp": 0.033 },
    // ... more frames
  ],
  "feedback": "Great timing! Your moves are well-synchronized.",
  "confidence": 0.94
}
```

**Critical Timestamp Details:**
- **Reference Video Segment:** Only the selected practice segment is analyzed
  - `start_time`: Where the practice segment begins (e.g., 10.50 seconds)
  - `end_time`: Calculated from start + actual recorded duration (e.g., 20.75 seconds)
  - `speed`: Playback speed multiplier (e.g., 0.75 for slow-mo practice)
  
- **User Video:** Entire recorded video is analyzed
  - Starts from 0.0 seconds
  - Ends at actual recorded duration
  
- **Synchronization:** Backend AI aligns both videos frame-by-frame for comparison

---

## 🔍 Flow 2: ChallengeRecordingScreen (Web Challenge Submission)

### **A. Recording Phase**

#### **1. Camera Setup (Web)**
**Location:** `ChallengeRecordingScreen.tsx` lines 150-280

```typescript
// Web uses getUserMedia API
const startCamera = async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { 
        facingMode: 'user',       // Front camera
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    })
    
    setCameraStream(stream)
    
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = stream
      cameraVideoRef.current.play()
    }
    
    setCameraAllowed(true)
  } catch (error) {
    console.error('Camera error:', error)
    setCameraError('Camera access denied')
  }
}
```

**Key Differences from Native:**
- Uses browser `getUserMedia` API (not Vision Camera)
- Lower resolution: 720p vs 1080p
- Web-based MediaRecorder for recording

---

#### **2. Recording with MediaRecorder**
**Location:** `ChallengeRecordingScreen.tsx` lines 350-420

```typescript
const handleStartRecording = () => {
  if (!cameraStream) {
    Alert.alert('Error', 'Camera not ready')
    return
  }
  
  // Reset recorded chunks
  recordedChunksRef.current = []
  
  // Create MediaRecorder
  const mediaRecorder = new MediaRecorder(cameraStream, {
    mimeType: 'video/webm;codecs=vp9',  // WebM format
    videoBitsPerSecond: 2500000          // 2.5 Mbps
  })
  
  mediaRecorder.ondataavailable = (event) => {
    if (event.data.size > 0) {
      recordedChunksRef.current.push(event.data)
    }
  }
  
  mediaRecorder.onstop = () => {
    // Create blob from chunks
    const blob = new Blob(recordedChunksRef.current, { 
      type: 'video/webm' 
    })
    
    // Create object URL for preview
    const url = URL.createObjectURL(blob)
    setRecordedVideoUri(url)
    setRecordingState(RecordingState.REVIEW)
  }
  
  mediaRecorderRef.current = mediaRecorder
  mediaRecorder.start(100)  // Capture data every 100ms
  
  setIsRecording(true)
  setRecordingState(RecordingState.RECORDING)
}
```

**Recording Format:**
- **Codec:** VP9 (WebM container)
- **Bitrate:** 2.5 Mbps
- **Chunks:** Captured every 100ms
- **Output:** Blob object in memory

---

### **B. Upload Phase**

#### **3. Getting Upload URL (Challenge)**
**Location:** `ChallengeRecordingScreen.tsx` lines 440-465

```typescript
const getUploadUrl = async () => {
  try {
    const token = await tokenStorage.getToken()
    
    const response = await api.post('/api/s3/upload/challenge-video', {
      challenge_id: challengeData._id,
      file_extension: 'webm',
      content_type: 'video/webm',
      file_size_mb: 25.0  // Estimate
    }, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
    
    return response.data
  } catch (error) {
    throw error
  }
}
```

**API Differences:**
- Uses `/api/s3/upload/challenge-video` (not `/temp-video`)
- Includes `challenge_id` for challenge-specific storage
- File stored permanently (not temporary)

---

#### **4. Uploading Blob to S3**
**Location:** `ChallengeRecordingScreen.tsx` lines 467-490

```typescript
const uploadVideoToS3 = async (uploadUrl: string, videoBlob: Blob) => {
  try {
    const uploadResponse = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'video/webm',
      },
      body: videoBlob
    })
    
    if (!uploadResponse.ok) {
      throw new Error(`Upload failed: ${uploadResponse.status}`)
    }
    
    return true
  } catch (error) {
    throw error
  }
}
```

**Upload Process:**
1. Convert blob to file for upload
2. Upload directly to S3 using pre-signed URL
3. No multipart upload (single PUT request)

---

### **C. Analysis Phase**

#### **5. Submitting for Full Challenge Analysis**
**Location:** `ChallengeRecordingScreen.tsx` lines 492-530

```typescript
const submitChallengeForAnalysis = async (fileUrl: string) => {
  try {
    const token = await tokenStorage.getToken()
    
    console.log('Submitting recorded challenge for analysis...')
    const response = await api.post(
      `/api/challenges/${challengeData._id}/submit-unified`, 
      {
        video_file: fileUrl,  // S3 URL of uploaded video
        metadata: {
          caption: "My recorded dance challenge attempt!",
          tags: ["freestyle", "challenge", "dance", "recorded"],
          location: "Unknown",
          isPublic: false,
          sharedToFeed: false,
          highlightText: "Check out my recorded moves!"
        }
      }, 
      {
        headers: {
          'Authorization': `Bearer ${token}`
        },
        timeout: 300000,  // 5 minutes timeout
      }
    )
    
    return response.data
  } catch (error) {
    throw error
  }
}
```

**Backend Processing:**
```http
POST /api/challenges/{challenge_id}/submit-unified
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json

{
  "video_file": "https://s3.amazonaws.com/bucket/challenges/user123/video.webm",
  "metadata": {
    "caption": "My recorded dance challenge attempt!",
    "tags": ["freestyle", "challenge", "dance", "recorded"],
    "isPublic": false,
    "sharedToFeed": false
  }
}
```

**Backend Analysis Steps:**
1. **Video Download:** Backend downloads video from S3
2. **Pose Extraction:** Uses MediaPipe/MMPose to extract keypoints from both videos
3. **Frame-by-Frame Comparison:** Compares user vs reference video keypoints
4. **Scoring Algorithm:** Calculates score based on:
   - Timing accuracy (sync with reference)
   - Pose accuracy (joint positions)
   - Smoothness (movement fluidity)
   - Rhythm (beat alignment)
   - Creativity (unique variations)
5. **Feedback Generation:** AI generates personalized feedback
6. **Database Storage:** Saves submission, score, and analysis to MongoDB
7. **Leaderboard Update:** Updates challenge leaderboard

**Analysis Response:**
```json
{
  "_id": "submission_123",
  "user_id": "user_456",
  "challenge_id": "challenge_789",
  "video_url": "https://s3.../video.webm",
  "analysis": {
    "score": 87.5,
    "breakdown": {
      "balance": 42.3,
      "rhythm": 43.4,
      "smoothness": 84.2,
      "creativity": 88.9
    },
    "feedback": "Great timing! Your moves are well-synchronized. Try to improve your balance.",
    "confidence": 0.94
  },
  "created_at": "2025-11-13T10:30:00Z"
}
```

---

## 📊 Key Differences: RecordingOverlay vs ChallengeRecordingScreen

| Feature | RecordingOverlay | ChallengeRecordingScreen |
|---------|------------------|--------------------------|
| **Platform** | Native (iOS/Android) | Web |
| **Camera API** | react-native-vision-camera | getUserMedia |
| **Recording Format** | .mov (H.264) | .webm (VP9) |
| **Resolution** | 1080p (1920x1080) | 720p (1280x720) |
| **FPS** | 30 fps | ~30 fps |
| **Upload Endpoint** | `/api/s3/upload/temp-video` | `/api/s3/upload/challenge-video` |
| **Storage** | Temporary (auto-delete) | Permanent |
| **Scoring API** | Azure external API (ultra-fast-compare) | Backend internal API (submit-unified) |
| **Purpose** | Practice & Instant Feedback | Official Challenge Submission |
| **Leaderboard** | No | Yes |
| **Public Feed** | No | Optional |
| **Timeout** | 5 minutes | 5 minutes |
| **Max Duration** | 30 seconds | Challenge duration |

---

## 🔧 Critical Timestamp Mechanics

### **Understanding the Timestamp System**

The scoring system uses **three timestamp parameters** to compare videos:

#### **1. Reference Video Timestamps**

```typescript
{
  url: "https://s3.../challenge-video.mp4",
  start_time: 10.50,    // Segment start in seconds
  end_time: 20.75,      // Segment end in seconds
  speed: 0.75           // Playback speed multiplier
}
```

**How it works:**
- **Full Video Duration:** 60 seconds
- **Selected Segment:** 10.50s → 20.75s (10.25 seconds of content)
- **Played at Speed:** 0.75x (75% speed = slower)
- **Actual Playback Time:** 10.25 / 0.75 = **13.67 seconds**

#### **2. User Video Processing**

```typescript
{
  url: "https://s3.../user-recording.mov"
  // No start_time, end_time, or speed needed
  // Entire video is used from 0.0 to duration
}
```

**User Video Details:**
- **Duration:** 13.67 seconds (matches actual recording time)
- **Start:** Always 0.0 seconds
- **End:** Actual recorded duration
- **Speed:** Always 1.0x (normal speed)

#### **3. Backend Synchronization**

The backend AI performs:

1. **Reference Video Processing:**
   - Extracts frames from 10.50s to 20.75s
   - Adjusts for 0.75x speed (slower playback)
   - Results in ~410 frames (13.67s × 30fps)

2. **User Video Processing:**
   - Extracts all frames from start to end
   - No speed adjustment needed
   - Results in ~410 frames (13.67s × 30fps)

3. **Frame-by-Frame Alignment:**
   - Frame 0 (user) ↔ Frame at 10.50s (reference)
   - Frame 1 (user) ↔ Frame at 10.53s (reference)
   - ...continues until end...
   - Frame 410 (user) ↔ Frame at 20.75s (reference)

4. **Scoring Each Frame:**
   - Compares pose keypoints (23 body joints)
   - Calculates similarity score per frame
   - Aggregates to overall score

---

## 🎯 Why This Timestamp System?

### **Problem Being Solved:**

Users want to practice **specific segments** of a dance video:
- "Just the chorus" (seconds 30-45)
- "The tricky footwork part" (seconds 15-22)
- At slower speed (0.5x or 0.75x) for learning

### **Solution:**

1. **Frontend:**
   - User selects segment + speed
   - Records themselves dancing to that segment
   - Sends segment metadata to backend

2. **Backend:**
   - Extracts the same segment from reference video
   - Adjusts for speed difference
   - Compares frame-by-frame with user recording

### **Example Scenario:**

```
User wants to practice: "Moonwalk sequence from 1:15 to 1:30 at 50% speed"

Frontend Recording:
- Shows reference video: 75s mark to 90s mark
- Plays at 0.5x speed (takes 30 seconds of real time)
- User records for 30 seconds

Backend Processing:
- Reference video: Extract frames from 75s to 90s
- Adjust for 0.5x speed (15 seconds of content played in 30 seconds)
- User video: Use all 30 seconds
- Compare: Frame 0 of user vs Frame at 75s of reference
          Frame 1 of user vs Frame at 75.033s of reference
          ...etc...
```

---

## 📁 File Storage Structure

### **Temporary Recordings (RecordingOverlay):**
```
s3://bucket-name/temp/recordings/
  └── user_123456/
      └── 1699999999999.mov      (auto-deleted after 24 hours)
```

### **Challenge Submissions (ChallengeRecordingScreen):**
```
s3://bucket-name/challenges/
  └── user_123456/
      └── challenge_789012/
          └── 1699999999999.webm  (permanent storage)
```

### **Local Cache (Native):**
```
iOS: /Library/Caches/Camera/recording_*.mov
Android: /cache/Camera/recording_*.mov
```

---

## 🚨 Error Handling

### **Common Recording Errors:**

1. **Camera Permission Denied**
   ```typescript
   Alert.alert('Camera Permission Required', 
     'Please grant camera permission to record videos.')
   ```

2. **No Camera Device**
   ```typescript
   Alert.alert('Camera Not Available', 
     'Front camera not found. Please use a physical device.')
   ```

3. **Recording Failed**
   ```typescript
   Alert.alert('Recording Failed', 
     'Failed to save recording. Please try again.')
   ```

### **Common Upload Errors:**

1. **Network Timeout**
   ```typescript
   if (error.message?.includes('timeout')) {
     errorMessage = 'Request timed out - please try again'
   }
   ```

2. **S3 Upload Failed**
   ```typescript
   if (uploadResult.status !== 200) {
     throw new Error(`Upload failed with status ${uploadResult.status}`)
   }
   ```

3. **Already Submitted**
   ```typescript
   if (error.message?.includes('Already submitted')) {
     errorMessage = 'You have already submitted an entry for this challenge.'
   }
   ```

### **Common Scoring Errors:**

1. **Body Not Visible**
   ```typescript
   if (error.message.includes('need at least one array to concatenate')) {
     errorMessage = 'Video analysis failed - try with full body visible'
   }
   ```

2. **Scoring API Timeout**
   ```typescript
   if (error.message.includes('timed out')) {
     errorMessage = 'Request timed out - please try again'
   }
   ```

3. **Server Error**
   ```typescript
   if (error.message.includes('500')) {
     errorMessage = 'Server error - please retry'
   }
   ```

---

## 🔄 Complete Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER INITIATES RECORDING                     │
└────────────────────────┬────────────────────────────────────────┘
                         │
         ┌───────────────┴───────────────┐
         │                               │
    ┌────▼─────┐                   ┌────▼─────┐
    │ Practice │                   │Challenge │
    │  Mode    │                   │  Mode    │
    │(Overlay) │                   │ (Screen) │
    └────┬─────┘                   └────┬─────┘
         │                              │
    ┌────▼────────────────┐        ┌───▼──────────────┐
    │ 1. Setup Camera     │        │ 1. Setup Camera  │
    │ - Vision Camera     │        │ - getUserMedia   │
    │ - 1080p, 30fps      │        │ - 720p, 30fps    │
    │ - Front camera      │        │ - Front camera   │
    └────┬────────────────┘        └───┬──────────────┘
         │                              │
    ┌────▼────────────────┐        ┌───▼──────────────┐
    │ 2. Start Recording  │        │ 2. Start Record  │
    │ - Record while      │        │ - MediaRecorder  │
    │   video plays       │        │ - Record to blob │
    │ - Save to cache     │        │ - In-memory      │
    └────┬────────────────┘        └───┬──────────────┘
         │                              │
    ┌────▼────────────────┐        ┌───▼──────────────┐
    │ 3. Stop Recording   │        │ 3. Stop Recording│
    │ - Auto at segment   │        │ - Auto at end    │
    │   end or 30s        │        │   of challenge   │
    │ - Calculate duration│        │ - Create blob URL│
    └────┬────────────────┘        └───┬──────────────┘
         │                              │
         └──────────────┬───────────────┘
                        │
         ┌──────────────▼──────────────┐
         │ 4. Get S3 Upload URL        │
         │ POST /api/s3/upload/...     │
         │ - temp-video (practice)     │
         │ - challenge-video (official)│
         └──────────────┬──────────────┘
                        │
         ┌──────────────▼──────────────┐
         │ 5. Upload Video to S3       │
         │ PUT <presigned-url>         │
         │ - Direct S3 upload          │
         │ - Binary content            │
         └──────────────┬──────────────┘
                        │
         ┌──────────────┴──────────────┐
         │                             │
    ┌────▼─────────────┐         ┌────▼──────────────┐
    │ 6a. Quick Score  │         │ 6b. Full Analysis │
    │ - External API   │         │ - Internal API    │
    │ - Ultra-fast     │         │ - Comprehensive   │
    │ - Instant result │         │ - 2-5 min wait    │
    └────┬─────────────┘         └────┬──────────────┘
         │                            │
    ┌────▼─────────────┐         ┌────▼──────────────┐
    │ 7a. Show Score   │         │ 7b. Show Results  │
    │ - Breakdown      │         │ - Full breakdown  │
    │ - Frame scores   │         │ - Leaderboard     │
    │ - Export option  │         │ - Share to feed   │
    └──────────────────┘         └───────────────────┘
```

---

## 🛠️ API Endpoints Summary

### **Frontend → Backend Endpoints:**

| Endpoint | Method | Purpose | Body | Response |
|----------|--------|---------|------|----------|
| `/api/s3/upload/temp-video` | POST | Get temp S3 upload URL | `{ file_extension, content_type, file_size_mb }` | `{ upload_url, file_url, file_key }` |
| `/api/s3/upload/challenge-video` | POST | Get challenge S3 upload URL | `{ challenge_id, file_extension, content_type }` | `{ upload_url, file_url, file_key }` |
| `/api/challenges/{id}/submit-unified` | POST | Submit challenge for analysis | `{ video_file, metadata }` | `{ _id, analysis, score, breakdown }` |

### **Frontend → External APIs:**

| Endpoint | Method | Purpose | Body | Response |
|----------|--------|---------|------|----------|
| `https://dance-ai-app.azurewebsites.net/api/just-dance/ultra-fast-compare` | POST | Get dance comparison score | `{ reference_video, user_video }` | `{ overall_score, breakdown, frame_scores }` |

### **Frontend → S3 (Direct):**

| Endpoint | Method | Purpose | Body | Response |
|----------|--------|---------|------|----------|
| `<presigned-url>` | PUT | Upload video to S3 | Binary video file | 200 OK (empty body) |

---

## 📝 Summary

### **Recording Flow:**
1. **Setup:** Initialize camera (Vision Camera for native, getUserMedia for web)
2. **Record:** Capture video while reference plays (synced timing)
3. **Save:** Store locally (cache for native, blob for web)

### **Upload Flow:**
4. **Request URL:** Get pre-signed S3 upload URL from backend
5. **Upload:** Direct upload to S3 (bypasses backend for efficiency)
6. **Verify:** Confirm upload success (status 200)

### **Scoring Flow:**
7. **Submit:** Send video URL + metadata to scoring API
8. **Process:** Backend extracts poses, compares frames, calculates score
9. **Display:** Show results with breakdown and feedback

### **Key Timestamps:**
- **Reference Video:** Segment + speed define what user is copying
- **User Video:** Full recording from 0 to duration
- **Backend:** Aligns and compares frame-by-frame with adjustments

---

## 🎯 Next Steps for Modifications

Now that you understand the complete flow, you can modify:

1. **Recording Settings:**
   - Change resolution/FPS (search for `cameraFormat`)
   - Modify recording duration limits (search for `newTime >= 30`)
   - Adjust countdown timing (search for `setCountdownNumber`)

2. **Upload Behavior:**
   - Change file formats (search for `file_extension`)
   - Modify upload endpoints (search for `/api/s3/upload`)
   - Add progress callbacks (search for `uploadAsync`)

3. **Scoring Parameters:**
   - Adjust timestamp calculations (search for `start_time`, `end_time`)
   - Change timeout durations (search for `300000`)
   - Modify scoring API endpoint (search for `ultra-fast-compare`)

4. **User Experience:**
   - Customize loading messages (search for `setScoringStep`)
   - Change error messages (search for `Alert.alert`)
   - Adjust UI layouts (search for `RecordingState`)

---

**Questions? Want to make changes? Let me know what you'd like to modify!** 🚀
