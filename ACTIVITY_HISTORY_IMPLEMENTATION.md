# Activity History Implementation

## Overview

This implementation replaces the old sessions API in the Profile Screen's Activities section with a new comprehensive user history API that displays all types of user activities: Sessions, Challenges, and Breakdowns.

## New API Endpoint

**GET** `http://127.0.0.1:8000/api/user/history`
**Headers:** `Bearer token` (like other APIs)

### Sample Response Structure
```json
{
    "activities": [
        {
            "_id": "6893316772fbebed42b13faf",
            "startTime": "2025-08-06T10:41:43.853000",
            "endTime": "2025-08-06T10:41:43.853000",
            "durationMinutes": 60,
            "caloriesBurned": 0,
            "score": null,
            "activityType": "session",
            "activityTitle": "Dance Session",
            "activitySubtitle": "60 min • 0 cal",
            "timestamp": "2025-08-06T10:41:43.853000",
            "previewImage": "",
            "metadata": {
                "duration": 60,
                "calories": 0,
                "style": "Unknown",
                "score": null,
                "level": 1
            }
        }
    ],
    "total": 21,
    "page": 1,
    "limit": 20,
    "hasMore": true,
    "summary": {
        "sessions": 20,
        "challenges": 0,
        "breakdowns": 1,
        "total": 21
    }
}
```

## New Components Created

### 1. SessionActivityCard (`app/components/SessionActivityCard.tsx`)
- Displays session activities with duration, calories, score, and level
- Shows dance style if available
- Includes time formatting and activity metadata

### 2. BreakdownActivityCard (`app/components/BreakdownActivityCard.tsx`)
- Displays video breakdown activities with step count, difficulty, and success status
- Shows video preview with play overlay
- Color-coded difficulty levels (Beginner: Green, Intermediate: Orange, Advanced: Red)

### 3. ChallengeActivityCard (`app/components/ChallengeActivityCard.tsx`)
- Displays challenge activities with participant count, rank, and completion status
- Shows challenge type and difficulty
- Includes score display and completion badges

### 4. ActivityHistoryScreen (`app/screens/ActivityHistoryScreen.tsx`)
- Full-screen activity history with pagination
- Summary cards showing activity counts
- Pull-to-refresh functionality
- Infinite scroll for loading more activities

## Updated Files

### 1. API Endpoint (`app/infra/api/endpoints/feed.api.ts`)
- Added `getUserHistory()` function to fetch user activity history

### 2. ActivitiesScreen (`app/screens/ActivitiesScreen.tsx`)
- Replaced old `getUserSessions()` with new `getUserHistory()`
- Updated to display different activity types using new components
- Added activity summary section with clickable tabs
- Implemented scrolling pagination with infinite scroll
- Added pull-to-refresh functionality
- Added activity type filtering system

## Features Implemented

### Activity Type Support
- **Sessions**: Dance practice sessions with duration, calories, and scores
- **Breakdowns**: Video analysis activities with step-by-step breakdowns
- **Challenges**: Competitive activities with rankings and participation

### UI/UX Improvements
- **Clickable Summary Cards**: Tab system for filtering activities by type
- **Activity Cards**: Rich, informative cards for each activity type
- **Time Formatting**: Smart time display (Just now, 2h ago, 3d ago, etc.)
- **Color Coding**: Difficulty levels and status indicators
- **Responsive Design**: Works with both light and dark themes

### Navigation & Interaction
- **Pull-to-Refresh**: Refresh activity data with visual feedback
- **Infinite Scroll**: Load more activities automatically when scrolling to bottom
- **Activity Press**: Handle taps on individual activities
- **Tab Filtering**: Click summary cards to filter by activity type
- **Loading States**: Visual indicators for loading more content

### Scrolling Pagination System
- **Infinite Scroll**: Automatically loads more activities when user scrolls to bottom
- **Loading Indicator**: Shows "Loading more..." when fetching additional data
- **End Indicator**: Shows "You've reached the end" when no more data
- **Refresh Control**: Pull-to-refresh functionality to reload data
- **Scroll Throttling**: Optimized scroll event handling for performance

### Tab System for Activity Filtering
- **All Activities**: Shows all activity types combined
- **Sessions**: Filters to show only dance sessions
- **Breakdowns**: Filters to show only video breakdowns
- **Challenges**: Filters to show only challenges
- **Visual Feedback**: Selected tab is highlighted with theme colors
- **Count Display**: Shows number of items in each category

## Theme Compatibility

All components use the app's theme system:
- Dynamic colors based on light/dark theme
- Consistent styling with existing components
- Proper text color compatibility
- Theme-defined colors for status indicators

## Usage

### In ActivitiesScreen
The Activities tab now shows:
1. **Activity Summary Tabs**: Clickable cards showing counts for each activity type
2. **Filtered Activities**: Activities filtered by selected tab
3. **Scrolling List**: Scrollable list with infinite pagination
4. **Pull-to-Refresh**: Pull down to refresh the activity data
5. **Loading States**: Visual feedback for loading operations

### Activity Cards Display
- **Session Cards**: Show duration, calories, score, and dance style
- **Breakdown Cards**: Show video preview, steps, difficulty, and success status
- **Challenge Cards**: Show participants, rank, and completion status

### Tab System Interaction
- **Click Summary Cards**: Tap any summary card to filter activities
- **Visual Selection**: Selected tab is highlighted with background color
- **Dynamic Headers**: Header text changes based on selected filter
- **Item Counts**: Shows count of items in current filter

## Future Enhancements

1. **Activity Details**: Navigate to detailed views for each activity type
2. **Advanced Filtering**: Filter by date range, duration, or other criteria
3. **Search**: Search through activity history
4. **Analytics**: Detailed analytics and insights
5. **Sharing**: Share activity achievements
6. **Export**: Export activity data
7. **Sorting**: Sort activities by date, duration, or other metrics

## Testing

To test the implementation:
1. Navigate to the Activities tab in the Profile screen
2. Verify that different activity types are displayed correctly
3. Test the clickable summary cards to filter activities
4. Scroll to bottom to test infinite pagination
5. Pull down to test refresh functionality
6. Check that the summary counts match the actual activities
7. Verify theme compatibility in both light and dark modes

## API Integration

The new API endpoint provides:
- **Pagination**: Page-based loading with `hasMore` flag
- **Summary Data**: Activity type counts for quick overview
- **Rich Metadata**: Detailed information for each activity type
- **Consistent Format**: Standardized response structure

## Performance Optimizations

- **Scroll Throttling**: Optimized scroll event handling (400ms throttle)
- **Memoized Filtering**: Activity filtering is memoized for performance
- **Lazy Loading**: Activities are loaded only when needed
- **Visual Feedback**: Loading indicators prevent user confusion
- **Error Handling**: Graceful error handling with user feedback

This implementation provides a comprehensive and user-friendly way to view and interact with all types of user activities in the iDance app, with proper theming, navigation, rich visual feedback, and smooth scrolling pagination. 