# iDance Notification System - Design Document

## Table of Contents
1. [Overview](#overview)
2. [High-Level Design (HLD)](#high-level-design-hld)
3. [Low-Level Design (LLD)](#low-level-design-lld)
4. [Implementation Approaches](#implementation-approaches)
5. [Recommended Approach](#recommended-approach)
6. [Database Schema](#database-schema)
7. [API Endpoints](#api-endpoints)
8. [Frontend Integration](#frontend-integration)
9. [Azure Resources Required](#azure-resources-required)
10. [Implementation Plan](#implementation-plan)

---

## Overview

### Goals
- Send push notifications for:
  - 🔥 Trending challenges
  - 💃 New dance videos matching user preferences
  - 👥 Follow requests
  - ❤️ Likes and comments on user's content
  - 🏆 Challenge results
  - 🎯 Personalized dance recommendations
  
### Requirements
- **Cross-platform**: iOS, Android, Web
- **Real-time**: Low latency (< 5 seconds)
- **Scalable**: Handle 100K+ users
- **Personalized**: Preference-based recommendations
- **Deliverable**: High delivery rate (> 95%)
- **Cost-effective**: Minimal infrastructure costs

---

## High-Level Design (HLD)

### Architecture Components

```
┌─────────────────┐
│   Mobile App    │
│  (iOS/Android)  │
└────────┬────────┘
         │
         │ Register Device Token
         ▼
┌─────────────────────────────────────┐
│         Backend API                 │
│  ┌──────────────────────────────┐  │
│  │  Notification Service        │  │
│  │  - Store device tokens       │  │
│  │  - Send notifications        │  │
│  │  - Handle scheduling         │  │
│  └──────────────────────────────┘  │
│  ┌──────────────────────────────┐  │
│  │  Event Triggers              │  │
│  │  - New challenge created     │  │
│  │  - User followed             │  │
│  │  - Content liked             │  │
│  │  - Preference match          │  │
│  └──────────────────────────────┘  │
└─────────────┬───────────────────────┘
              │
              ▼
┌─────────────────────────────────────┐
│     Push Notification Provider      │
│  ┌─────────────┐  ┌──────────────┐ │
│  │     FCM     │  │   APNs       │ │
│  │ (Firebase)  │  │  (Apple)     │ │
│  └─────────────┘  └──────────────┘ │
└─────────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────┐
│          User Devices               │
│   📱 iOS    📱 Android    💻 Web    │
└─────────────────────────────────────┘
```

### Data Flow

1. **Device Registration**
   ```
   App Start → Get Push Token → Send to Backend → Store in MongoDB
   ```

2. **Notification Trigger**
   ```
   Event Occurs → Check User Preferences → Query Device Tokens → Send Notification
   ```

3. **Delivery & Tracking**
   ```
   Send Request → Provider (FCM/APNs) → Device → Track Delivery Status
   ```

---

## Low-Level Design (LLD)

### Component Details

#### 1. **Device Token Management**
```python
# MongoDB Collection: device_tokens
{
  "_id": ObjectId,
  "user_id": ObjectId,
  "token": "expo_push_token_or_fcm_token",
  "platform": "ios" | "android" | "web",
  "device_info": {
    "model": "iPhone 14 Pro",
    "os_version": "17.1",
    "app_version": "1.0.0"
  },
  "is_active": true,
  "created_at": datetime,
  "last_used_at": datetime
}
```

#### 2. **Notification Preferences**
```python
# MongoDB Collection: notification_preferences
{
  "_id": ObjectId,
  "user_id": ObjectId,
  "enabled": true,
  "preferences": {
    "trending_challenges": true,
    "new_videos": true,
    "follow_requests": true,
    "likes_comments": true,
    "challenge_results": true,
    "recommendations": true
  },
  "quiet_hours": {
    "enabled": false,
    "start": "22:00",
    "end": "08:00",
    "timezone": "America/New_York"
  },
  "updated_at": datetime
}
```

#### 3. **Notification History**
```python
# MongoDB Collection: notifications
{
  "_id": ObjectId,
  "user_id": ObjectId,
  "type": "trending_challenge" | "new_video" | "follow_request" | ...,
  "title": "New Trending Challenge! 🔥",
  "body": "Check out the latest dance challenge",
  "data": {
    "challenge_id": ObjectId,
    "deep_link": "idance://challenge/123"
  },
  "status": "sent" | "delivered" | "failed" | "read",
  "sent_at": datetime,
  "delivered_at": datetime,
  "read_at": datetime,
  "priority": "high" | "normal" | "low"
}
```

---

## Implementation Approaches

### Approach 1: **Expo Push Notifications** (Recommended for MVP)

#### Pros ✅
- ✅ **Easiest to implement** - Built into Expo
- ✅ **Cross-platform** - iOS, Android, Web
- ✅ **Free tier** - 100K notifications/month
- ✅ **No Firebase setup** - Works out of the box
- ✅ **Push Token management** - Handled by Expo
- ✅ **Local notifications** - For scheduled reminders

#### Cons ❌
- ❌ Limited analytics
- ❌ Requires Expo infrastructure
- ❌ Less control over delivery

#### Cost
- **Free**: Up to 100K notifications/month
- **Paid**: $0.01 per 1000 notifications after free tier

#### Setup Complexity: ⭐⭐ (Very Easy)

---

### Approach 2: **Firebase Cloud Messaging (FCM)**

#### Pros ✅
- ✅ **Industry standard** - Widely used
- ✅ **Rich analytics** - Delivery rates, open rates
- ✅ **Topic-based** - Send to user segments
- ✅ **Free** - Unlimited notifications
- ✅ **Direct integration** - With React Native

#### Cons ❌
- ❌ Requires Firebase project setup
- ❌ iOS needs APNs certificate
- ❌ More complex implementation
- ❌ Google dependency

#### Cost
- **Free**: Unlimited

#### Setup Complexity: ⭐⭐⭐⭐ (Moderate)

---

### Approach 3: **Azure Notification Hubs**

#### Pros ✅
- ✅ **Enterprise-grade** - High reliability
- ✅ **Unified API** - FCM, APNs, Windows
- ✅ **Template-based** - Easy localization
- ✅ **Azure integration** - If using Azure ecosystem
- ✅ **Advanced targeting** - Tags, expressions

#### Cons ❌
- ❌ **Cost** - Not free (starts at $10/month)
- ❌ **Complex setup** - Requires Azure account
- ❌ **Overkill for MVP** - Enterprise features not needed initially

#### Cost
- **Free Tier**: 1 million pushes/month (limited features)
- **Basic**: $10/month - 10M pushes
- **Standard**: $200/month - Unlimited

#### Setup Complexity: ⭐⭐⭐⭐⭐ (Complex)

---

### Approach 4: **Hybrid (Expo + Custom Backend)**

#### Pros ✅
- ✅ **Best of both worlds** - Easy Expo + Custom logic
- ✅ **Flexible** - Can switch to FCM later
- ✅ **Scalable** - Custom queuing system
- ✅ **Analytics** - Track in your DB

#### Cons ❌
- ❌ More backend work
- ❌ Need to manage queue

#### Cost
- Same as Expo approach

#### Setup Complexity: ⭐⭐⭐ (Moderate)

---

## Recommended Approach

### 🎯 **Start with Expo Push Notifications**

**Why?**
1. ✅ You're already using Expo
2. ✅ Can implement in 1-2 days
3. ✅ Free tier is generous
4. ✅ Easy to migrate to FCM later if needed
5. ✅ Minimal infrastructure changes

**Migration Path:**
- **Phase 1**: Expo Push (MVP) - 1-2 days
- **Phase 2**: Add custom backend logic - 1 week
- **Phase 3**: Migrate to FCM if scale demands - 2 weeks

---

## Database Schema

### Collections to Add/Modify

#### 1. **device_tokens**
```javascript
{
  _id: ObjectId,
  user_id: ObjectId, // Reference to users collection
  expo_push_token: String, // Expo token format
  platform: String, // "ios" | "android" | "web"
  device_info: {
    model: String,
    os_version: String,
    app_version: String
  },
  is_active: Boolean,
  created_at: Date,
  last_used_at: Date
}

// Indexes
db.device_tokens.createIndex({ user_id: 1 })
db.device_tokens.createIndex({ expo_push_token: 1 }, { unique: true })
db.device_tokens.createIndex({ is_active: 1 })
```

#### 2. **notification_preferences**
```javascript
{
  _id: ObjectId,
  user_id: ObjectId,
  enabled: Boolean,
  preferences: {
    trending_challenges: Boolean,
    new_videos: Boolean,
    follow_requests: Boolean,
    likes_comments: Boolean,
    challenge_results: Boolean,
    recommendations: Boolean
  },
  quiet_hours: {
    enabled: Boolean,
    start: String, // "22:00"
    end: String, // "08:00"
    timezone: String
  },
  updated_at: Date
}

// Indexes
db.notification_preferences.createIndex({ user_id: 1 }, { unique: true })
```

#### 3. **notifications**
```javascript
{
  _id: ObjectId,
  user_id: ObjectId,
  type: String, // "trending_challenge", "new_video", etc.
  title: String,
  body: String,
  data: Object, // Custom data payload
  status: String, // "sent", "delivered", "failed", "read"
  sent_at: Date,
  delivered_at: Date,
  read_at: Date,
  priority: String, // "high", "normal", "low"
  expo_receipt_id: String // For tracking delivery
}

// Indexes
db.notifications.createIndex({ user_id: 1, sent_at: -1 })
db.notifications.createIndex({ status: 1 })
db.notifications.createIndex({ type: 1 })
db.notifications.createIndex({ sent_at: 1 })
```

---

## API Endpoints

### Backend APIs to Create

```python
# services/notification/router.py

# 1. Register Device Token
POST /api/notifications/register
Body: {
  "expo_push_token": "ExponentPushToken[...]",
  "platform": "ios",
  "device_info": {...}
}
Response: { "success": true, "token_id": "..." }

# 2. Update Notification Preferences
PUT /api/notifications/preferences
Body: {
  "enabled": true,
  "preferences": {...},
  "quiet_hours": {...}
}
Response: { "success": true }

# 3. Get Notification Preferences
GET /api/notifications/preferences
Response: { "preferences": {...} }

# 4. Get Notification History
GET /api/notifications/history?limit=50&offset=0
Response: {
  "notifications": [...],
  "total": 100,
  "unread_count": 5
}

# 5. Mark Notification as Read
PUT /api/notifications/{notification_id}/read
Response: { "success": true }

# 6. Mark All as Read
PUT /api/notifications/read-all
Response: { "success": true }

# 7. Delete Notification
DELETE /api/notifications/{notification_id}
Response: { "success": true }

# 8. Test Notification (Admin)
POST /api/notifications/test
Body: {
  "user_id": "...",
  "title": "Test",
  "body": "This is a test notification"
}
Response: { "success": true, "receipt_id": "..." }
```

### Internal Trigger Functions

```python
# services/notification/triggers.py

async def send_trending_challenge_notification(challenge_id: str)
async def send_new_video_notification(video_id: str, target_users: List[str])
async def send_follow_request_notification(from_user_id: str, to_user_id: str)
async def send_like_notification(from_user_id: str, to_user_id: str, post_id: str)
async def send_comment_notification(from_user_id: str, to_user_id: str, post_id: str)
async def send_challenge_result_notification(user_id: str, challenge_id: str, rank: int)
async def send_recommendation_notification(user_id: str, video_id: str)
```

---

## Frontend Integration

### 1. **Install Dependencies**
```bash
# Already using Expo, so just need:
expo install expo-notifications expo-device expo-constants
```

### 2. **Setup Push Notifications**
```typescript
// app/services/notifications/NotificationManager.ts
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

export class NotificationManager {
  // Register for push notifications
  static async registerForPushNotifications() {
    if (!Device.isDevice) {
      alert('Must use physical device for Push Notifications');
      return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      alert('Failed to get push token for push notification!');
      return null;
    }
    
    const token = (await Notifications.getExpoPushTokenAsync()).data;
    return token;
  }

  // Send token to backend
  static async sendTokenToBackend(token: string) {
    const deviceInfo = {
      model: Device.modelName,
      os_version: Device.osVersion,
      app_version: '1.0.0'
    };

    await api.post('/api/notifications/register', {
      expo_push_token: token,
      platform: Platform.OS,
      device_info: deviceInfo
    });
  }

  // Handle foreground notifications
  static setupNotificationHandler() {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  }

  // Handle notification tap
  static addNotificationTapListener(callback: (notification: any) => void) {
    return Notifications.addNotificationResponseReceivedListener(callback);
  }
}
```

### 3. **Context Provider**
```typescript
// app/context/NotificationContext.tsx
export const NotificationProvider = ({ children }) => {
  const [expoPushToken, setExpoPushToken] = useState('');
  const [notification, setNotification] = useState(null);
  const [notificationHistory, setNotificationHistory] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    registerForPushNotifications();
    setupNotificationListeners();
  }, []);

  // ... implementation
};
```

---

## Azure Resources Required

### Option 1: Using Expo (Minimal Azure)
**Nothing required** - Expo handles everything

### Option 2: Using FCM (No Azure)
- Firebase project (free)
- FCM credentials

### Option 3: Using Azure Notification Hubs
```
Resources Needed:
├── Resource Group: idance-notifications
├── Notification Hub: idance-notification-hub
│   ├── Namespace: idance-notifications-ns
│   └── Hub: idance-hub
├── Storage Account: idancenotifqueue
│   └── Queue: notification-queue
└── Application Insights: idance-notif-insights

Estimated Cost: $10-50/month
```

---

## Implementation Plan

### Phase 1: MVP with Expo (2 Days) ✅ RECOMMENDED

**Day 1: Backend**
- [ ] Create notification service structure
- [ ] Add device token registration endpoint
- [ ] Create MongoDB collections and indexes
- [ ] Add notification preferences endpoint
- [ ] Test token storage

**Day 2: Frontend & Integration**
- [ ] Implement NotificationManager
- [ ] Add notification context
- [ ] Register device on login
- [ ] Add preferences UI screen
- [ ] Test end-to-end notification

**Day 3: Triggers & Testing**
- [ ] Implement trending challenge trigger
- [ ] Implement follow request trigger
- [ ] Add notification history API
- [ ] Test all notification types
- [ ] Deploy to production

---

### Phase 2: Enhanced Features (1 Week)

- [ ] Add quiet hours support
- [ ] Implement notification batching
- [ ] Add in-app notification center
- [ ] Track notification analytics
- [ ] Implement preference-based recommendations
- [ ] Add notification scheduling

---

### Phase 3: Scale & Optimize (As Needed)

- [ ] Migrate to FCM if needed
- [ ] Add Redis for caching
- [ ] Implement notification queues
- [ ] Add A/B testing
- [ ] Advanced analytics dashboard

---

## Quick Start Commands

### Backend Setup
```bash
cd c:\dance\idance-backend

# Install new dependency
pip install exponent_server_sdk

# Create notification service
mkdir -p services/notification
touch services/notification/__init__.py
touch services/notification/router.py
touch services/notification/service.py
touch services/notification/models.py
touch services/notification/triggers.py
```

### Frontend Setup
```bash
cd c:\dance\iDance

# Install dependencies
expo install expo-notifications expo-device expo-constants

# Create notification service
mkdir -p app/services/notifications
touch app/services/notifications/NotificationManager.ts
touch app/services/notifications/types.ts

# Create notification context
touch app/context/NotificationContext.tsx

# Create notification screens
mkdir -p app/screens/notifications
touch app/screens/notifications/NotificationSettingsScreen.tsx
touch app/screens/notifications/NotificationHistoryScreen.tsx
```

---

## Comparison Summary

| Feature | Expo Push | FCM | Azure Hubs | Hybrid |
|---------|-----------|-----|------------|--------|
| Setup Time | 2 days | 1 week | 2 weeks | 3 days |
| Cost | Free* | Free | $10-50/mo | Free* |
| Complexity | Low | Medium | High | Medium |
| Analytics | Basic | Advanced | Advanced | Custom |
| Scale | 100K/day | Unlimited | Unlimited | Custom |
| **Recommended?** | ✅ **YES** | Later | No | Later |

*Free tier limits apply

---

## Decision Matrix

**Choose Expo Push if:**
- ✅ You want to launch quickly (MVP)
- ✅ You have < 100K notifications/day
- ✅ You're already using Expo
- ✅ You want minimal maintenance

**Choose FCM if:**
- You need advanced analytics
- You expect > 100K notifications/day
- You need topic-based notifications
- You want full control

**Choose Azure Notification Hubs if:**
- You're enterprise-scale
- You're already heavily invested in Azure
- You need SLA guarantees
- Budget is not a constraint

---

## Next Steps

1. **Review this document** and confirm approach
2. **Create GitHub issues** for each task
3. **Start with Phase 1** (Expo implementation)
4. **Test thoroughly** on iOS and Android
5. **Monitor metrics** and optimize

---

## Questions to Answer

1. **Budget**: What's your monthly budget for notifications?
2. **Scale**: How many users do you expect in 6 months?
3. **Timeline**: How quickly do you need this live?
4. **Features**: Which notification types are must-have for MVP?
5. **Infrastructure**: Do you prefer minimal setup or full control?

**My Recommendation**: Start with **Expo Push Notifications** for MVP. It's the fastest path to production and you can always migrate to FCM later if needed.

Would you like me to proceed with implementing the Expo approach?
