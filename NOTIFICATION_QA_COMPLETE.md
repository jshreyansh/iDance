# 🎓 Notification System - Complete Q&A Guide

## ✅ Your Questions Answered

---

## 8. **What is JWT_SECRET and Where Does it Come From?**

### **What is JWT?**

**JWT** = **JSON Web Token** - A way to securely transmit information between parties.

Think of it like a **secure passport** or **ID card** for your app.

### **Simple Analogy:**

```
🎫 Movie Theater:
   1. You buy a ticket (login)
   2. Ticket has your seat number + movie name (user info)
   3. Ticket is stamped with theater's seal (signed with secret)
   4. Guard checks: "Is this seal real?" (verifies signature)
   5. Let you in ✅

🔐 JWT Authentication:
   1. User logs in with email/password
   2. Backend creates JWT with user_id + expiry (user info)
   3. Backend signs it with JWT_SECRET (like a seal)
   4. User sends this token with every request
   5. Backend verifies: "Is this token real and not tampered with?"
   6. Allow access ✅
```

### **What is JWT_SECRET?**

It's a **secret password** that only your backend knows. It's used to:
- **Sign** tokens (create a signature)
- **Verify** tokens (check if signature is valid)

```python
# In your backend: idance-backend/services/notification/router.py

JWT_SECRET = os.getenv("JWT_SECRET", "supersecretkey123")
JWT_ALGORITHM = "HS256"

# What this means:
# 1. JWT_SECRET: The secret key for signing/verifying tokens
# 2. "supersecretkey123": Default value (only used if no env variable)
# 3. HS256: The algorithm used for signing (HMAC SHA-256)
```

### **Where Does it Come From?**

```python
# 1. From Environment Variable (.env file)
# File: idance-backend/.env
JWT_SECRET=your-super-secret-key-here-change-in-production

# 2. If .env doesn't have it, uses default
JWT_SECRET = os.getenv("JWT_SECRET", "supersecretkey123")
                                      ^^^^^^^^^^^^^^^^
                                      This is the fallback
```

### **How JWT Works in Your App:**

```python
# STEP 1: User Logs In
# File: services/auth/service.py

async def login(email, password):
    # Verify password
    if password_matches:
        # Create JWT token
        token = jwt.encode(
            {
                "user_id": "user123",
                "exp": datetime.utcnow() + timedelta(days=30)
            },
            JWT_SECRET,      # ← Uses secret to sign
            JWT_ALGORITHM
        )
        return token
        # Returns something like: "eyJhbGciOiJIUzI1NiIs..."
```

```python
# STEP 2: User Makes Request with Token
# File: services/notification/router.py

def get_current_user_id(authorization: str):
    token = authorization.split(" ", 1)[1]
    # Token looks like: "eyJhbGciOiJIUzI1NiIs..."
    
    # Verify and decode token
    payload = jwt.decode(
        token, 
        JWT_SECRET,      # ← Uses SAME secret to verify
        algorithms=[JWT_ALGORITHM]
    )
    
    user_id = payload.get("user_id")
    return user_id  # Returns "user123"
```

### **Why is it Important?**

```
❌ Without JWT_SECRET:
   Anyone could create fake tokens:
   Bad Guy: *Creates fake token with user_id="admin"*
   Backend: "Looks legit! ✅" (SECURITY BREACH!)

✅ With JWT_SECRET:
   Only backend can create valid tokens:
   Bad Guy: *Creates fake token*
   Backend: "Signature doesn't match! ❌ Invalid token!"
   (SECURITY PROTECTED!)
```

### **Best Practices:**

```bash
# ❌ DON'T DO THIS (in production):
JWT_SECRET="supersecretkey123"  # Too simple, everyone knows

# ✅ DO THIS (in production):
JWT_SECRET="6k8j2h4g9f3d1a7s5q0w2e8r4t6y1u3i9o7p5" # Random, long

# How to generate a good secret:
python -c "import secrets; print(secrets.token_urlsafe(32))"
# Output: "xK9mN2pQ8wR4tY6uI0oP3aS5dF7gH1jK4lZ"
```

### **Where JWT_SECRET is Used:**

```
1. Auth Service (services/auth/) - Creates tokens
2. User Service (services/user/) - Verifies tokens
3. Notification Service (services/notification/) - Verifies tokens
4. All protected endpoints - Verify user identity

Every service that needs to verify "Is this user real?"
uses JWT_SECRET to check the token signature.
```

---

## 📚 **Complete Summary**

### **1. Device Token = Your App's Mailing Address**

```
Real Token Example:
"ExponentPushToken[jJ5nqZ3JJPxE8Q3Z3_5_mF]"

What it means:
"Send notifications to THIS specific device"
```

### **2. "Get Push Token" = Ask Expo for Your Address**

```javascript
const token = await Notifications.getExpoPushTokenAsync()
// Expo says: "Your address is ExponentPushToken[abc123]"
```

### **3. Device Info = Works on ANY Device**

```
✅ iPhone 15 Pro
✅ Samsung Galaxy S24
✅ Pixel 8
✅ iPad
✅ Web Browser
All automatically detected!
```

### **4. Expo = The Postal Service for Notifications**

```
You → Expo → Apple (iOS) → Your iPhone
You → Expo → Google (Android) → Your Android
One API, works everywhere!
```

### **5. Complete Flow Example:**

```
Bob follows Alice:
1. Alice's phone has token: "ExponentPushToken[AliceID]"
2. Backend knows: Alice = "ExponentPushToken[AliceID]"
3. Bob clicks "Follow"
4. Backend: "Send notification to ExponentPushToken[AliceID]"
5. Expo routes to Apple
6. Apple delivers to Alice's iPhone
7. Alice sees: "Bob started following you"
```

### **6. Backend Status: ✅ Complete**

```bash
# Test it:
python scripts/test_notification_system.py

# Start it:
uvicorn api.main:app --reload --port 8000
```

### **7. Frontend Needs:**

```typescript
// ✅ Created:
- NotificationManager.ts
- types.ts
- NotificationContext.tsx

// ⚠️ TODO in app.tsx:
import { NotificationProvider } from '@/context/NotificationContext'

<NotificationProvider authToken={yourAuthToken} isAuthenticated={true}>
  <YourApp />
</NotificationProvider>
```

### **8. JWT_SECRET = The Secret Key**

```
What: Secret password for signing/verifying tokens
Where: .env file or environment variable
Purpose: Prove tokens are real, not fake
Algorithm: HS256 (HMAC SHA-256)

In production: Use long, random secret
In development: "supersecretkey123" is okay for testing
```

---

## 🎯 **Next Steps to Test**

### **Option A: Test on Physical Device (Recommended)**

```bash
# 1. Update app.tsx with NotificationProvider
# 2. Build app
npx expo run:android  # or run:ios --device

# 3. Login to app
# 4. Token auto-registers

# 5. Send test notification via Postman:
POST http://your-api.com/api/notifications/test
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json

{
  "type": "system",
  "title": "🎉 Test Notification",
  "body": "If you see this, it works!",
  "priority": "high"
}

# 6. Notification appears on device! ✅
```

### **Option B: Test APIs on Web (Limited)**

```bash
# 1. Start backend
cd c:\dance\idance-backend
uvicorn api.main:app --reload --port 8000

# 2. Open API docs
http://localhost:8000/docs

# 3. Test endpoints:
- POST /api/notifications/register  ✅
- GET /api/notifications/preferences ✅
- PUT /api/notifications/preferences ✅
- GET /api/notifications/history ✅

# Note: Actual push delivery requires physical device
```

---

## 🔍 **Debugging Tips**

```bash
# Check if backend is running:
curl http://localhost:8000/health

# Check if notification service is registered:
curl http://localhost:8000/docs
# Look for "/api/notifications" endpoints

# Check MongoDB indexes:
python scripts/setup_notification_indexes.py

# Test notification system:
python scripts/test_notification_system.py

# View logs:
# Backend will show:
# ✅ Device token registered
# ✅ Sent notification to 1/1 devices
# ❌ Push error (if token is invalid)
```

---

## 💡 **Key Takeaways**

1. **Device Token** = Unique ID for your app on a specific device
2. **Expo** = Service that routes notifications to iOS/Android
3. **JWT_SECRET** = Secret key to verify user authenticity
4. **Backend** = ✅ 100% Complete and tested
5. **Frontend** = ⚠️ Needs NotificationProvider in app.tsx
6. **Testing** = Must use physical device for real push notifications

---

**You now understand the complete notification system!** 🎉

The system is ready - just integrate NotificationProvider in your app and test on a physical device!
