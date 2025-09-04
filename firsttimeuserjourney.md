Perfect 👌 — let’s rewrite the **full PRD** with your updated requirement: **typing + chips on the very first screen**, while keeping the flow frictionless and mobile-first premium.

---

# 📄 Product Requirements Document (PRD)

**Product**: Dansync – World’s First AI Dance Studio
**Feature**: First-Time User Journey
**Platforms**: Mobile (primary), Desktop (secondary)
**Phase**: Dummy data (for UX validation, later swapped with real AI backend)

---

## 1. 🎯 Goals

* Create an **instant engagement funnel** that converts first-time visitors into active users.
* Provide **choice & control** at entry: typing for power users, chips for casual users.
* Showcase **magic moment** (AI step breakdown) within 30 seconds.
* Capture **light personalization** (style, level) after engagement.
* Trigger **signup** at the optimal moment (after micro-win, not before).
* Ensure **mobile UX feels premium**: fast, playful, gesture-first.

---

## 2. 👤 Target Users

* **Primary**: Dance enthusiasts (15–30), used to TikTok/Reels, low patience for forms.
* **Secondary**: Beginners seeking fitness/fun, casual learners exploring dance.
* **User behaviors**: Quick exploration → instant reward → personalization → community.

---

## 3. 🔑 User Journey Overview

1. **Landing** – Ask: *“What do you want to dance today?”* → typing field + chips.
2. **Demo / Magic Moment** – Show video auto-split into steps.
3. **Engagement** – User plays with loops, slows down, mirrors, or practices.
4. **Personalization Prompt** – After some engagement, ask about favorite style + level.
5. **Practice Taste** – Option to record and get dummy AI score.
6. **Conversion Trigger** – Pop-up: *“Save your progress & unlock more routines.”*
7. **Post-Signup Dashboard** – Show saved routine & next challenge.

---

## 4. 🖼️ Screen-by-Screen Requirements

### **4.1 Landing Screen – “Start Dancing”**

**Purpose**: First interaction; balance freedom + guidance.

* **UI Elements**:

  * Headline: *“What do you want to dance today?”*
  * Input bar: *“Type a style, step, or video link…”*
  * Chips (quick options):

    * 🎶 Trending TikTok Dance
    * 💃 Ballet Basics
    * 🔥 Hip-Hop Groove
    * 🌍 Surprise Me
  * Secondary button: *“Explore Demo”*

* **Mobile UX**:

  * Full-screen, search bar fixed at top.
  * Chips in horizontal scroll (thumb-friendly).
  * Typing auto-focuses keyboard.

* **Desktop UX**:

  * Centered search bar, chips below in grid.
  * Wider layout, less emphasis on swipes.

* **Data (Dummy)**:

  * Input matches to a small hardcoded set of demo videos.
  * Chips map to pre-defined demo videos.

---

### **4.2 Demo Video Screen – “Magic Moment”**

**Purpose**: Showcase value instantly.

* **Features**:

  * Preloaded video auto-split into 5s loops.
  * Tap on step = focused loop playback.
  * Controls: \[Loop], \[Slow], \[Mirror].

* **Mobile UX**:

  * Full-bleed video.
  * Step navigation via horizontal swipe.

* **Desktop UX**:

  * Video on left, step list on right.

* **Data (Dummy)**:

  * Static JSON with timestamps + step names.

---

### **4.3 Light Personalization Prompt**

**Purpose**: Collect minimal data, make experience feel tuned.

* **Trigger**: After first loop or control interaction.

* **Overlay Modal Copy**:
  *“Want me to tune the studio for you?”*

* **Options** (chips only):

  * Favorite Style → Hip-Hop / Ballet / Contemporary / Freestyle
  * Level → Beginner / Intermediate / Advanced

* **Data (Dummy)**:

  * Store locally in session state.

---

### **4.4 Practice Taste Screen**

**Purpose**: Let users feel AI coaching.

* **Features**:

  * Side-by-side layout (video + user cam).
  * Dummy score: “83% timing accuracy.”
  * Progress tracker: *“Step 1 of 5 mastered ✅”*.

* **Mobile UX**:

  * Stacked vertical (coach top, user bottom).
  * Tap once to start recording.

* **Desktop UX**:

  * Split-screen horizontally.

* **Data (Dummy)**:

  * Randomized % scores (70–90%).

---

### **4.5 Conversion Trigger Popup**

**Purpose**: Convert at peak excitement.

* **Timing**: After first practice or score feedback.

* **Message**:
  ✨ *“You crushed your first move! Save your progress & unlock more routines.”*

* **CTAs**:

  * Continue with Google
  * Continue with Apple
  * Continue with Email (smaller, secondary)

* **UX Notes**:

  * **Mobile**: Bottom sheet, full-width.
  * **Desktop**: Centered modal.

---

### **4.6 Post-Signup Dashboard**

**Purpose**: Deliver instant value after signup.

* **Content**:

  * Saved routine (dummy).
  * Progress tracker (Step 1/5 mastered).
  * Suggested “Next Challenge.”

* **Mobile UX**:

  * Scrollable vertical feed (Strava-like).
  * Emphasis on streak/progress rings.

* **Desktop UX**:

  * Grid dashboard layout.

---

## 5. ⚙️ Technical Implementation (Phase 1 – Dummy Data)

* **Frontend**:

  * Mobile: React Native (Expo).
  * Desktop: Responsive React Web.

* **Backend (Dummy Phase)**:

  * None. All data mocked via static JSON (videos, timestamps, scores).

* **Authentication**:

  * Google / Apple (OAuth).
  * Email signup (Firebase Auth or similar).

* **Analytics**:

  * Log events: landing → first loop → personalization → practice → signup.

---

## 6. 📊 Success Metrics

* ⏱️ Time-to-first interaction < 30s.
* 🎥 % of users who watch demo video.
* 🔄 % of users who interact with loop/mirror/slow.
* ⚡ % of users who reach personalization.
* 🎯 Signup conversion at popup.
* 📉 Drop-off heatmap (where users leave).

---

## 7. 🪄 Future Enhancements

* Real AI video breakdown (replace dummy JSON).
* Live pose comparison scoring.
* User libraries (save multiple routines).
* Leaderboards & challenges.
* Push notifications (reminders for streaks).

---

👉 This PRD ensures the **first-time journey is frictionless, flexible (typing + chips), and conversion-optimized**, while keeping Phase 1 lean with dummy data.

---

Would you like me to now **translate this PRD into actual wireframe mockups** (mobile + desktop, grayscale) so your design team has both the written spec *and* visuals side-by-side?
