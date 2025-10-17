# Apple Sign-In Xcode Configuration Fix

## 🚨 **Critical Issue Found**

Your Apple Sign-In button is not responding because the **Apple Sign-In capability is likely not enabled for Release builds in Xcode**.

## 🔧 **Step-by-Step Fix**

### **1. Open Xcode Project**
```bash
open ios/Dansync.xcworkspace
```

### **2. Configure Apple Sign-In Capability**

1. **Select your app target** "Dansync" in the project navigator
2. **Go to "Signing & Capabilities" tab**
3. **Click the "+ Capability" button**
4. **Search for "Sign In with Apple"**
5. **Add the capability**

### **3. Verify Configuration for BOTH Debug AND Release**

**CRITICAL**: Make sure the capability is enabled for **Release** configuration:

1. In the "Signing & Capabilities" tab
2. Look for a dropdown that says "Debug" or "Release"
3. **Switch to "Release"** and verify "Sign In with Apple" is still there
4. If it's missing in Release, add it again

### **4. Check Team Settings**

1. Make sure your **Apple Developer Team** is selected
2. Verify the **Bundle Identifier** is `com.shreyansh.imove`
3. Ensure **Automatically manage signing** is enabled

### **5. Verify Entitlements File**

Your `ios/Dansync/Dansync.entitlements` should contain:
```xml
<key>com.apple.developer.applesignin</key>
<array>
    <string>Default</string>
</array>
```

## 🧪 **Test the Fix**

### **1. Clean and Rebuild**
```bash
cd ios
xcodebuild clean -workspace Dansync.xcworkspace -scheme Dansync
```

### **2. Build for Release**
```bash
xcodebuild archive -workspace Dansync.xcworkspace -scheme Dansync -configuration Release
```

### **3. Check Build Logs**
Look for any errors related to Apple Sign-In or entitlements

## 🔍 **Common Issues & Solutions**

### **Issue 1: Capability Missing in Release**
- **Symptom**: Button works in Debug but not Release/TestFlight
- **Solution**: Add Apple Sign-In capability for Release configuration

### **Issue 2: Wrong Team Selected**
- **Symptom**: Build fails or capability not available
- **Solution**: Select correct Apple Developer Team

### **Issue 3: Bundle ID Mismatch**
- **Symptom**: Apple Sign-In not available
- **Solution**: Verify bundle ID matches Apple Developer Console

### **Issue 4: Entitlements Not Applied**
- **Symptom**: Button not functional
- **Solution**: Clean build and rebuild

## 📱 **Apple Developer Console Verification**

1. Go to [Apple Developer Console](https://developer.apple.com/account/)
2. Navigate to **Certificates, Identifiers & Profiles**
3. Select **Identifiers** → Find `com.shreyansh.imove`
4. Verify **Sign In with Apple** capability is enabled
5. Note your **Team ID** for backend configuration

## 🚀 **After Fixing**

1. **Clean build** your project
2. **Archive and upload** to TestFlight
3. **Test Apple Sign-In** on TestFlight
4. **Check device logs** for any remaining errors

## 🔧 **Quick Commands**

```bash
# Clean build
cd ios && xcodebuild clean -workspace Dansync.xcworkspace -scheme Dansync

# Check entitlements
cat ios/Dansync/Dansync.entitlements

# Verify bundle ID
grep -r "PRODUCT_BUNDLE_IDENTIFIER" ios/Dansync.xcodeproj/project.pbxproj
```

The most likely issue is that Apple Sign-In capability is only enabled for Debug builds but not Release builds in Xcode!
