# 3D Avatar Interactive Practice — Plan & Research

## Concept

Replace the video player in `VideoReelScreen` with an interactive 3D playground featuring a predefined DanceBuddy avatar. The avatar is animated frame-by-frame using the pose keypoints already extracted by the backend (MediaPipe BlazePose 33 keypoints). The user can rotate, zoom, and view the avatar from any angle while all existing learning tools (Learn, Record, AI Record, Rhythm Drill, scrubber, loop, trim) remain fully functional on top.

---

## Current System (What Already Exists)

### Pose Data Flow
```
User taps "AI Record"
  → extractPosesFromNativeVideo(videoUrl)           [nativeVideoPoseExtraction.ts]
  → POST /api/videos/extract-poses                  [backend: ai/router.py]
  → Backend: download video → MediaPipe BlazePose → 33 keypoints per frame
  → Cached in MongoDB by video_url (instant on repeat)
  → Returned as PoseLandmarks[] stored in extractedPoses state
```

### Pose Format (already 3D)
```typescript
interface PoseKeypoint {
  x: number          // normalised 0-1
  y: number          // normalised 0-1
  z: number          // depth — currently unused, this drives the 3D character
  visibility: number // confidence 0-1
}

interface PoseLandmarks {
  landmarks: PoseKeypoint[]  // 33 keypoints (MediaPipe BlazePose GHUM)
  timestamp: number          // milliseconds
}
```

**Key insight:** The z coordinate (depth) is already in every frame but is completely unused today. This is what makes the 3D avatar possible without any backend changes.

### Relevant Files
| File | Role |
|------|------|
| `app/screens/VideoReelScreen.tsx` | Main screen — swap video → 3D here |
| `app/utils/nativeVideoPoseExtraction.ts` | Calls backend, returns `PoseLandmarks[]` |
| `app/infra/api/endpoints/video.api.ts` | `extractPosesFromVideo` → `POST /api/videos/extract-poses` |
| `app/components/AIRecordingOverlay.tsx` | Uses extracted poses for real-time scoring |
| `app/components/SkeletonOverlay.tsx` | Current 2D bone visualisation (16 connections, View-based) |
| `app/services/poseDetection.ts` | `PoseLandmarks` / `PoseKeypoint` types |

---

## What Changes vs What Stays the Same

### Replaced
- `<Video />` component → `<DanceBuddy3DPlayground />` when 3D mode is toggled

### Stays exactly the same
- Learn button + steps list panel
- Record button
- AI Record button (still uses same `extractedPoses` state)
- Rhythm Drill button
- Bottom scrubber / timeline
- Loop mode, Trim mode, Speed controls
- Mirror mode (flips avatar X axis)
- Like, More options, all other UI

### New additions
- 3D toggle button in top-right toolbar (disabled until poses are extracted)
- Orbit / zoom gesture controls on the playground
- 4 angle preset buttons: Front · Side · Back · Top

---

## Technology Stack

### Rendering
| Library | Purpose | Notes |
|---------|---------|-------|
| `three` | Three.js core | Industry standard 3D |
| `expo-three` | Bridges Three.js → expo-gl | expo-gl already installed |
| `expo-three-orbit-controls` | Orbit/zoom gestures for RN | Built for expo-three specifically |

**Why not Babylon.js:** Heavier, smaller community for this use case.  
**Why not @react-three/fiber:** R3F on React Native has known issues; expo-three direct is more stable on iOS.  
**Why not raw WebGL:** 3–4× more dev time, no ecosystem for retargeting.

### Avatar Format
**GLB with Mixamo skeleton** (`mixamorig:*` bone names)

- Mixamo is the industry standard for dance/game characters
- Well-documented mapping between MediaPipe 33 keypoints and Mixamo bones
- Three.js handles Mixamo GLB natively
- Thousands of Mixamo dance animations available for testing/fallback
- Simpler than VRM (no `three-vrm` dependency needed)
- Avatar must be in **T-pose** (arms straight out at 90°)

**Asset location:** `assets/avatars/dancebuddy.glb` (~2–5MB, bundled in app)

### Pose Retargeting
**Rotation-based retargeting** (how motion capture works in games — NOT IK)

```
For each bone (e.g. Left Upper Arm = shoulder → elbow):
  1. Get positions of MediaPipe keypoints defining that bone
     e.g. keypoint[11] (left shoulder), keypoint[13] (left elbow)
  2. Compute direction vector: elbow.pos - shoulder.pos
  3. Compute quaternion rotating bone's T-pose rest direction
     to match the target direction
  4. Apply quaternion to the Three.js bone
```

**Why not Kalidokit:** Deprecated (last updated 2021, officially discontinued).  
**Why quaternions not Euler:** Avoids gimbal lock — critical for dance moves.

#### MediaPipe → Mixamo Bone Mapping (19 bones driven)

| Mixamo Bone | MediaPipe Keypoints |
|-------------|---------------------|
| Hips (root position) | midpoint of 23 + 24 |
| Spine | hip midpoint → shoulder midpoint |
| LeftUpperArm | 11 → 13 |
| LeftForeArm | 13 → 15 |
| LeftHand | 15 (wrist position) |
| RightUpperArm | 12 → 14 |
| RightForeArm | 14 → 16 |
| RightHand | 16 (wrist position) |
| LeftUpLeg | 23 → 25 |
| LeftLeg | 25 → 27 |
| LeftFoot | 27 → 29 |
| RightUpLeg | 24 → 26 |
| RightLeg | 26 → 28 |
| RightFoot | 28 → 30 |
| Head | keypoint 0 (nose) relative to shoulder midpoint |
| Neck | shoulder midpoint → nose |

**Smoothing:** Apply Exponential Moving Average (EMA, α=0.5) on each keypoint before retargeting to reduce jitter. Raw MediaPipe data is noisy, especially on the z axis.

---

## The Playground Component

### `DanceBuddy3DPlayground.tsx`

```
┌──────────────────────────────────┐
│  [Front] [Side] [Back] [Top]     │  ← angle preset buttons
│                                  │
│                                  │
│       DanceBuddy avatar          │  ← expo-gl GLView full width/height
│    (animated by pose frames)     │
│                                  │
│    subtle floor grid             │
│    2 soft rim lights             │
└──────────────────────────────────┘
```

### Gesture Controls
| Gesture | Action |
|---------|--------|
| 1-finger drag | Orbit (rotate around avatar on Y + X axis) |
| Pinch | Zoom in/out (camera distance) |
| Double tap | Reset to default 3/4 front view |
| Preset buttons | Snap to Front / Right side / Back / Top-down |

### Camera
- **Default angle:** 3/4 front-left, slightly above eye level (best for dance viewing — used by Just Dance, Beat Saber)
- **Limits:** Can't go below floor, vertical orbit clamped ±75°
- **Damping:** Smooth inertia on orbit release

### Playback (driven by existing VideoReelScreen state)
| State | Effect on 3D |
|-------|-------------|
| `currentTime` | Maps to pose frame at that timestamp (binary search) |
| `pausedByUser` | Pauses pose animation |
| `playbackSpeed` | Scales frame advancement speed |
| `isLooping` + `loopStartTime/End` | Loops pose animation in trim range |
| `isMirrored` | Flips avatar X scale |

---

## VideoReelScreen Integration

### New State
```typescript
const [show3DPlayground, setShow3DPlayground] = useState(false)
```

### Toggle Button
- Sits in top-right toolbar next to mute/mirror buttons
- **Disabled + tooltip** when `extractedPoses === null`: "Tap AI Record first"
- **Auto-triggers pose extraction** if tapped when poses not yet extracted, then opens 3D
- Active/glowing indicator when poses are available

### Render Swap
```typescript
{show3DPlayground && extractedPoses
  ? <DanceBuddy3DPlayground
      poses={extractedPoses}
      currentTime={currentTime}
      isPlaying={!pausedByUser}
      playbackSpeed={playbackSpeed}
      isLooping={isLooping}
      loopStart={loopStartTime}
      loopEnd={loopEndTime}
      isMirrored={isMirrored}
    />
  : <Video ... />
}
```

---

## New Files to Create

```
app/
  components/
    DanceBuddy3DPlayground.tsx      ← main 3D component
  hooks/
    usePoseRetargeting.ts           ← keypoint → bone rotation logic
    use3DPlayback.ts                ← frame seeking by timestamp
assets/
  avatars/
    dancebuddy.glb                  ← predefined avatar (T-pose, Mixamo skeleton)
```

---

## New Dependencies

```json
"three": "^0.170.0",
"expo-three": "^8.0.0",
"expo-three-orbit-controls": "^1.0.0"
```

No backend changes required.

---

## Backend — No Changes Needed

The existing `/api/videos/extract-poses` endpoint already:
- Returns 33 keypoints per frame including z (depth)
- Caches by `video_url` in MongoDB (instant on repeat)
- Handles segmentation (`start_time`, `end_time`)

**Optional future enhancement:** Pre-extract poses when a video becomes active in the feed (background prefetch) so 3D mode is instant without waiting. Not needed for v1.

---

## Known Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| expo-gl uses deprecated OpenGL on iOS (deprecated since iOS 12) | Apple hasn't enforced it yet; monitor Expo roadmap; `react-native-filament` exists as Metal-based fallback |
| Simulator doesn't support expo-gl reliably | Add fallback: show 2D `SkeletonOverlay` on simulator/web |
| Pose jitter looks bad on avatar (especially z axis) | EMA smoothing (α=0.5) + Kalman filter on z specifically if needed |
| GLB file size increases app bundle | Compress with `gltf-pack`, target <3MB |
| Gimbal lock on extreme dance poses | Use quaternion SLERP, never Euler angles |
| Avatar T-pose calibration mismatch | Ensure GLB is strict T-pose; store reference rest directions per bone at load time |

---

## Open Questions (To Decide Before Building)

1. **Do we have a DanceBuddy GLB already?** (`avatar_3d` service exists in backend — is there an existing asset?)
2. **Should tapping "3D" auto-trigger pose extraction** if not done yet, or require AI Record first?
3. **Mixamo skeleton confirmed?** (Recommended — vs VRM which needs `three-vrm` library)
4. **Prefetch poses** when video becomes active in feed? (Keep on-demand for v1 to avoid EC2 memory pressure)
