# 🔔 Notification Testing Guide - iPhone on Windows

## 📋 Table of Contents
1. [Expo Push Notifications - How It Works](#expo-push-notifications)
2. [Frontend Changes Done](#frontend-changes)
3. [Testing on iPhone (Windows + iPhone)](#testing-on-iphone)
4. [Step-by-Step Testing Guide](#step-by-step-guide)
5. [Troubleshooting](#troubleshooting)

---

## 🚀 Expo Push Notifications - How It Works

### **Does Expo Handle APNs/FCM Automatically?**

✅ **YES! Expo handles everything in development mode.**

```
┌─────────────────────────────────────────────────────────┐
│ YOUR APP (iPhone running Expo Go)                      │
│ ↓ Gets Expo Push Token automatically                   │
│ ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]              │
└────────────────────┬────────────────────────────────────┘
                     │
                     ↓ Backend sends notification to Expo
┌─────────────────────────────────────────────────────────┐
│ EXPO PUSH SERVICE (FREE - No Setup Needed!)            │
│ • Already has Apple APNs certificates ✅                │
│ • Already has Google FCM keys ✅                        │
│ • Routes to correct platform automatically ✅           │
│ • 100,000 notifications/month FREE ✅                   │
│ • NO configuration, NO payment needed ✅                │
└────────────────────┬────────────────────────────────────┘
                     │
        ┌────────────┴────────────┐
        │                         │
        ↓                         ↓
┌────────────────┐        ┌────────────────┐
│  Apple APNs    │        │  Google FCM    │
│  (iOS devices) │        │ (Android)      │
└────────────────┘        └────────────────┘
        │                         │
        ↓                         ↓
   Your iPhone              Android Device
```

### **What You Need vs What You DON'T Need:**

| Component | Development (Testing) | Production (App Store) |
|-----------|----------------------|------------------------|
| Expo Go app | ✅ Required (free) | ❌ Not needed |
| APNs Certificate | ❌ NOT needed | ✅ Required |
| FCM Key | ❌ NOT needed | ✅ Required |
| Apple Developer Account | ❌ NOT needed ($0) | ✅ Required ($99/year) |
| Backend setup | ✅ Already done | ✅ Already done |
| Payment to Expo | ❌ FREE (100k/month) | ❌ FREE (100k/month) |

---

## ✅ Frontend Changes Done

### **1. NotificationProvider Added to app.tsx**

```tsx
// Added import
import { NotificationProvider } from "./context/NotificationContext"

// Added wrapper component
const NotificationProviderWrapper = ({ children }) => {
  const { authToken, isAuthenticated } = useAuth()
  
  return (
    <NotificationProvider authToken={authToken} isAuthenticated={isAuthenticated}>
      {children}
    </NotificationProvider>
  )
}

// Updated provider hierarchy
<AuthProvider>
  <NotificationProviderWrapper>  {/* ← NEW! */}
    <VapiProvider>
      {/* rest of app */}
    </VapiProvider>
  </NotificationProviderWrapper>
</AuthProvider>
```

### **2. What This Does:**

✅ **Automatically initializes notifications when user logs in**
- Gets Expo Push Token from device
- Registers token with backend
- Sets up notification listeners
- Loads notification history

✅ **Provides global notification state**
- Access via `useNotifications()` hook anywhere in app
- `notifications` - Array of notifications
- `unreadCount` - Badge count
- `expoPushToken` - Device token
- `markAsRead()`, `deleteNotification()`, etc.

---

## 📱 Testing on iPhone (Windows + iPhone Setup)

### **Requirements:**
- ✅ Windows PC (you have this)
- ✅ iPhone (you have this)
- ✅ Same WiFi network (both devices)
- ✅ Expo Go app (free from App Store)

### **Why This Works:**
Expo uses **local network tunneling** - your Windows PC runs the dev server, iPhone connects to it over WiFi. No cables, no Xcode, no Mac needed! 🎉

---

## 🎯 Step-by-Step Testing Guide

### **Part 1: Setup (One-time)**

#### **Step 1: Install Expo Go on iPhone**

1. Open **App Store** on your iPhone
2. Search for **"Expo Go"**
3. Install the app (it's free)
4. Open Expo Go app (don't do anything yet)

#### **Step 2: Ensure Same WiFi**

1. **iPhone:** Settings → WiFi → Connect to your WiFi
2. **Windows PC:** Ensure connected to same WiFi
3. **Important:** Disable any VPN or proxy on both devices

#### **Step 3: Get Backend Running**

Open PowerShell in backend folder:

```powershell
# Navigate to backend
cd c:\dance\idance-backend

# Activate Python environment
.\dance_env\Scripts\Activate.ps1

# Run backend
python api/main.py

# You should see:
# INFO:     Uvicorn running on http://0.0.0.0:8000
```

**Keep this terminal running!**

#### **Step 4: Start Frontend with Tunnel**

Open NEW PowerShell in frontend folder:

```powershell
# Navigate to frontend
cd c:\dance\iDance

# Start Expo with tunnel (allows iPhone to connect)
npx expo start --tunnel

# Alternative if tunnel doesn't work:
npx expo start --lan
```

**You'll see:**
```
› Metro waiting on exp://192.168.x.x:8081
› Scan the QR code above with Expo Go (Android) or the Camera app (iOS)
```

### **Part 2: Testing (Every Time)**

#### **Step 5: Open App on iPhone**

**Option A: Scan QR Code (Recommended)**
1. Open **Camera app** on iPhone
2. Point at QR code in terminal
3. Tap the notification that appears
4. App will open in Expo Go

**Option B: Manual Entry in Expo Go**
1. Open **Expo Go** app
2. Tap "Enter URL manually"
3. Type the URL from terminal (exp://192.168.x.x:8081)

#### **Step 6: Login to App**

1. App opens on iPhone
2. Login with your account
3. **Watch the terminal** - you should see:

```
🔔 Initializing notifications...
📱 Expo Push Token: ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]
✅ Token registered with backend
✅ Notifications initialized
```

#### **Step 7: Get User ID**

**Check terminal logs or MongoDB:**

```powershell
# In backend terminal, you should see the user_id in logs
# OR check MongoDB:
mongosh
use idance_development
db.users.find({ email: "your-email@example.com" }, { _id: 1 })
```

Copy the user ID (e.g., `507f1f77bcf86cd799439011`)

#### **Step 8: Send Test Notification**

**Option A: Using API Docs**

1. Open browser: http://localhost:8000/docs
2. Find `/api/notifications/test` endpoint
3. Click "Try it out"
4. Enter:
   ```json
   {
     "user_id": "507f1f77bcf86cd799439011",
     "title": "🎉 Test Notification",
     "body": "If you see this on your iPhone, it works!",
     "type": "system"
   }
   ```
5. Click "Execute"

**Option B: Using PowerShell**

```powershell
# Create a test notification
curl -X POST "http://localhost:8000/api/notifications/test" `
  -H "Content-Type: application/json" `
  -d '{
    "user_id": "507f1f77bcf86cd799439011",
    "title": "🎉 Test Notification",
    "body": "Hello from Windows!",
    "type": "system"
  }'
```

**Option C: Using Python Script**

```python
# In backend folder: python scripts/send_test_notification.py
import requests

response = requests.post(
    "http://localhost:8000/api/notifications/test",
    json={
        "user_id": "507f1f77bcf86cd799439011",  # Replace with your user_id
        "title": "🎉 Test Notification",
        "body": "Testing from Python!",
        "type": "system",
        "data": {
            "deep_link": "idance://profile/123"
        }
    }
)

print(response.json())
```

#### **Step 9: Verify on iPhone**

**You should see:**
1. **Notification appears** on lock screen / banner
2. **Sound plays** (if phone not on silent)
3. **Badge appears** on Expo Go icon
4. **Tap notification** → Opens app

**In app:**
- Notification should appear in history
- Unread count increments
- Badge updates

---

## 🧪 Testing Different Scenarios

### **1. Test While App is Closed**

```bash
1. Close app completely (swipe up from app switcher)
2. Send test notification
3. ✅ Should appear as push notification
4. Tap notification → App opens
```

### **2. Test While App is Open**

```bash
1. Keep app open
2. Send test notification
3. ✅ Should see in-app notification
4. ✅ History updates automatically
```

### **3. Test Different Notification Types**

```json
// Like notification
{
  "user_id": "YOUR_USER_ID",
  "title": "New Like",
  "body": "John liked your dance",
  "type": "like"
}

// Follow notification
{
  "user_id": "YOUR_USER_ID",
  "title": "New Follower",
  "body": "Jane started following you",
  "type": "follow_request"
}

// Challenge notification
{
  "user_id": "YOUR_USER_ID",
  "title": "Challenge Result",
  "body": "You ranked #1 in Hip Hop Challenge!",
  "type": "challenge_result",
  "data": {
    "challenge_id": "123",
    "rank": 1
  }
}
```

### **4. Test Deep Links**

```json
{
  "user_id": "YOUR_USER_ID",
  "title": "Check out this profile",
  "body": "Tap to view user profile",
  "type": "system",
  "data": {
    "deep_link": "idance://profile/user123"
  }
}
```

**Tap notification → App opens and console logs:**
```
🔗 Handling deep link: idance://profile/user123
```

---

## 🐛 Troubleshooting

### **Issue: QR Code Not Scanning**

**Solution:**
```powershell
# Use tunnel mode for better connectivity
npx expo start --tunnel

# If that fails, try LAN mode
npx expo start --lan

# Get your Windows IP address
ipconfig
# Look for "IPv4 Address" (e.g., 192.168.1.100)

# Manually enter in Expo Go:
exp://192.168.1.100:8081
```

### **Issue: "Network response timed out"**

**Causes:**
- Different WiFi networks
- Firewall blocking port 8081
- VPN enabled

**Solution:**
```powershell
# 1. Check Windows Firewall
Windows Security → Firewall → Allow an app
Find "Node.js" → Allow Private + Public

# 2. Disable VPN on both devices

# 3. Use tunnel mode (bypasses local network)
npx expo start --tunnel
```

### **Issue: Notification Not Appearing on iPhone**

**Checklist:**
```bash
✅ App is logged in (check terminal logs)
✅ Expo Push Token registered (check backend logs)
✅ Backend returned success (check API response)
✅ iPhone has notifications enabled
   Settings → Notifications → Expo Go → Allow Notifications
✅ iPhone is not on Do Not Disturb
```

**Debug:**
```python
# Check if token was registered
mongosh
use idance_development
db.device_tokens.find({ user_id: ObjectId("YOUR_USER_ID") })

# Should show:
# {
#   _id: ObjectId("..."),
#   user_id: ObjectId("..."),
#   token: "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]",
#   device_type: "ios",
#   enabled: true
# }
```

### **Issue: Token Not Registering**

**Check app logs:**
```
🔔 Initializing notifications...
❌ Error: Network request failed
```

**Solution:**
```typescript
// Check API_BASE_URL in frontend
// iDance/app/infra/api/api.ts

// For local testing, ensure it points to your PC's IP:
const API_BASE_URL = __DEV__ 
  ? "http://192.168.1.100:8000"  // ← Your Windows PC IP
  : "https://movesai.club"
```

**Get your IP:**
```powershell
ipconfig
# Look for "IPv4 Address" under your WiFi adapter
```

### **Issue: Backend Not Reachable from iPhone**

**Test backend connectivity:**

```powershell
# On iPhone, open Safari and visit:
http://192.168.1.100:8000/docs

# Should show FastAPI Swagger docs
# If not, backend is not accessible from iPhone
```

**Solution:**
```powershell
# 1. Ensure backend binds to 0.0.0.0 (not 127.0.0.1)
# In api/main.py or when running:
python api/main.py  # Should show: 0.0.0.0:8000

# 2. Check Windows Firewall
# Allow Python through firewall

# 3. Update frontend API URL
# In app/infra/api/api.ts, update IS_LIVE check
```

---

## 📊 Verification Checklist

### **Backend Verification:**

```bash
✅ Backend running on http://0.0.0.0:8000
✅ API docs accessible: http://localhost:8000/docs
✅ MongoDB connected (check startup logs)
✅ Notification indexes created (check setup_notification_indexes.py)
```

### **Frontend Verification:**

```bash
✅ Expo server running (npx expo start)
✅ App opens on iPhone via Expo Go
✅ User can login
✅ Console shows "Notifications initialized"
✅ Expo Push Token appears in logs
```

### **Database Verification:**

```javascript
// MongoDB shell
use idance_development

// Check token registered
db.device_tokens.find().pretty()

// Check notifications sent
db.notifications.find().sort({ created_at: -1 }).limit(5).pretty()

// Check preferences
db.notification_preferences.find().pretty()
```

### **Notification Verification:**

```bash
✅ Notification appears on lock screen
✅ Sound plays (if phone not muted)
✅ Badge shows on Expo Go icon
✅ Tapping notification opens app
✅ Notification appears in history
✅ Unread count updates
```

---

## 🎉 Success Criteria

You know it's working when:

1. **iPhone shows notification banner** 📱
2. **Sound plays** 🔔
3. **Badge appears on Expo Go icon** (number shows)
4. **Tapping notification opens app**
5. **App logs show:** "Notification tapped: ..."
6. **History screen shows notification**
7. **Unread count updates**

---

## 🚀 Next Steps After Testing

### **1. Test Real User Flows**

Instead of `/api/notifications/test`, trigger notifications from real actions:

```python
# In your existing services (follow, like, challenge)
from services.notification.triggers import (
    send_like_notification,
    send_follow_request_notification,
    send_challenge_result_notification
)

# When user likes a post
await send_like_notification(
    liker_id=current_user_id,
    post_owner_id=post.owner_id,
    post_id=post_id
)

# When user follows someone
await send_follow_request_notification(
    follower_id=current_user_id,
    following_id=target_user_id
)
```

### **2. Build Notification UI Screens**

Create screens for:
- **Notification History** - List of all notifications
- **Notification Settings** - Enable/disable by type, quiet hours
- **Badge Management** - Clear unread count

### **3. Handle Deep Links**

Update `handleDeepLink` in `NotificationContext.tsx`:

```typescript
const handleDeepLink = (deepLink: string) => {
  // idance://profile/user123
  if (deepLink.startsWith('idance://profile/')) {
    const userId = deepLink.split('/').pop()
    navigation.navigate('Profile', { userId })
  }
  
  // idance://challenge/456
  if (deepLink.startsWith('idance://challenge/')) {
    const challengeId = deepLink.split('/').pop()
    navigation.navigate('ChallengeDetails', { challengeId })
  }
}
```

### **4. Test on Android**

Same process, but with Android emulator or physical device:

```powershell
# Install Expo Go from Google Play Store
# Scan QR code or enter URL
# Rest is identical to iOS testing
```

### **5. Prepare for Production**

When ready to publish to App Store:

```bash
# 1. Get Apple Developer Account ($99/year)
# 2. Build with EAS:
npx eas build --platform ios --profile production

# 3. EAS will automatically generate APNs certificates
# 4. Submit to App Store
npx eas submit --platform ios
```

---

## 💡 Pro Tips

1. **Keep Both Terminals Open**
   - One for backend (`python api/main.py`)
   - One for frontend (`npx expo start`)

2. **Watch the Logs**
   - Backend logs show notification sent
   - iPhone console shows notification received
   - Very useful for debugging

3. **Test Different States**
   - App open (foreground)
   - App in background
   - App closed completely

4. **Use Real User IDs**
   - Don't use fake/test user IDs
   - Login on iPhone → Get real user_id → Send notification

5. **Check MongoDB**
   - Verify tokens are being registered
   - Check notification history is being saved
   - Confirm preferences are correct

---

## 📞 Need Help?

**Common Questions:**

Q: **Do I need a Mac?**  
A: ❌ No! Expo Go works on iPhone + Windows.

Q: **Do I need Xcode?**  
A: ❌ No! Expo Go handles everything.

Q: **Do I need Apple Developer Account?**  
A: ❌ Not for testing. Only for App Store release.

Q: **Does Expo cost money?**  
A: ❌ No! 100,000 notifications/month are FREE.

Q: **Do I need to configure APNs/FCM?**  
A: ❌ No! Expo handles this automatically in development.

Q: **Can I test on emulator?**  
A: ⚠️ Limited. Emulators can't receive real push notifications. Physical device recommended.

---

## ✅ Final Checklist

Before you start:
- [ ] Expo Go installed on iPhone
- [ ] iPhone and PC on same WiFi
- [ ] Backend running (`python api/main.py`)
- [ ] Frontend running (`npx expo start --tunnel`)
- [ ] User logged in on iPhone
- [ ] Expo Push Token registered (check logs)
- [ ] Test notification sent via `/api/notifications/test`
- [ ] Notification appears on iPhone
- [ ] Notification tapped → App opens
- [ ] History updates in app

**If all checked ✅ → System is working! 🎉**

---

That's it! You're ready to test push notifications on your iPhone from Windows. Good luck! 🚀
