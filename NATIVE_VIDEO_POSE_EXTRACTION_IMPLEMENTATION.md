# 🎯 Native Video Pose Extraction - Implementation Proposal

## 📋 Problem Statement

Currently, the `extractPosesFromNativeVideo` function returns an empty array on native platforms (iOS/Android), causing AI feedback to be disabled. We need to extract pose landmarks from video files to enable real-time feedback.

## 📊 Data Structure Required

### Input
- **Video URL**: `string` (S3 URL or local file path)
- **Options**:
  - `segmentStart`: `number` (seconds, default: 0)
  - `segmentEnd`: `number` (seconds, optional)
  - `frameRate`: `number` (fps, default: 30)
  - `onProgress`: `(progress: number) => void`

### Output
- **`PoseLandmarks[]`**: Array of pose frames

Each `PoseLandmarks` object contains:
```typescript
{
  landmarks: PoseKeypoint[],  // Array of 33 keypoints
  timestamp: number           // Frame timestamp in milliseconds
}
```

Each `PoseKeypoint` contains:
```typescript
{
  x: number,        // Normalized X coordinate (0-1)
  y: number,        // Normalized Y coordinate (0-1)
  z: number,        // Depth/relative Z (relative to hips)
  visibility: number // Detection confidence (0-1)
}
```

**Total data per frame**: 33 keypoints × 4 values = 132 numbers
**For 30 seconds @ 30fps**: 900 frames × 132 numbers = **118,800 numbers**
**Compressed size**: ~400-800 KB (depending on compression)

---

## 🎯 Implementation Options

### **Option 1: Backend API (Recommended for Production)**

#### **Pros**
✅ Fast (pre-computed, cached)
✅ No device load (battery-friendly)
✅ Consistent quality (GPU servers)
✅ Can cache for all users
✅ Handles video codec issues server-side

#### **Cons**
❌ Requires backend changes
❌ Network dependency
❌ Additional API endpoint needed
❌ Storage costs for pose data

#### **Backend API Specification**

**Endpoint**: `POST /api/videos/extract-poses`

**Request**:
```json
{
  "video_url": "https://s3.amazonaws.com/bucket/video.mp4",
  "segment_start": 0.0,
  "segment_end": 57.14,
  "frame_rate": 30
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "video_id": "video_123",
    "video_url": "https://s3.amazonaws.com/bucket/video.mp4",
    "poses": [
      {
        "landmarks": [
          {"x": 0.5, "y": 0.3, "z": 0.0, "visibility": 0.95},
          // ... 32 more keypoints
        ],
        "timestamp": 0
      },
      {
        "landmarks": [
          {"x": 0.51, "y": 0.31, "z": 0.01, "visibility": 0.96},
          // ... 32 more keypoints
        ],
        "timestamp": 33.33
      }
      // ... more frames
    ],
    "total_frames": 1714,
    "duration": 57.14,
    "extraction_time_ms": 8500
  }
}
```

**Alternative: GET endpoint with caching**
```
GET /api/videos/{video_id}/poses?segment_start=0&segment_end=57.14&frame_rate=30
```

**Caching Strategy**:
- Store poses in MongoDB or Redis
- Key: `poses:{video_id}:{segment_start}:{segment_end}:{frame_rate}`
- TTL: 7 days (or permanent if video is permanent)
- Compute on-demand if not cached

**Backend Implementation (Python/FastAPI)**:
```python
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import cv2
import numpy as np

async def extract_poses_from_video(
    video_url: str,
    segment_start: float = 0.0,
    segment_end: Optional[float] = None,
    frame_rate: int = 30
) -> List[Dict]:
    """
    Extract pose landmarks from video using MediaPipe
    Returns array of PoseLandmarks objects
    """
    # Download video from S3/local storage
    video_path = await download_video(video_url)
    
    # Initialize MediaPipe Pose
    base_options = python.BaseOptions(model_asset_path="pose_landmarker_heavy.task")
    options = vision.PoseLandmarkerOptions(
        base_options=base_options,
        output_segmentation_masks=False,
        num_poses=1,
        min_pose_detection_confidence=0.5,
        min_pose_presence_confidence=0.5,
        min_tracking_confidence=0.5
    )
    detector = vision.PoseLandmarker.create_from_options(options)
    
    # Open video
    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS)
    duration = cap.get(cv2.CAP_PROP_FRAME_COUNT) / fps
    
    # Calculate segment
    end_time = segment_end if segment_end else duration
    start_frame = int(segment_start * fps)
    end_frame = int(end_time * fps)
    
    # Extract frames at target rate
    target_frame_interval = fps / frame_rate
    poses = []
    current_frame = 0
    
    while cap.isOpened():
        ret, frame = cap.read()
        if not ret or current_frame > end_frame:
            break
        
        if current_frame < start_frame:
            current_frame += 1
            continue
        
        # Sample at target frame rate
        if int(current_frame % target_frame_interval) == 0:
            # Convert to MediaPipe image
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            
            # Detect pose
            detection_result = detector.detect_for_video(mp_image, int((current_frame / fps) * 1000))
            
            if detection_result.pose_landmarks:
                landmarks = detection_result.pose_landmarks[0]
                pose_data = {
                    "landmarks": [
                        {
                            "x": landmark.x,
                            "y": landmark.y,
                            "z": landmark.z if hasattr(landmark, 'z') else 0.0,
                            "visibility": landmark.visibility
                        }
                        for landmark in landmarks
                    ],
                    "timestamp": int((current_frame / fps) * 1000)
                }
                poses.append(pose_data)
        
        current_frame += 1
    
    cap.release()
    return poses
```

---

### **Option 2: Client-Side Extraction (MVP/Offline)**

#### **Pros**
✅ No backend changes needed
✅ Works offline
✅ Privacy-friendly (no data sent to server)
✅ Good for MVP/prototype

#### **Cons**
❌ Slow (30-60 seconds for a 1-minute video)
❌ Device-intensive (battery drain)
❌ May fail on low-end devices
❌ Codec compatibility issues

#### **Implementation Approach**

**Library Options**:
1. **expo-av** (already installed) - Can extract frames
2. **react-native-video-processing** - Better frame extraction
3. **expo-image-manipulator** - For frame processing
4. **MediaPipe/TensorFlow.js** - For pose detection (already available)

**Implementation Steps**:

1. **Download video locally** (if S3 URL)
2. **Extract frames** using expo-av Video component
3. **Convert frames to ImageData/Canvas**
4. **Run pose detection** on each frame
5. **Collect results** into PoseLandmarks[]

**Code Example**:
```typescript
import { Video } from 'expo-av'
import { poseDetectionService } from '@/services/poseDetection'
import * as FileSystem from 'expo-file-system'

export async function extractPosesFromNativeVideo(
  videoUrl: string,
  options: ExtractPosesOptions = {}
): Promise<PoseLandmarks[]> {
  const { segmentStart = 0, segmentEnd, frameRate = 30, onProgress } = options
  
  // Step 1: Download video if remote
  let localUri = videoUrl
  if (videoUrl.startsWith('http')) {
    const downloadResult = await FileSystem.downloadAsync(
      videoUrl,
      FileSystem.documentDirectory + 'temp_video.mp4'
    )
    localUri = downloadResult.uri
  }
  
  // Step 2: Initialize pose detector
  await poseDetectionService.initialize()
  
  // Step 3: Create Video component programmatically
  const poses: PoseLandmarks[] = []
  const videoRef = useRef<Video>(null)
  const frameDuration = 1 / frameRate
  
  // Load video
  const video = new Video({ uri: localUri })
  await video.loadAsync()
  
  const duration = video.getDuration()
  const endTime = segmentEnd || duration
  const startTime = Math.max(0, segmentStart)
  
  // Step 4: Extract frames
  let currentTime = startTime
  let frameIndex = 0
  const totalFrames = Math.floor((endTime - startTime) * frameRate)
  
  while (currentTime < endTime) {
    // Seek to frame time
    await video.setPositionAsync(currentTime * 1000)
    await new Promise(resolve => setTimeout(resolve, 100)) // Wait for seek
    
    // Capture frame (this is tricky - expo-av doesn't directly support frame capture)
    // Need to use canvas or native module for frame extraction
    // This is why client-side extraction is complex!
    
    currentTime += frameDuration
    frameIndex++
    
    if (onProgress) {
      onProgress((frameIndex / totalFrames) * 100)
    }
  }
  
  return poses
}
```

**Note**: Expo AV doesn't directly support frame extraction. You'd need:
- A native module for frame extraction, OR
- Use `expo-gl` + canvas to render frames, OR
- Use `react-native-video-processing` library

---

### **Option 3: Hybrid Approach (Best Long-term)**

#### **Strategy**
1. **Try backend API first** (fast, cached)
2. **Fallback to client-side** if API fails/not available
3. **Cache client-side results** locally

#### **Implementation Flow**

```typescript
export async function extractPosesFromNativeVideo(
  videoUrl: string,
  options: ExtractPosesOptions = {}
): Promise<PoseLandmarks[]> {
  // Step 1: Check local cache
  const cacheKey = generateCacheKey(videoUrl, options)
  const cachedPoses = await getCachedPoses(cacheKey)
  if (cachedPoses) {
    console.log('✅ Using cached poses')
    return cachedPoses
  }
  
  // Step 2: Try backend API
  try {
    console.log('📡 Fetching poses from backend...')
    const poses = await fetchPosesFromBackend(videoUrl, options)
    
    // Cache for future use
    await cachePoses(cacheKey, poses)
    
    console.log(`✅ Fetched ${poses.length} poses from backend`)
    return poses
  } catch (error) {
    console.warn('⚠️ Backend extraction failed, falling back to client-side:', error)
  }
  
  // Step 3: Fallback to client-side extraction
  try {
    console.log('📹 Extracting poses on device...')
    const poses = await extractPosesClientSide(videoUrl, options)
    
    // Cache for future use
    await cachePoses(cacheKey, poses)
    
    console.log(`✅ Extracted ${poses.length} poses on device`)
    return poses
  } catch (error) {
    console.error('❌ Client-side extraction failed:', error)
    return [] // Graceful degradation
  }
}
```

---

## 🚀 Recommended Implementation Plan

### **Phase 1: Backend API (Week 1-2)**

1. **Create backend endpoint** `/api/videos/extract-poses`
2. **Implement MediaPipe pose extraction** (Python)
3. **Add caching layer** (Redis/MongoDB)
4. **Add API endpoint** in frontend

### **Phase 2: Frontend Integration (Week 2)**

1. **Create API client function** `fetchPosesFromBackend()`
2. **Update `extractPosesFromNativeVideo`** to use API
3. **Add error handling and retries**
4. **Add loading states**

### **Phase 3: Client-Side Fallback (Week 3, Optional)**

1. **Implement native frame extraction** (if needed)
2. **Add local caching**
3. **Implement hybrid approach**

---

## 📝 Frontend API Client Implementation

```typescript
// app/infra/api/endpoints/video.api.ts

export interface ExtractPosesRequest {
  video_url: string
  segment_start?: number
  segment_end?: number
  frame_rate?: number
}

export interface ExtractPosesResponse {
  success: boolean
  data: {
    video_id: string
    video_url: string
    poses: PoseLandmarks[]
    total_frames: number
    duration: number
    extraction_time_ms: number
  }
}

export const extractPosesFromVideo = async (
  token: string,
  request: ExtractPosesRequest
): Promise<ExtractPosesResponse> => {
  const response = await api.post('/api/videos/extract-poses', request, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: 60000, // 60 seconds timeout
  })
  return response.data
}

// For cached version
export const getCachedPoses = async (
  token: string,
  videoId: string,
  segmentStart?: number,
  segmentEnd?: number,
  frameRate?: number
): Promise<ExtractPosesResponse | null> => {
  try {
    const params = new URLSearchParams()
    if (segmentStart !== undefined) params.append('segment_start', segmentStart.toString())
    if (segmentEnd !== undefined) params.append('segment_end', segmentEnd.toString())
    if (frameRate !== undefined) params.append('frame_rate', frameRate.toString())
    
    const response = await api.get(
      `/api/videos/${videoId}/poses?${params.toString()}`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      }
    )
    return response.data
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null // Not cached yet
    }
    throw error
  }
}
```

---

## 🎯 Recommendation

**Start with Option 1 (Backend API)** because:
1. ✅ Fastest to implement (clear API contract)
2. ✅ Best user experience (fast, reliable)
3. ✅ Scalable (can cache for all users)
4. ✅ Handles codec issues server-side
5. ✅ Can optimize/parallelize on server

**Add Option 3 (Hybrid) later** if:
- You need offline support
- API costs become too high
- Privacy concerns arise

---

## 📊 Data Storage Considerations

### **Backend Storage**

**MongoDB Document**:
```json
{
  "_id": "pose_data_123",
  "video_id": "video_456",
  "video_url": "https://s3.../video.mp4",
  "segment_start": 0.0,
  "segment_end": 57.14,
  "frame_rate": 30,
  "poses": [...], // Full array of 1714 frames
  "total_frames": 1714,
  "created_at": "2025-01-15T10:30:00Z",
  "expires_at": "2025-01-22T10:30:00Z"
}
```

**Size**: ~400-800 KB per video segment
**Index**: `{video_id, segment_start, segment_end, frame_rate}`

**Alternative: Separate Collection**
```json
{
  "_id": "pose_frame_123",
  "video_id": "video_456",
  "frame_index": 0,
  "timestamp": 0,
  "landmarks": [...], // 33 keypoints
}
```

**Index**: `{video_id, frame_index}` for fast retrieval

---

## 🔧 Implementation Checklist

### Backend
- [ ] Create `/api/videos/extract-poses` endpoint
- [ ] Implement MediaPipe pose extraction
- [ ] Add MongoDB/Redis caching
- [ ] Add video download from S3
- [ ] Handle codec conversion
- [ ] Add error handling
- [ ] Add progress tracking (optional)

### Frontend
- [ ] Create API client function
- [ ] Update `extractPosesFromNativeVideo` to use API
- [ ] Add loading states
- [ ] Add error handling
- [ ] Add retry logic
- [ ] Add local caching (optional)
- [ ] Add client-side fallback (optional)

---

## 💡 Next Steps

1. **Decide on approach** (Backend API recommended)
2. **Implement backend endpoint** with MediaPipe
3. **Add frontend API integration**
4. **Test with real videos**
5. **Monitor performance and costs**
6. **Add optimizations** (caching, compression, etc.)



