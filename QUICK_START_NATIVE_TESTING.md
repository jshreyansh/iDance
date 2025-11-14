# Quick Start: Native Real-Time Feedback Testing

## What Was Built
Complete hybrid on-device real-time pose feedback system:
- ✅ **Native**: iOS/Android using VisionCamera + MLKit (vision-camera-pose-detector)
- ✅ **Web**: MediaPipe WebAssembly (existing, still working)
- ✅ **Scoring**: DTW algorithm (platform-agnostic)

## Installation Complete
All packages already installed:
```
✅ react-native-vision-camera ^4.7.1
✅ vision-camera-pose-detector 1.1.0
✅ @mediapipe/tasks-vision ^0.10.21
```

## Testing on Mac (iOS)

### Prerequisites
- macOS with Xcode installed
- iPhone 11+ or iPad Pro (camera required, simulator won't work)
- USB cable

### Build Steps
```bash
# 1. Navigate to project
cd /path/to/iDance

# 2. Install iOS pods
cd ios
pod install
cd ..

# 3. Open in Xcode
open ios/iDance.xcworkspace

# 4. In Xcode:
#    - Select your iPhone from device dropdown
#    - Update signing team if needed (Signing & Capabilities)
#    - Build: Cmd + B
#    - Run: Cmd + R
```

### What to Test
1. **Camera Permissions**: Should prompt for camera access on first launch
2. **Camera Preview**: Should show live camera feed
3. **Toggle Button**: "Real-Time" button at bottom (now visible on mobile!)
4. **Pose Detection**: Enable toggle, should see score overlay
5. **FPS**: Check console logs for frame rate (target 30 FPS)

### Expected Console Logs
```
🚀 Initializing on-device real-time feedback...
✅ Native pose detection ready with VisionCamera + MLKit
📸 Frame: 1920 x 1080
🎯 Pose detected: 33 landmarks
✅ On-device feedback initialized successfully
```

## Testing on Android

### Prerequisites
- Android Studio installed
- Android device (camera required) or emulator with camera support
- USB debugging enabled

### Build Steps
```bash
# 1. Navigate to project
cd /path/to/iDance

# 2. Open in Android Studio
# File → Open → select iDance/android/

# 3. Wait for Gradle sync (may take 5-10 minutes first time)

# 4. In Android Studio:
#    - Select your device from dropdown
#    - Build: Build → Make Project
#    - Run: Run → Run 'app'
```

### What to Test
Same as iOS (see above)

## Testing on Web (Baseline)

Verify web version still works before testing native:

```bash
cd /path/to/iDance
npm start
# Press 'w' for web
# Browser should open at http://localhost:19006
```

**Test**: Enable "Real-Time" toggle, should see score updates

## Troubleshooting

### iOS Issues

#### "Cannot find module 'vision-camera-pose-detector'"
```bash
cd ios
pod install
cd ..
# Clean build in Xcode: Product → Clean Build Folder
```

#### Camera Permission Denied
- Go to Settings → iDance → Camera → Enable
- Relaunch app

#### Build Fails
```bash
# Try cleaning everything
cd ios
rm -rf Pods Podfile.lock
pod install
cd ..
```

### Android Issues

#### Gradle Sync Failed
```bash
cd android
./gradlew clean
cd ..
```

#### Camera Not Working
- Check AndroidManifest.xml has camera permissions
- Enable camera in emulator settings (if using emulator)

## Performance Benchmarks

### Target Metrics
- **FPS**: 30 (pose detection + scoring)
- **Latency**: < 100ms (detection to UI update)
- **Battery**: < 25% drain per 5 minutes
- **Memory**: < 200MB app memory

### How to Measure

**iOS (Xcode Instruments)**:
```bash
# 1. Build in Release mode
# 2. Product → Profile
# 3. Select "Time Profiler"
# 4. Record while using real-time feedback
# 5. Check FPS in console logs
```

**Android (Android Studio Profiler)**:
```bash
# 1. Run app in Debug mode
# 2. View → Tool Windows → Profiler
# 3. Select CPU/Memory
# 4. Enable real-time feedback
# 5. Monitor CPU usage
```

## What's Still TODO

### Critical (Blocks Full Functionality)
1. **Native Video Recording**: VisionCamera recording API not integrated
   - Location: `ChallengeRecordingScreen.tsx:430`
   - Impact: Can't save recordings on native
   - Workaround: Test feedback only, don't submit

2. **Reference Video on Native**: Demo video not loaded for comparison
   - Location: `ChallengeRecordingScreen.tsx:156`
   - Impact: Scoring may be less accurate
   - Workaround: Test with web version first

### Nice to Have
1. Error messages for native-specific issues
2. Battery usage optimization
3. FPS auto-adjustment based on device

## Quick Validation Checklist

Before building on device:
- [x] `npm install` completed
- [x] No TypeScript errors: `npx tsc --noEmit`
- [x] Web version works: `npm start` → press 'w'
- [ ] iOS pods installed: `cd ios && pod install`
- [ ] Android Gradle synced: Open in Android Studio

After building on device:
- [ ] App launches without crash
- [ ] Camera permissions granted
- [ ] Camera preview visible
- [ ] Real-Time toggle button visible
- [ ] Score overlay appears when enabled
- [ ] FPS > 15 (check console logs)
- [ ] No excessive battery drain

## Getting Help

### Check Logs
**iOS**:
```bash
npx react-native log-ios
```

**Android**:
```bash
npx react-native log-android
# or
adb logcat | grep ReactNative
```

### Common Log Patterns
✅ **Success**: `✅ Native pose detection ready`  
❌ **Failure**: `❌ Failed to initialize on-device feedback`  
⚠️ **Warning**: `⚠️ Native recording stop not yet implemented`

### File Locations for Issues
- Camera rendering: `app/screens/ChallengeRecordingScreen.tsx` (lines 1125-1147)
- Pose detection: `app/services/nativePoseDetection.ts`
- Frame processor: `app/components/NativeCamera.tsx`
- Permissions: `ChallengeRecordingScreen.tsx` (lines 179-233)

## Next Steps After Successful Test

1. **Fix TODOs**: Implement native recording and reference video
2. **Optimize**: Profile and improve FPS if needed
3. **Polish**: Better error messages and loading states
4. **Analytics**: Track feature usage
5. **Production**: Submit to App Store / Play Store

---

**Ready to Build?** Start with iOS on Mac → Follow "Build Steps" above

**Questions?** Check `NATIVE_REALTIME_FEEDBACK_IMPLEMENTATION.md` for full details
