# 🚀 Quick Start: iDance Notification System

## ✅ What's Ready

### Backend (100% Complete ✅)
- ✅ Notification service
- ✅ API endpoints
- ✅ Database indexes
- ✅ Expo push integration
- ✅ Tested and working!

### Frontend (70% Complete ⚠️)
- ✅ NotificationManager service
- ✅ TypeScript types
- ⚠️ Needs: Context + UI screens

---

## 📋 5-Minute Integration Checklist

### ✅ Step 1: Backend is Ready (Done!)
```bash
# Test it's working:
cd c:\dance\idance-backend
python scripts/test_notification_system.py
```

### ⚠️ Step 2: Frontend Integration (You Need to Do)

Create `app/context/NotificationContext.tsx` (copy from `NOTIFICATION_IMPLEMENTATION_COMPLETE.md`)

Then in `app/app.tsx`:

```typescript
import { NotificationProvider } from '@/context/NotificationContext'

function App() {
  return (
    <NotificationProvider>
      {/* Your existing app */}
    </NotificationProvider>
  )
}
```

### 🧪 Step 3: Test on Real Device

1. **Build the app**:
   ```bash
   cd c:\dance\iDance
   npx expo run:android
   # or
   npx expo run:ios --device
   ```

2. **Log in** - Token auto-registers

3. **Send test notification**:
   
   **Option A: Via Postman/cURL**
   ```bash
   curl -X POST "http://YOUR_API/api/notifications/test" \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "type": "system",
       "title": "🎉 Test",
       "body": "Your notifications work!",
       "priority": "high"
     }'
   ```

   **Option B: Via Python Script**
   ```bash
   cd c:\dance\idance-backend
   python scripts/test_notification_system.py
   ```

4. **Verify**:
   - Notification appears on device ✅
   - Badge count updates ✅
   - History is saved ✅

---

## 🔧 Integration Points in Your Existing Code

Add these to trigger notifications from your existing services:

### When User Follows Someone

In `services/follow/router.py`:

```python
from services.notification.triggers import send_follow_request_notification

# After successful follow
await send_follow_request_notification(
    from_user_id=current_user_id,
    from_username=follower_username,
    to_user_id=user_id
)
```

### When User Likes Content

In your like handler:

```python
from services.notification.triggers import send_like_notification

await send_like_notification(
    from_user_id=current_user_id,
    from_username=username,
    to_user_id=content_owner_id,
    post_id=post_id,
    post_type="video"
)
```

### When Challenge Ends

In `services/challenge/service.py`:

```python
from services.notification.triggers import send_challenge_result_notification

await send_challenge_result_notification(
    user_id=participant_id,
    challenge_id=challenge_id,
    challenge_title=challenge_title,
    rank=user_rank,
    total_participants=total_count
)
```

---

## 📊 API Endpoints Available

```
POST   /api/notifications/register           # Register device
GET    /api/notifications/preferences        # Get preferences
PUT    /api/notifications/preferences        # Update preferences
GET    /api/notifications/history            # Get history
PUT    /api/notifications/{id}/read          # Mark as read
PUT    /api/notifications/read-all           # Mark all as read
DELETE /api/notifications/{id}               # Delete notification
POST   /api/notifications/test               # Send test notification
```

---

## 🎨 Optional: Create UI Screens

### 1. Notification Settings Screen

Features:
- Toggle notification types
- Set quiet hours
- Disable all notifications

### 2. Notification History Screen

Features:
- List all notifications
- Mark as read
- Delete notifications
- Navigate to content

### 3. Bell Icon in Header

Shows:
- Unread count badge
- Opens notification center
- Quick actions

---

## 🐛 Troubleshooting

### "Notifications not working on my device"

1. **Must use PHYSICAL device** (not simulator)
2. **Grant permissions** when prompted
3. **Check token**: Look for "Got push token" in console
4. **Verify backend**: Make sure API is running

### "Token not registering"

```typescript
// Check if initialized
const token = NotificationManager.getPushToken()
console.log('Token:', token)

const enabled = await NotificationManager.areNotificationsEnabled()
console.log('Enabled:', enabled)
```

### "Backend errors"

- Check MongoDB is connected
- Verify indexes are created: `python scripts/setup_notification_indexes.py`
- Test backend: `python scripts/test_notification_system.py`

---

## 📁 Files Created

### Backend
```
idance-backend/
├── services/notification/
│   ├── __init__.py              ✅
│   ├── models.py                ✅
│   ├── service.py               ✅
│   ├── router.py                ✅
│   └── triggers.py              ✅
├── scripts/
│   ├── setup_notification_indexes.py    ✅
│   └── test_notification_system.py      ✅
└── api/main.py                  ✅ (updated)
```

### Frontend
```
iDance/
├── app/services/notifications/
│   ├── types.ts                 ✅
│   └── NotificationManager.ts   ✅
├── app/context/
│   └── NotificationContext.tsx  ❌ (needs creation)
└── app/app.tsx                  ❌ (needs update)
```

### Documentation
```
iDance/
├── NOTIFICATION_SYSTEM_DESIGN.md                  ✅ (existing)
├── NOTIFICATION_IMPLEMENTATION_COMPLETE.md        ✅
└── NOTIFICATION_QUICKSTART.md                     ✅ (this file)
```

---

## 🎯 Success Criteria

✅ Backend API running  
✅ MongoDB indexes created  
✅ Test script passes  
⚠️ Frontend context created (pending)  
⚠️ App wrapped with NotificationProvider (pending)  
⚠️ Tested on physical device (pending)  
⚠️ Notifications received successfully (pending)  

---

## 💡 Pro Tips

1. **Development**: Use `IS_LIVE = false` in `app/infra/api/api.ts` to test locally
2. **Production**: Expo gives you 100K free notifications/month
3. **Deep Links**: Use `data.deep_link` to navigate when notification is tapped
4. **Badge**: Badge count auto-updates based on unread notifications
5. **Preferences**: Users can control which notifications they receive

---

## 📞 Need Help?

1. **Check logs**: Backend terminal + React Native debugger
2. **Test API**: Use `/docs` endpoint at `http://localhost:8000/docs`
3. **Review docs**: `NOTIFICATION_IMPLEMENTATION_COMPLETE.md`
4. **MongoDB**: Verify collections exist (`device_tokens`, `notifications`, etc.)

---

## 🎉 You're Almost Done!

Just need to:
1. Create NotificationContext
2. Wrap app with NotificationProvider
3. Test on device

Then you'll have a fully working notification system! 🚀

---

**Last Updated**: November 4, 2025  
**Status**: Backend ✅ | Frontend 70% | Testing ⏳
