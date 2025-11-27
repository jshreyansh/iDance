# VideoReelScreen Refactoring Plan

## Current Issues
- **2,759 lines** - Too large for maintainability
- **ReelCard component** - ~1,000 lines with mixed concerns
- **Duplicated logic** - Video progress controls appear in multiple places
- **Hard to test** - Monolithic structure makes unit testing difficult
- **Performance** - Large component causes unnecessary re-renders

## Proposed Component Structure

```
app/components/VideoReel/
├── PracticeControls.tsx          ✅ Already exists
├── ViewerActionRail.tsx          ✅ Already exists
├── VoiceSessionOverlay.tsx       ✅ Already exists
├── VoiceVisualizerChip.tsx       ✅ Already exists
├── VideoProgressBar.tsx          🆕 NEW - Non-trim mode slider + badges
├── TrimModeTimeline.tsx          🆕 NEW - Trim mode timeline with handles
├── DraggableCurrentTimeBadge.tsx 🆕 NEW - Draggable current time badge
├── VideoPlayer.tsx               🆕 NEW - Video component wrapper
└── ReelCard.tsx                  🔄 REFACTOR - Use new components

app/hooks/
└── useVideoPlayerControls.ts     🆕 NEW - Shared drag/seek logic
```

## Component Breakdown

### 1. VideoProgressBar.tsx (~150 lines)
**Purpose:** Standard progress bar for non-trim mode
**Props:**
- `currentTime`, `videoDuration`, `isSeeking`
- `onSeek`, `onSeekStart`, `onSeekComplete`
- `formatCurrentTime`, `formatTotalDuration`
- `theme`, `videoRef`

**Contains:**
- Current time badge
- Total duration badge
- Slider component

### 2. TrimModeTimeline.tsx (~400 lines)
**Purpose:** Trim mode timeline with draggable handles
**Props:**
- `currentTime`, `videoDuration`, `loopStartTime`, `loopEndTime`
- `onSeek`, `updateTrimRange`
- `formatCurrentTime`, `formatTotalDuration`
- `theme`, `videoRef`, `timelineWidth`

**Contains:**
- Draggable current time badge
- Trim handles (start/end)
- Range highlight overlay
- Current time indicator

### 3. DraggableCurrentTimeBadge.tsx (~200 lines)
**Purpose:** Draggable timestamp badge component
**Props:**
- `currentTime`, `videoDuration`, `timelineWidth`
- `onSeek`, `formatCurrentTime`
- `isDragging`, `videoRef`

**Custom Hook:**
- `useDraggableCurrentTime()` - Handles all drag logic

### 4. VideoPlayer.tsx (~100 lines)
**Purpose:** Wrapper for Video component with progress handling
**Props:**
- `videoUrl`, `isActive`, `muted`, `playbackSpeed`, `isMirrored`
- `onVideoProgress`, `onVideoLoad`
- `shouldDuckVideoAudio`, `duckingLevel`

### 5. useVideoPlayerControls.ts (~300 lines)
**Purpose:** Shared hook for video control logic
**Exports:**
- `useVideoProgress` - Progress updates with throttling
- `useDraggableCurrentTime` - Current time drag handlers
- `useTrimHandles` - Trim handle drag handlers
- `useVideoSeeking` - Seek optimization logic

## Benefits

✅ **Maintainability** - Each component has single responsibility
✅ **Reusability** - Components can be used in other screens
✅ **Testability** - Smaller components easier to unit test
✅ **Performance** - Better memoization opportunities
✅ **Readability** - Clear separation of concerns
✅ **Debugging** - Easier to isolate issues

## Migration Strategy

### Phase 1: Extract Video Progress Components (Low Risk)
1. Create `VideoProgressBar.tsx` - Extract non-trim mode slider
2. Create `TrimModeTimeline.tsx` - Extract trim mode timeline
3. Update `ReelCard.tsx` to use new components
4. Test thoroughly

### Phase 2: Extract Custom Hooks (Medium Risk)
1. Create `useVideoPlayerControls.ts` hook
2. Move drag handlers to hook
3. Update components to use hook
4. Test thoroughly

### Phase 3: Extract VideoPlayer Component (Low Risk)
1. Create `VideoPlayer.tsx` wrapper
2. Move video component + handlers
3. Update ReelCard
4. Test thoroughly

### Phase 4: Final Cleanup
1. Remove duplicate code
2. Optimize with React.memo where needed
3. Add PropTypes/TypeScript interfaces
4. Documentation

## Estimated Impact

**Before:**
- VideoReelScreen.tsx: ~2,759 lines
- ReelCard: ~1,000 lines

**After:**
- VideoReelScreen.tsx: ~1,200 lines (-56%)
- ReelCard.tsx: ~400 lines (-60%)
- New components: ~850 lines (well-organized)

## Recommendation

✅ **YES, refactor immediately** - The benefits far outweigh the migration effort.

Start with **Phase 1** as it's the lowest risk and provides immediate benefits.

