# 📱 iDance Notification System - iPhone Testing Guide

## 📋 Table of Contents
1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Setup Instructions](#setup-instructions)
4. [Testing Scenarios](#testing-scenarios)
5. [Expected Results](#expected-results)
6. [Troubleshooting](#troubleshooting)
7. [Test Checklist](#test-checklist)

---

## 🎯 Overview

This guide will help you test the complete notification system on your iPhone, including:
- Push notifications (lock screen & banner)
- Notification bell icon with badge
- Notification list screen
- Deep link navigation
- Mark as read/delete functionality

**Estimated Time:** 15-20 minutes

---

## ✅ Prerequisites

### **1. iPhone Setup**
- [ ] iPhone with iOS 13.0 or later
- [ ] iDance app installed (Production or TestFlight version)
- [ ] Active internet connection (WiFi or cellular)
- [ ] Notifications enabled for iDance app

### **2. Verify Notification Permissions**

**Settings → Notifications → iDance:**
- [ ] Allow Notifications: **ON**
- [ ] Lock Screen: **ON**
- [ ] Notification Center: **ON**
- [ ] Banners: **ON**
- [ ] Sounds: **ON** (optional, but recommended)
- [ ] Badges: **ON**

### **3. Backend Access**
- [ ] Backend API is running (Production: `https://movesai.club` or Local: `http://localhost:8001`)
- [ ] You have access to send test notifications (API docs or Python script)
- [ ] Your user account is registered in the database

---

## 🚀 Setup Instructions

### **Step 1: Open iDance App**

1. Launch the **iDance** app on your iPhone
2. If you see the login screen, proceed to login
3. If you're already logged in, you're ready to test

### **Step 2: Login to Your Account**

**Option A: Email/Password Login**
```
1. Tap "Login"
2. Enter your email
3. Enter your password
4. Tap "Sign In"
```

**Option B: Google/Apple Sign-In**
```
1. Tap "Continue with Google" or "Continue with Apple"
2. Follow the authentication flow
3. Grant necessary permissions
```

### **Step 3: Verify Notification Initialization**

After login, check the Xcode console or app logs for:
```
🔔 Initializing notifications...
📱 Expo Push Token: ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]
✅ Token registered with backend
✅ Notifications initialized
```

If you don't see these logs, notifications may not have initialized. Try:
- Force close and reopen the app
- Check internet connection
- Verify backend is reachable

### **Step 4: Locate the Notification Bell**

Look for the **bell icon** 🔔 in the app:

**Mobile View:**
- Top right corner of the home/feed screen
- Next to your profile avatar

**Tablet/Desktop View (if applicable):**
- Top of the sidebar, next to the app logo

The bell should be visible and tappable. If you don't see it, ensure you're logged in (not using guest mode).

---

## 🧪 Testing Scenarios

### **Test 1: Send a Basic Notification**

#### **Objective:** Verify push notification delivery and bell badge

#### **Steps:**

1. **Get Your User ID**
   
   **Method A: From MongoDB**
   ```bash
   mongosh
   use idance_production  # or idance_development
   db.users.find({ email: "your-email@example.com" }, { _id: 1 })
   # Copy the ObjectId
   ```
   
   **Method B: From App Logs**
   ```
   Look for: User ID: 507f1f77bcf86cd799439011
   ```

2. **Send Test Notification**

   **Option A: Using API Docs**
   ```
   1. Open: https://movesai.club/docs (or http://localhost:8001/docs)
   2. Find: POST /api/notifications/test
   3. Click: "Try it out"
   4. Body:
   {
     "user_id": "YOUR_USER_ID_HERE",
     "title": "🎉 Test Notification",
     "body": "This is your first test notification!",
     "type": "system"
   }
   5. Click: "Execute"
   ```

   **Option B: Using Python Script**
   ```python
   # File: test_notification.py
   import requests

   response = requests.post(
       "https://movesai.club/api/notifications/test",
       json={
           "user_id": "YOUR_USER_ID_HERE",
           "title": "🎉 Test Notification",
           "body": "This is your first test notification!",
           "type": "system"
       }
   )
   print(response.json())
   ```

   **Option C: Using cURL**
   ```bash
   curl -X POST "https://movesai.club/api/notifications/test" \
     -H "Content-Type: application/json" \
     -d '{
       "user_id": "YOUR_USER_ID_HERE",
       "title": "🎉 Test Notification",
       "body": "This is your first test notification!",
       "type": "system"
     }'
   ```

3. **Verify on iPhone**

   Within 1-5 seconds, you should see:
   
   **If app is open:**
   - Banner notification at the top
   - Bell icon badge shows "1"
   - Optional: Sound plays
   
   **If app is closed/background:**
   - Lock screen notification
   - Notification center entry
   - App icon badge shows "1"
   - Bell icon badge shows "1" (when you open app)

#### **Expected Result:** ✅
- Notification appears
- Bell badge increments to "1"
- Notification is visible in system notification center

#### **Pass Criteria:**
- [ ] Notification received within 5 seconds
- [ ] Bell badge shows correct count
- [ ] Sound played (if not muted)
- [ ] Notification appears in notification center

---

### **Test 2: Notification List Screen**

#### **Objective:** Verify notification list UI and functionality

#### **Steps:**

1. **Open Notification List**
   ```
   Tap the bell icon 🔔 in the app
   ```

2. **Verify Screen Elements**
   - [ ] Screen title: "Notifications"
   - [ ] Back button (top left)
   - [ ] "Mark all read" button (top right, if unread notifications exist)
   - [ ] List of notifications with:
     - Icon (based on notification type)
     - Title
     - Body text
     - Timestamp (e.g., "Just now", "5m ago")
     - Unread indicator (blue dot or highlighted background)
     - Delete button (X icon on right)

3. **Test Pull-to-Refresh**
   ```
   1. Swipe down on the notification list
   2. Release
   3. Wait for loading indicator
   4. List should refresh
   ```

4. **Verify Empty State** (if no notifications)
   - [ ] Bell icon with "No notifications yet" message
   - [ ] Centered in screen
   - [ ] No error messages

#### **Expected Result:** ✅
- Notification list opens smoothly
- All notifications are displayed
- UI is responsive and matches design
- Pull-to-refresh works

#### **Pass Criteria:**
- [ ] Screen opens without errors
- [ ] All sent notifications are visible
- [ ] UI elements are properly aligned
- [ ] Pull-to-refresh updates the list

---

### **Test 3: Mark Notifications as Read**

#### **Objective:** Verify marking notifications as read (individual and bulk)

#### **Steps:**

1. **Mark Single Notification as Read**
   ```
   1. Ensure you have at least one unread notification (blue dot)
   2. Tap on the notification
   3. Notification should lose the blue dot/highlight
   4. Bell badge should decrement by 1
   ```

2. **Mark All as Read**
   ```
   1. Send multiple test notifications (3-5)
   2. Open notification list
   3. Tap "Mark all read" button (top right)
   4. All blue dots should disappear
   5. Bell badge should show "0"
   ```

3. **Verify Badge Updates**
   ```
   1. Go back to home screen
   2. Check bell icon - badge should show "0"
   3. Send a new notification
   4. Badge should increment to "1"
   ```

#### **Expected Result:** ✅
- Individual notifications marked as read on tap
- "Mark all read" clears all unread indicators
- Bell badge accurately reflects unread count

#### **Pass Criteria:**
- [ ] Tapping notification marks it as read
- [ ] "Mark all read" works for bulk marking
- [ ] Bell badge updates correctly
- [ ] Read/unread state persists after app restart

---

### **Test 4: Delete Notifications**

#### **Objective:** Verify notification deletion

#### **Steps:**

1. **Delete Single Notification**
   ```
   1. Open notification list
   2. Tap the X button on any notification
   3. Notification should disappear immediately
   4. List should update (no gaps)
   ```

2. **Delete Multiple Notifications**
   ```
   1. Delete 2-3 notifications
   2. Verify each deletion is smooth
   3. Check list count updates
   ```

3. **Delete Last Notification**
   ```
   1. Delete all notifications one by one
   2. Verify empty state appears
   3. Bell badge shows "0"
   ```

#### **Expected Result:** ✅
- Notifications delete immediately
- No errors or crashes
- UI updates smoothly
- Empty state appears when all deleted

#### **Pass Criteria:**
- [ ] Single deletion works
- [ ] Multiple deletions work
- [ ] Empty state appears correctly
- [ ] No visual glitches

---

### **Test 5: Different Notification Types**

#### **Objective:** Test various notification types with different icons and behaviors

#### **Steps:**

Send notifications of each type and verify correct icon and formatting:

1. **Like Notification** ❤️
   ```json
   {
     "user_id": "YOUR_USER_ID",
     "title": "New Like",
     "body": "John Doe liked your dance video",
     "type": "like",
     "data": {
       "post_id": "123",
       "deep_link": "idance://post/123"
     }
   }
   ```
   **Expected Icon:** Heart (favorite)

2. **Follow Request** 👤
   ```json
   {
     "user_id": "YOUR_USER_ID",
     "title": "New Follower",
     "body": "Jane Smith started following you",
     "type": "follow_request",
     "data": {
       "user_id": "456",
       "deep_link": "idance://profile/456"
     }
   }
   ```
   **Expected Icon:** Person Add (person-add)

3. **Comment** 💬
   ```json
   {
     "user_id": "YOUR_USER_ID",
     "title": "New Comment",
     "body": "Alex commented: 'Amazing moves!'",
     "type": "comment",
     "data": {
       "post_id": "789",
       "deep_link": "idance://post/789"
     }
   }
   ```
   **Expected Icon:** Chat Bubble (chat-bubble)

4. **Challenge Result** 🏆
   ```json
   {
     "user_id": "YOUR_USER_ID",
     "title": "Challenge Complete!",
     "body": "You ranked #1 in Hip Hop Challenge!",
     "type": "challenge_result",
     "data": {
       "challenge_id": "999",
       "rank": 1
     }
   }
   ```
   **Expected Icon:** Trophy (emoji-events)

5. **Trending Challenge** 📈
   ```json
   {
     "user_id": "YOUR_USER_ID",
     "title": "Trending Challenge",
     "body": "The Moonwalk Challenge is trending! Join now!",
     "type": "trending_challenge",
     "data": {
       "challenge_id": "111",
       "deep_link": "idance://challenge/111"
     }
   }
   ```
   **Expected Icon:** Trending Up (trending-up)

6. **Recommendation** 💡
   ```json
   {
     "user_id": "YOUR_USER_ID",
     "title": "Recommended for You",
     "body": "Check out these new dance tutorials!",
     "type": "recommendation"
   }
   ```
   **Expected Icon:** Lightbulb (lightbulb)

#### **Expected Result:** ✅
- Each notification type shows correct icon
- Title and body are properly formatted
- Icons are color-coded appropriately

#### **Pass Criteria:**
- [ ] All notification types display correctly
- [ ] Icons match the notification type
- [ ] Text is readable and formatted

---

### **Test 6: Deep Link Navigation**

#### **Objective:** Verify tapping notifications navigates to correct screens

#### **Steps:**

1. **Profile Deep Link**
   ```
   1. Send notification with deep_link: "idance://profile/USER_ID"
   2. Tap the notification in the list
   3. Should navigate to that user's profile screen
   ```

2. **Post/Video Deep Link**
   ```
   1. Send notification with deep_link: "idance://post/POST_ID"
   2. Tap the notification
   3. Should open video reel at that specific post
   ```

3. **Challenge Deep Link** (if implemented)
   ```
   1. Send notification with deep_link: "idance://challenge/CHALLENGE_ID"
   2. Tap the notification
   3. Should navigate to challenge details
   ```

4. **Back Navigation**
   ```
   1. After navigating from notification
   2. Press back button
   3. Should return to notification list
   4. Notification should be marked as read
   ```

#### **Expected Result:** ✅
- Deep links navigate to correct screens
- Back navigation works properly
- Notification marked as read after tap

#### **Pass Criteria:**
- [ ] Profile links work
- [ ] Post links work
- [ ] Challenge links work (if applicable)
- [ ] Back navigation returns to notification list
- [ ] Notification marked as read

---

### **Test 7: Badge Count Accuracy**

#### **Objective:** Verify bell badge accurately reflects unread count

#### **Steps:**

1. **Zero State**
   ```
   1. Mark all notifications as read
   2. Bell badge should show nothing (no badge)
   ```

2. **Single Notification**
   ```
   1. Send 1 notification
   2. Badge shows "1"
   ```

3. **Multiple Notifications**
   ```
   1. Send 5 notifications
   2. Badge shows "5"
   ```

4. **Mark Some as Read**
   ```
   1. With 5 unread notifications
   2. Mark 2 as read
   3. Badge should update to "3"
   ```

5. **99+ Notifications**
   ```
   1. Send 100+ notifications (use bulk API if available)
   2. Badge should show "99+"
   ```

6. **Delete Notifications**
   ```
   1. Delete an unread notification
   2. Badge should decrement
   ```

#### **Expected Result:** ✅
- Badge count is always accurate
- Updates happen in real-time
- "99+" displayed for high counts

#### **Pass Criteria:**
- [ ] Badge shows correct count
- [ ] Real-time updates work
- [ ] "99+" displays for 100+ notifications
- [ ] Badge clears when all read

---

### **Test 8: App State Scenarios**

#### **Objective:** Test notifications in different app states

#### **Steps:**

1. **App in Foreground**
   ```
   1. Keep app open on feed screen
   2. Send notification
   3. Should see:
      - Banner at top
      - Bell badge increments
      - Optional sound
   ```

2. **App in Background**
   ```
   1. Press home button (app goes to background)
   2. Send notification
   3. Should see:
      - Lock screen notification
      - Banner notification
      - App icon badge
   4. Open app
   5. Bell badge should show correct count
   ```

3. **App Completely Closed**
   ```
   1. Force close app (swipe up from app switcher)
   2. Send notification
   3. Should see:
      - Lock screen notification
      - Notification center entry
   4. Tap notification
   5. App should open to notification list
   6. Tapped notification marked as read
   ```

4. **Lock Screen**
   ```
   1. Lock iPhone
   2. Send notification
   3. Should see:
      - Lock screen notification
      - Screen lights up (if enabled)
      - Sound plays
   4. Unlock and check app
   5. Notification appears in bell list
   ```

#### **Expected Result:** ✅
- Notifications work in all app states
- Behavior is consistent and reliable
- No missed notifications

#### **Pass Criteria:**
- [ ] Foreground notifications work
- [ ] Background notifications work
- [ ] App closed notifications work
- [ ] Lock screen notifications work
- [ ] Tapping notification opens app correctly

---

### **Test 9: Error Scenarios**

#### **Objective:** Test error handling and edge cases

#### **Steps:**

1. **No Internet Connection**
   ```
   1. Turn on Airplane Mode
   2. Open notification list
   3. Should show cached notifications
   4. Try pull-to-refresh
   5. Should show error or timeout message
   6. Turn off Airplane Mode
   7. Pull-to-refresh should work
   ```

2. **Backend Unreachable**
   ```
   1. If backend is down/unreachable
   2. App should not crash
   3. Should show cached data or empty state
   4. Error messages should be user-friendly
   ```

3. **Invalid Notification Data**
   ```
   1. Send notification with missing fields
   2. App should handle gracefully
   3. No crashes or blank screens
   ```

4. **Rapid Notifications**
   ```
   1. Send 10 notifications within 10 seconds
   2. All should appear in list
   3. Badge should update correctly
   4. No duplicates or missing notifications
   ```

#### **Expected Result:** ✅
- Errors handled gracefully
- User-friendly error messages
- App doesn't crash
- Data consistency maintained

#### **Pass Criteria:**
- [ ] Offline mode works
- [ ] Backend errors handled
- [ ] Invalid data doesn't crash app
- [ ] Rapid notifications processed correctly

---

### **Test 10: Performance & Stability**

#### **Objective:** Verify app performance with notifications

#### **Steps:**

1. **Large Notification List**
   ```
   1. Have 50+ notifications
   2. Scroll through list
   3. Should be smooth (no lag)
   4. All items should render
   ```

2. **Memory Usage**
   ```
   1. Open notification list
   2. Scroll through 100+ notifications
   3. App should not crash
   4. Memory usage reasonable
   ```

3. **App Restart**
   ```
   1. Force close app
   2. Reopen app
   3. Notification data should persist
   4. Badge count should be correct
   ```

4. **Background Refresh**
   ```
   1. Send notification while app is background
   2. Wait 5-10 minutes
   3. Open app
   4. Notification should appear immediately
   ```

#### **Expected Result:** ✅
- Smooth performance
- No memory leaks
- Data persistence works
- Background sync reliable

#### **Pass Criteria:**
- [ ] Scrolling is smooth
- [ ] No crashes with large data
- [ ] Data persists after restart
- [ ] Background updates work

---

## ✅ Expected Results Summary

### **Visual Indicators**

| State | Bell Icon | App Icon | Lock Screen | Notification List |
|-------|-----------|----------|-------------|-------------------|
| No notifications | 🔔 | - | - | "No notifications yet" |
| 1 unread | 🔔 `1` | `1` | Shows notification | 1 unread item (blue dot) |
| 5 unread | 🔔 `5` | `5` | Shows notifications | 5 unread items |
| 99+ unread | 🔔 `99+` | `99+` | Shows notifications | Many unread items |
| All read | 🔔 | - | - | No blue dots |

### **Notification Types & Icons**

| Type | Icon | Example Title |
|------|------|---------------|
| Like | ❤️ favorite | "John liked your video" |
| Comment | 💬 chat-bubble | "Jane commented on your post" |
| Follow Request | 👤 person-add | "Alex started following you" |
| Follow Accept | 👥 person | "Sarah accepted your follow request" |
| Challenge Result | 🏆 emoji-events | "You ranked #1!" |
| Trending Challenge | 📈 trending-up | "Challenge is trending!" |
| Recommendation | 💡 lightbulb | "Recommended for you" |
| System | ℹ️ info | "System announcement" |

---

## 🐛 Troubleshooting

### **Issue: Bell Icon Not Visible**

**Possible Causes:**
- Using guest mode (not logged in)
- App not updated to latest version
- Component not imported correctly

**Solutions:**
1. Ensure you're logged in (not guest)
2. Force refresh the app
3. Check app version
4. Restart the app

---

### **Issue: Notifications Not Appearing**

**Possible Causes:**
- Notification permissions disabled
- Backend not reachable
- Invalid Expo push token
- User ID mismatch

**Solutions:**

1. **Check Permissions:**
   ```
   Settings → Notifications → iDance → Allow Notifications: ON
   ```

2. **Check Backend:**
   ```bash
   curl https://movesai.club/health
   # Should return: {"status": "ok"}
   ```

3. **Check Device Token:**
   ```
   Look in app logs for:
   📱 Expo Push Token: ExponentPushToken[xxxxxx]
   ✅ Token registered with backend
   ```

4. **Verify User ID:**
   ```bash
   mongosh
   use idance_production
   db.users.find({ email: "your@email.com" }, { _id: 1 })
   # Ensure user exists
   ```

5. **Check Device Token in Database:**
   ```bash
   db.device_tokens.find({ user_id: ObjectId("YOUR_USER_ID") })
   # Should show registered token
   ```

---

### **Issue: Badge Count Incorrect**

**Possible Causes:**
- State not syncing
- Notifications marked as read on another device
- Cache issue

**Solutions:**
1. Pull-to-refresh on notification list
2. Force close and reopen app
3. Clear app cache (if option available)
4. Re-login to account

---

### **Issue: Deep Links Not Working**

**Possible Causes:**
- Invalid deep link format
- Target screen not implemented
- Navigation error

**Solutions:**
1. Check deep link format: `idance://type/id`
2. Verify target screen exists in app
3. Check console logs for navigation errors
4. Ensure `deep_link` is in notification data

---

### **Issue: App Crashes on Notification**

**Possible Causes:**
- Invalid notification data
- Memory issue
- Corrupt data

**Solutions:**
1. Check notification payload is valid JSON
2. Ensure all required fields present
3. Clear notification list
4. Reinstall app if persistent

---

### **Issue: Bell Badge Doesn't Update**

**Possible Causes:**
- State not refreshing
- Context not updating
- API call failing

**Solutions:**
1. Tap bell to open list (forces refresh)
2. Check network connection
3. Restart app
4. Check API response for unread_count

---

## 📝 Test Checklist

### **Before Testing**
- [ ] iPhone has iOS 13.0 or later
- [ ] iDance app installed
- [ ] Notification permissions enabled
- [ ] Backend is accessible
- [ ] User account created
- [ ] Logged into the app

### **Basic Functionality**
- [ ] Bell icon visible after login
- [ ] Send test notification - received successfully
- [ ] Bell badge shows correct count
- [ ] Notification appears in system notification center
- [ ] Sound plays (if not muted)
- [ ] Lock screen notification appears

### **Notification List Screen**
- [ ] Tap bell opens notification list
- [ ] All notifications displayed
- [ ] Pull-to-refresh works
- [ ] Empty state shows when no notifications
- [ ] Back button returns to previous screen

### **Read/Unread Management**
- [ ] Tap notification marks as read
- [ ] Unread indicator (blue dot) disappears
- [ ] "Mark all read" works
- [ ] Bell badge updates correctly

### **Delete Functionality**
- [ ] Tap X deletes notification
- [ ] Deletion is immediate
- [ ] List updates without glitches
- [ ] Empty state appears when all deleted

### **Notification Types**
- [ ] Like notification with heart icon
- [ ] Follow notification with person icon
- [ ] Comment notification with chat icon
- [ ] Challenge result with trophy icon
- [ ] Each type displays correctly

### **Deep Link Navigation**
- [ ] Tap profile notification opens profile
- [ ] Tap post notification opens post
- [ ] Back navigation works
- [ ] Notification marked as read after navigation

### **App State Handling**
- [ ] Foreground notifications work
- [ ] Background notifications work
- [ ] App closed notifications work
- [ ] Lock screen notifications work

### **Edge Cases**
- [ ] Offline mode handled gracefully
- [ ] Backend errors don't crash app
- [ ] Rapid notifications processed
- [ ] Large notification list performs well

### **Data Persistence**
- [ ] Notifications persist after app restart
- [ ] Badge count persists
- [ ] Read state persists

---

## 📊 Test Report Template

After completing all tests, fill out this report:

```
===========================================
iDance Notification System - Test Report
===========================================

Tester Name: _______________________
Date: _______________________
iPhone Model: _______________________
iOS Version: _______________________
App Version: _______________________
Backend Environment: [ ] Production [ ] Staging [ ] Local

-------------------------------------------
TEST RESULTS
-------------------------------------------

Basic Functionality:          [ ] Pass [ ] Fail
Notification List Screen:     [ ] Pass [ ] Fail
Read/Unread Management:       [ ] Pass [ ] Fail
Delete Functionality:         [ ] Pass [ ] Fail
Notification Types:           [ ] Pass [ ] Fail
Deep Link Navigation:         [ ] Pass [ ] Fail
App State Handling:           [ ] Pass [ ] Fail
Edge Cases:                   [ ] Pass [ ] Fail
Data Persistence:             [ ] Pass [ ] Fail

Overall Result:               [ ] Pass [ ] Fail

-------------------------------------------
ISSUES FOUND
-------------------------------------------

1. Issue: _______________________
   Severity: [ ] Critical [ ] High [ ] Medium [ ] Low
   Steps to Reproduce: _______________________
   
2. Issue: _______________________
   Severity: [ ] Critical [ ] High [ ] Medium [ ] Low
   Steps to Reproduce: _______________________

-------------------------------------------
ADDITIONAL NOTES
-------------------------------------------

_______________________
_______________________
_______________________

-------------------------------------------
SIGN-OFF
-------------------------------------------

Tested By: _______________________
Date: _______________________
Signature: _______________________
```

---

## 🎯 Success Criteria

The notification system passes testing if:

### **Must Have (Critical)**
- ✅ Notifications are received on iPhone
- ✅ Bell icon shows correct badge count
- ✅ Notification list opens and displays correctly
- ✅ Mark as read functionality works
- ✅ Bell badge updates in real-time
- ✅ No app crashes or critical bugs

### **Should Have (Important)**
- ✅ Deep link navigation works for main screens
- ✅ All notification types display with correct icons
- ✅ Delete functionality works
- ✅ Performance is smooth with many notifications
- ✅ Works in all app states (foreground/background/closed)

### **Nice to Have (Optional)**
- ✅ Animations are smooth
- ✅ Error messages are user-friendly
- ✅ Offline mode handled gracefully
- ✅ Advanced deep link scenarios work

---

## 📚 Additional Resources

### **API Documentation**
- **Swagger UI:** https://movesai.club/docs
- **Notification Endpoints:**
  - `POST /api/notifications/test` - Send test notification
  - `GET /api/notifications/history` - Get notification history
  - `POST /api/notifications/register` - Register device token
  - `PUT /api/notifications/preferences` - Update preferences
  - `PUT /api/notifications/{id}/read` - Mark as read
  - `DELETE /api/notifications/{id}` - Delete notification

### **Related Documentation**
- `NOTIFICATION_QUICKSTART.md` - Quick reference for developers
- `NOTIFICATION_TESTING_GUIDE.md` - Detailed testing guide (this file)
- `NOTIFICATION_SUMMARY.md` - System overview
- `NOTIFICATION_QA_COMPLETE.md` - Technical Q&A

### **Support**
- **Slack Channel:** #idance-notifications
- **Email:** support@idance.com
- **GitHub Issues:** https://github.com/jshreyansh/iDance/issues

---

## ✨ Tips for Effective Testing

1. **Test in Order:** Follow the test scenarios sequentially for best results

2. **Take Notes:** Document any unusual behavior, even if it doesn't cause a failure

3. **Use Real Data:** Test with actual user profiles and content when possible

4. **Test Edge Cases:** Don't just test the happy path - try to break things!

5. **Different Times:** Test at different times of day to verify quiet hours (if implemented)

6. **Multiple Devices:** If possible, test on different iPhone models and iOS versions

7. **Network Conditions:** Test on WiFi, cellular, and with poor connectivity

8. **Battery Levels:** Test with various battery levels (some features behave differently on low battery)

9. **Clean State:** Occasionally test with a fresh app install to catch onboarding issues

10. **Report Everything:** Even small UI glitches or typos should be reported

---

## 🚀 Quick Start (TL;DR)

**For the impatient tester:**

1. **Setup:**
   - Install iDance app
   - Enable notifications in iPhone settings
   - Login to the app

2. **Send Test:**
   ```bash
   curl -X POST "https://movesai.club/api/notifications/test" \
     -H "Content-Type: application/json" \
     -d '{
       "user_id": "YOUR_USER_ID",
       "title": "Test",
       "body": "Hello!",
       "type": "system"
     }'
   ```

3. **Verify:**
   - Check for lock screen notification
   - Open app - bell should have badge
   - Tap bell - notification list opens
   - Tap notification - marks as read
   - Badge updates to 0

4. **Pass?** If all above work, basic functionality is good! ✅

---

**Happy Testing! 🎉**

If you encounter any issues not covered in this guide, please create a GitHub issue or contact the development team.

---

*Last Updated: November 4, 2025*
*Version: 1.0.0*
*Maintained by: iDance Team*
