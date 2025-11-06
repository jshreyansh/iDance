# 🎯 Quick Start - Test Notifications on iPhone

## ✅ What's Done

### Backend:
- ✅ Notification service implemented
- ✅ MongoDB indexes created  
- ✅ API endpoints working (`/api/notifications/*`)
- ✅ Test endpoint ready (`/api/notifications/test`)

### Frontend:
- ✅ NotificationManager service created
- ✅ NotificationContext added to app.tsx
- ✅ Auto-initialization on login
- ✅ TypeScript types defined

## 🚀 Test in 5 Minutes

### 1️⃣ Start Backend (Terminal 1)
```powershell
cd c:\dance\idance-backend
.\dance_env\Scripts\Activate.ps1
python api/main.py
```

### 2️⃣ Start Frontend (Terminal 2)
```powershell
cd c:\dance\iDance
npx expo start --tunnel
```

### 3️⃣ Open on iPhone
1. Install **Expo Go** from App Store
2. Scan QR code from terminal
3. Login to app

### 4️⃣ Get Your User ID
**Option A - MongoDB:**
```bash
mongosh
use idance_development
db.users.find({ email: "your@email.com" }, { _id: 1 })
```

**Option B - Check Logs:**
Look for "User ID: ..." in terminal after login

### 5️⃣ Send Test Notification

**Method 1 - Python Script (Easiest):**
```powershell
# Edit the script first:
# Open: idance-backend\scripts\send_test_to_iphone.py
# Change: USER_ID = "YOUR_USER_ID_HERE" to your actual user_id

# Then run:
cd c:\dance\idance-backend
python scripts/send_test_to_iphone.py
```

**Method 2 - API Docs:**
1. Open: http://localhost:8000/docs
2. Find: `/api/notifications/test`
3. Click: "Try it out"
4. Send:
```json
{
  "user_id": "YOUR_USER_ID",
  "title": "🎉 Test",
  "body": "Hello iPhone!",
  "type": "system"
}
```

**Method 3 - PowerShell:**
```powershell
curl -X POST "http://localhost:8000/api/notifications/test" `
  -H "Content-Type: application/json" `
  -d '{
    "user_id": "YOUR_USER_ID",
    "title": "🎉 Test",
    "body": "Hello iPhone!",
    "type": "system"
  }'
```

### 6️⃣ Verify on iPhone
- ✅ Notification appears on lock screen
- ✅ Sound plays
- ✅ Badge shows on Expo Go icon
- ✅ Tap notification → App opens
- ✅ See in notification history

## 📋 Checklist

Before testing:
- [ ] Backend running (port 8000)
- [ ] Frontend running (expo start)
- [ ] iPhone has Expo Go installed
- [ ] iPhone and PC on same WiFi
- [ ] App opened on iPhone
- [ ] User logged in
- [ ] You have your user_id

## 🐛 Troubleshooting

### Can't scan QR code?
```powershell
# Try tunnel mode
npx expo start --tunnel
```

### Backend not reachable from iPhone?
```powershell
# Get your PC's IP
ipconfig
# Look for IPv4 Address (e.g., 192.168.1.100)

# Update frontend API URL in:
# iDance\app\infra\api\api.ts
# Change TEST_URL to: http://192.168.1.100:8000
```

### Notification not appearing?
1. Check iPhone: Settings → Notifications → Expo Go → Enabled
2. Check iPhone: Not in Do Not Disturb mode
3. Check logs: Terminal should show "Notification sent"
4. Check MongoDB: `db.device_tokens.find()` should show your token

## 📚 Full Documentation

For detailed guides, see:
- `NOTIFICATION_TESTING_GUIDE.md` - Complete testing guide
- `NOTIFICATION_QUICKSTART.md` - Implementation reference
- `NOTIFICATION_QA_COMPLETE.md` - Technical Q&A

## 💡 Key Points

### Expo Push Notifications:
- ✅ **FREE** (100,000/month)
- ✅ **No setup** needed for testing
- ✅ **Works on iPhone + Windows** (no Mac needed)
- ✅ Expo handles APNs/FCM automatically
- ❌ Requires physical device (emulator limited)

### What Happens:
1. User logs in → App gets Expo Push Token
2. Token sent to backend → Stored in MongoDB
3. Backend sends notification to Expo service
4. Expo routes to Apple APNs
5. iPhone receives notification

### Current Status:
- ✅ Backend: 100% complete
- ✅ Frontend: 100% complete
- ⏳ Testing: Ready to test on iPhone
- ⏳ UI Screens: Optional (history, settings)

## 🎯 Next Steps After Testing

1. **Test different notification types:**
   - Like, follow, comment, challenge results

2. **Build notification UI:**
   - History screen
   - Settings screen

3. **Implement deep links:**
   - Navigate to specific screens on tap

4. **Integrate with existing features:**
   - Trigger notifications on like/follow/challenge

5. **Test on Android:**
   - Same process with Expo Go

6. **Production build:**
   - `npx eas build --platform ios`

---

**Ready to test? Follow the 6 steps above! 🚀**
