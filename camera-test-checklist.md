# 📱 Camera Functionality Test Checklist for TestFlight

## 🎯 **Pre-Deployment Checklist**

### **✅ Configuration Verification**
- [x] **iOS Info.plist**: Camera and microphone permissions configured
- [x] **app.json**: Expo Camera plugin with proper permission messages
- [x] **app.config.ts**: No additional camera config needed
- [x] **Error Handling**: Improved user guidance and error messages
- [x] **Manual Permission Button**: Added for better user experience

### **🔧 Build Configuration**
- [ ] **EAS Build**: Ensure camera permissions are included in build
- [ ] **TestFlight**: Upload build with camera functionality
- [ ] **Device Testing**: Test on physical iOS devices only

## 📋 **TestFlight Testing Steps**

### **1. Initial App Launch**
- [ ] Open app on physical iOS device
- [ ] Navigate to VideoReelScreen
- [ ] Tap on any video to enter recording mode
- [ ] Verify camera permission request appears

### **2. Permission Flow Testing**
- [ ] **First Time**: Should see permission request popup
- [ ] **Allow Permissions**: Tap "Allow" in iOS permission dialog
- [ ] **Verify**: Camera preview should appear
- [ ] **Deny Permissions**: Test what happens when user denies
- [ ] **Manual Request**: Test "Request Camera Permission" button

### **3. Camera Functionality**
- [ ] **Camera Preview**: Front camera should show user's face
- [ ] **Recording**: Tap "Start Recording" button
- [ ] **Countdown**: Should show 3-2-1 countdown
- [ ] **Recording State**: Should show recording progress
- [ ] **Stop Recording**: Should stop and show review screen

### **4. Error Scenarios**
- [ ] **No Camera**: Test on device without front camera
- [ ] **Permission Denied**: Test with permissions disabled
- [ ] **App Backgrounded**: Test camera behavior when app goes to background
- [ ] **Memory Issues**: Test with low memory conditions

## 🐛 **Common Issues & Solutions**

### **Issue: "Front Device: Not found"**
**Possible Causes:**
- Vision Camera library not properly linked
- Device doesn't support Vision Camera
- TestFlight build missing camera modules

**Solutions:**
- App should fallback to Expo Camera automatically
- Check if Expo Camera permissions work
- Verify device has front camera

### **Issue: "Camera permissions required"**
**Possible Causes:**
- User denied permissions
- Permissions not properly configured
- iOS Settings blocking camera access

**Solutions:**
- Use "Request Camera Permission" button
- Guide user to iOS Settings > Privacy > Camera
- Check if app has camera permission in Settings

### **Issue: "Camera module not available"**
**Possible Causes:**
- Running on simulator
- Build missing camera modules
- Device compatibility issues

**Solutions:**
- Test only on physical devices
- Rebuild with proper camera modules
- Check device compatibility

## 📊 **Expected Behavior**

### **✅ Success Flow:**
1. User opens VideoReelScreen
2. Taps video to record
3. Camera permission request appears
4. User allows permissions
5. Camera preview shows
6. User can start recording
7. Recording works properly

### **❌ Failure Flow:**
1. User opens VideoReelScreen
2. Taps video to record
3. Camera permission denied or not available
4. Error message shows with guidance
5. "Request Camera Permission" button available
6. User can retry permission request

## 🔍 **Debug Information**

The app shows debug info in development mode:
- Device Type: Physical Device / Emulator
- Vision Camera Permission: Yes/No
- Expo Camera Permission: Yes/No
- Front Device: Available/Not found
- Use Vision Camera: Yes/No

## 📱 **TestFlight Specific Notes**

1. **First Launch**: Permissions should be requested automatically
2. **Settings**: Users can manage permissions in iOS Settings
3. **Reset**: Users can reset permissions by deleting and reinstalling app
4. **Physical Device**: Camera only works on physical devices, not simulators

## 🚀 **Deployment Commands**

```bash
# Build for TestFlight
eas build --platform ios --profile production

# Submit to TestFlight
eas submit --platform ios --latest
```

## 📞 **Support Information**

If users report camera issues:
1. Ask them to check iOS Settings > Privacy > Camera
2. Verify they're using a physical device
3. Ask them to try the "Request Camera Permission" button
4. Check if they denied permissions initially
5. Guide them to reset app permissions if needed

