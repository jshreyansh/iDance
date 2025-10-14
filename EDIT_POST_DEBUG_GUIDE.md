# Edit Post Pre-Fill Debug Guide

## Issue
When opening the EditPost screen, only the `style` field is pre-filled. The `caption`, `tags`, and `location` fields are empty.

## Debug Steps Added

I've added extensive logging to help identify where the data is located in the session object. Here's what to do:

### 1. **Test the Edit Feature**
1. Open your app
2. Go to **Activities** tab
3. Find a session card (one with a duration like "15min")
4. Click the **edit button** (pencil icon in top-right)
5. **Check your console/terminal logs**

### 2. **What to Look For in Logs**

You should see something like this in your console:

```
=== EditPost Session Data Debug ===
Session ID: 670d1234567890abcdef1234
Available top-level keys: ["_id", "activityType", "activityTitle", "style", ...]
Metadata keys: ["duration", "calories", "style", "highlightText", ...]
highlightText: undefined
metadata.highlightText: "My dance caption here"
location: undefined
metadata.location: "Los Angeles"
tags: undefined
metadata.tags: ["hiphop", "freestyle"]
isPublic: true
sharedToFeed: true
style: "Hip-Hop"
metadata.style: "Hip-Hop"
Full sessionData: { ... }
===================================

Extracting highlightText: undefined
Extracting caption: undefined
Extracting description: undefined
Initial highlightText value: 
Extracting location: undefined
Initial location value: 
Initial tags value: []
```

### 3. **Share the Logs**

**Please copy and paste the entire debug section** from your console that starts with:
```
=== EditPost Session Data Debug ===
```

And ends with:
```
===================================
```

This will tell me exactly where the data is located so I can fix the field extraction.

### 4. **What I'm Looking For**

I need to see:
- ✅ Where is `highlightText` actually stored? (top level or in metadata?)
- ✅ Where is `location` stored?
- ✅ Where are `tags` stored?
- ✅ What are all the available keys in the session object?
- ✅ What are all the keys in the metadata object?

### 5. **Possible Scenarios**

Based on the logs, we might find that:

**Scenario A: Data is in different fields**
```javascript
// Maybe it's stored as 'caption' instead of 'highlightText'
sessionData.caption = "My caption"
// Or activitySubtitle contains the caption
sessionData.activitySubtitle = "My caption"
```

**Scenario B: Data is nested differently**
```javascript
// Maybe it's deeper in the structure
sessionData.session.highlightText = "My caption"
sessionData.sessionDetails.tags = ["tag1", "tag2"]
```

**Scenario C: Backend doesn't return these fields in activity list**
```javascript
// Activity list might not include these fields
// We might need to fetch full session details separately
```

### 6. **Next Steps After Seeing Logs**

Once you share the logs, I can:
1. **Update the field extraction logic** to look in the right places
2. **Add a fetch call** if needed to get complete session data
3. **Map the fields correctly** to pre-fill the form

## Current Field Extraction Logic

```typescript
// Tries these locations in order:
highlightText: 
  - sessionData.highlightText
  - sessionData.metadata.highlightText
  - sessionData.caption
  - sessionData.description
  
location:
  - sessionData.location
  - sessionData.metadata.location
  
tags:
  - sessionData.tags
  - sessionData.metadata.tags
```

## Questions to Answer

1. ❓ Do you see the debug logs when you open EditPost screen?
2. ❓ What does `Available top-level keys` show?
3. ❓ What does `Metadata keys` show?
4. ❓ What are the actual values for highlightText, location, and tags?

## Quick Test

Try editing a post you KNOW has:
- ✅ A caption/description
- ✅ A location
- ✅ Some tags

This will help us see if the data exists but we're looking in the wrong place, or if the backend isn't sending it at all.
