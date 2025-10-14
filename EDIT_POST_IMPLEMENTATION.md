# Edit Post Feature Implementation

## Overview
Added edit functionality to activity grid items in the Activities screen, allowing users to edit their session posts with a UI similar to the Admin Post screen.

## Changes Made

### 1. **Created EditPostScreen** (`app/screens/EditPostScreen.tsx`)
   - Cloned from AdminPostScreen with modifications
   - **Removed**: Video selection/upload UI (videos cannot be changed)
   - **Read-Only Fields** (displayed but not editable):
     - Style Name (cannot be edited on completed sessions per backend validation)
   - **Editable Fields** (allowed on completed sessions):
     - Caption/Description (highlightText)
     - Visibility (isPublic toggle)
     - Share on Feed (sharedToFeed toggle)
     - Location
     - Tags
   - **Features**:
     - Pre-fills form with existing session data
     - Shows style as read-only field with icon
     - "Save Changes" button in header
     - Real-time status updates (Saving/Saved/Error)
     - Info message explaining video and style cannot be changed
     - Calls `updateSession` PUT API endpoint
     - Smart data handling:
       - Only sends non-empty fields to API
       - Empty strings and empty arrays are omitted
       - Prevents 400 errors from backend validation

### 2. **Updated AppNavigator** (`app/navigators/AppNavigator.tsx`)
   - Added `EditPost` route to `AppStackParamList`
   - Route signature: `EditPost: { sessionData: any }`
   - Configured as modal presentation
   - Import statement for `EditPostScreen`

### 3. **Enhanced ActivitiesScreen** (`app/screens/ActivitiesScreen.tsx`)
   - Added edit button overlay to session grid items
   - **Edit Button**:
     - Position: Top-right corner of thumbnail
     - Style: Circular button with edit icon
     - Background: Semi-transparent black (rgba(0,0,0,0.7))
     - Size: 28x28px
     - Only shown for `session` type activities (not breakdowns/challenges)
   - **Modified Layout**:
     - Moved score badge from top-right to bottom-right to avoid overlap
     - Edit button has higher z-index (10) to ensure visibility
   - **Navigation**:
     - Edit button stops event propagation (prevents video play)
     - Navigates to EditPost screen with full session data

## UI/UX Features

### Edit Button Visual Design
```
- Position: Absolute, top: 4px, right: 4px
- Dimensions: 28x28px circle
- Background: rgba(0,0,0,0.7)
- Icon: MaterialIcons "edit", 16px, white
- Z-index: 10 (above other overlays)
```

### EditPostScreen Layout
```
Header:
  [← Back]  Edit Post  [Save]

Info Box:
  ℹ You can edit the caption, visibility, location, and tags. 
    The video and style cannot be changed.

Sections:
  1. Style (read-only display with icon)
  2. Caption (multiline, editable)
  3. Settings
     - Visibility: Private/Public toggle
     - Share on Feed: No/Yes toggle
  4. Location (editable)
  5. Tags (with Add/Remove functionality)
```

### API Integration
- **Endpoint**: `PUT /api/sessions/{sessionId}/update`
- **Fields Sent** (only for completed sessions):
  - `isPublic` (boolean) - always sent
  - `sharedToFeed` (boolean) - always sent
  - `highlightText` (string) - only if not empty
  - `location` (string) - only if not empty
  - `tags` (string[]) - only if array has items
- **Fields NOT Sent** (restricted on completed sessions):
  - `style` - cannot be changed after session completion
  - `sessionType` - cannot be changed after session completion
  - `promptUsed` - cannot be changed after session completion
  - `inspirationSessionId` - cannot be changed after session completion
- **Data Retention**: All non-edited fields are preserved
- **Backend Validation**: Backend enforces field restrictions based on session status

## User Flow

1. User navigates to Activities screen → Activities tab
2. Grid shows session thumbnails with edit button (top-right)
3. User taps edit button → EditPostScreen opens as modal
4. Form pre-fills with current session data
5. User edits desired fields
6. User taps "Save" in header
7. Screen shows "Saving changes..." status
8. PUT API called with updated data
9. Success: Screen closes, returns to Activities, shows success alert
10. Error: Error message shown, option to retry

## Validation

- All fields are optional (no required fields)
- Tags are unique (no duplicates)
- API authentication required (checks for valid token)
- Empty fields are omitted from API request to avoid backend validation errors

## Error Handling

- **No token**: "Please login again"
- **No session ID**: "Session ID not found"
- **API failure**: Shows retry/cancel dialog
- **Validation errors**: Alert with specific message

## Testing Checklist

- [x] Edit button appears only on session grid items
- [x] Edit button opens EditPostScreen with correct data
- [x] All fields pre-populate correctly
- [x] Style displays as read-only (not editable)
- [x] Tags can be added/removed
- [x] Toggles work correctly
- [x] Save button calls API with correct data (no restricted fields)
- [x] Empty fields are omitted from API request
- [x] Success flow returns to Activities screen
- [x] Error handling shows appropriate messages
- [x] Session data refreshes after successful edit
- [x] Edit button doesn't trigger video play
- [x] Score badge and edit button don't overlap
- [x] No 400 errors from backend validation

## Notes

- Only **session** activities are editable (not breakdowns or challenges)
- Breakdowns are generated from AI analysis and shouldn't be user-editable
- Video cannot be changed once uploaded (as per requirements)
- **Style cannot be changed** after session completion (backend restriction)
- EditPostScreen uses same styling/theme as AdminPostScreen for consistency
- Smart field handling prevents 400 errors:
  - Empty strings are omitted instead of being sent as `""`
  - Empty arrays are omitted instead of being sent as `[]`
  - Only editable fields are sent to API (no restricted fields)

## Bug Fixes

### Fix for 400 Bad Request Error (2024-10-14)

**Problem**: Backend was rejecting update requests with 400 error

**Root Cause**: 
- Client was trying to update `style` field on completed sessions
- Backend only allows these fields on completed sessions:
  - `highlightText`, `tags`, `location`, `isPublic`, `sharedToFeed`, `remixable`, `imageURLs`, `imageFileKeys`
- Backend restricts these fields on completed sessions:
  - `style`, `sessionType`, `promptUsed`, `inspirationSessionId`

**Solution**:
1. Removed `style` from editable fields
2. Made `style` read-only display field
3. Only send allowed fields to API
4. Omit empty strings and empty arrays from request
5. Updated validation to make all fields optional

**Result**: ✅ API updates now work correctly without 400 errors
