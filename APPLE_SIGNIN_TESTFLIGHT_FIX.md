# Apple Sign-In TestFlight Fix Guide

## Problem Analysis
Your Apple Sign-In works in development and cable builds but fails on TestFlight. This is a common issue with several potential causes.

## Root Causes Identified

1. **Backend Configuration**: Your backend at `movesai.club` may not be properly configured for Apple Sign-In in production
2. **Environment Variables**: Missing production-specific Apple Developer credentials
3. **Bundle ID Consistency**: Need to verify Apple Developer Console configuration
4. **API Endpoint Configuration**: Backend may need different configuration for production

## Fixes Implemented

### 1. Enhanced Error Handling & Logging ✅
- Added comprehensive error logging for TestFlight debugging
- Enhanced nonce generation for better security
- Added environment-specific logging

### 2. Configuration Management ✅
- Created `app/config/appleAuth.config.ts` for environment-specific settings
- Added validation for Apple Sign-In configuration
- Created debugging utilities in `app/utils/appleAuthDebugger.ts`

### 3. Better Debugging ✅
- Added comprehensive debug logging
- Created availability testing utilities
- Enhanced error messages for better troubleshooting

## Backend Configuration Steps (CRITICAL)

### Step 1: Verify Apple Developer Console
1. Go to [Apple Developer Console](https://developer.apple.com/account/)
2. Navigate to **Certificates, Identifiers & Profiles**
3. Select **Identifiers** → Find your app ID: `com.shreyansh.imove`
4. Ensure **Sign In with Apple** capability is enabled
5. Note your **Team ID** (you'll need this)

### Step 2: Configure Backend for Production
Your backend at `https://movesai.club` needs to:

1. **Verify Apple ID Tokens** using your production bundle ID
2. **Use correct Apple Team ID** and **Key ID** for production
3. **Handle the correct audience** in JWT validation

#### Backend Configuration Checklist:
```python
# Your FastAPI backend should have:
APPLE_TEAM_ID = "YOUR_TEAM_ID"  # From Apple Developer Console
APPLE_KEY_ID = "YOUR_KEY_ID"    # From Apple Developer Console
APPLE_BUNDLE_ID = "com.shreyansh.imove"
APPLE_CLIENT_ID = "com.shreyansh.imove"  # Same as bundle ID for native apps

# JWT verification should include:
# - issuer: https://appleid.apple.com
# - audience: com.shreyansh.imove
# - algorithm: RS256
```

### Step 3: Environment Variables
Create these environment variables for your production backend:

```bash
# Add to your production environment
EXPO_PUBLIC_APPLE_TEAM_ID=YOUR_TEAM_ID
EXPO_PUBLIC_APPLE_KEY_ID=YOUR_KEY_ID
```

### Step 4: Test Backend Configuration
Add this test endpoint to your FastAPI backend:

```python
@app.get("/auth/apple/test")
async def test_apple_config():
    return {
        "bundle_id": "com.shreyansh.imove",
        "team_id": APPLE_TEAM_ID,
        "key_id": APPLE_KEY_ID,
        "environment": "production"
    }
```

## Testing Steps

### 1. Test Backend Configuration
```bash
curl https://movesai.club/auth/apple/test
```

### 2. Test with TestFlight Build
1. Build and deploy to TestFlight
2. Check device logs for Apple Sign-In debug information
3. Look for the debug logs that start with `🍎`

### 3. Debug Information
The enhanced logging will show:
- Current environment (Development/Production)
- API URL being used
- Bundle ID configuration
- Configuration validation results
- Detailed error information

## Common TestFlight Issues & Solutions

### Issue 1: "Invalid Response from Apple"
**Solution**: Verify bundle ID matches exactly in Apple Developer Console

### Issue 2: "Backend Authentication Error 401"
**Solution**: Check backend JWT verification configuration

### Issue 3: "Apple Sign-In Not Supported"
**Solution**: Ensure Apple Sign-In capability is enabled for Release builds in Xcode

### Issue 4: "Configuration Error"
**Solution**: Set environment variables for production

## Xcode Configuration Verification

### 1. Check Signing & Capabilities
1. Open `ios/Dansync.xcworkspace` in Xcode
2. Select your app target
3. Go to **Signing & Capabilities**
4. Ensure **Sign In with Apple** is listed for **Release** configuration
5. Verify **Team** is set correctly

### 2. Check Entitlements File
Your `ios/Dansync/Dansync.entitlements` should contain:
```xml
<key>com.apple.developer.applesignin</key>
<array>
    <string>Default</string>
</array>
```

## Next Steps

1. **Verify Apple Developer Console** configuration
2. **Configure your backend** with correct production settings
3. **Set environment variables** for production
4. **Test the backend** configuration endpoint
5. **Build and test** on TestFlight
6. **Check device logs** for debug information

## Debug Commands

To check your current configuration:
```bash
# Check bundle ID consistency
grep -r "com.shreyansh.imove" ios/

# Check entitlements
cat ios/Dansync/Dansync.entitlements

# Check API configuration
grep -A 5 -B 5 "IS_LIVE" app/infra/api/api.ts
```

## Support

If issues persist after following this guide:
1. Check device logs for `🍎` prefixed debug messages
2. Verify backend logs for Apple Sign-In requests
3. Test with a fresh Apple ID on the device
4. Contact Apple Developer Support if needed

The enhanced logging will provide detailed information to help diagnose any remaining issues.
