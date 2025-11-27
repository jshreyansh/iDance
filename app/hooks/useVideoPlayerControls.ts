import { useCallback, useRef, useState, useEffect } from 'react'
import { Platform } from 'react-native'

interface UseDraggableCurrentTimeProps {
  currentTime: number
  videoDuration: number
  timelineWidth: number
  videoRef: React.RefObject<any>
  onSeek: (value: number) => void
  onTogglePause?: () => void
  isActive?: boolean
  onDragStateChange?: (isDragging: boolean) => void
}

export function useDraggableCurrentTime({
  currentTime,
  videoDuration,
  timelineWidth,
  videoRef,
  onSeek,
  onTogglePause,
  isActive,
  onDragStateChange,
}: UseDraggableCurrentTimeProps) {
  const [isDraggingCurrentTime, setIsDraggingCurrentTime] = useState(false)
  const currentTimeDragStartPositionRef = useRef(0)
  const currentTimeDragPositionRef = useRef(0)
  const seekThrottleRef = useRef<NodeJS.Timeout | null>(null)
  const lastSeekTimeRef = useRef(0)

  // Reset drag states when video changes
  useEffect(() => {
    setIsDraggingCurrentTime(false)
    currentTimeDragStartPositionRef.current = 0
    currentTimeDragPositionRef.current = 0
    lastSeekTimeRef.current = 0
    
    // Clear any pending throttles
    if (seekThrottleRef.current) {
      clearTimeout(seekThrottleRef.current)
      seekThrottleRef.current = null
    }
  }, [videoDuration])

  const handleStartCurrentTimeDrag = useCallback(() => {
    setIsDraggingCurrentTime(true)
    onDragStateChange?.(true)
    
    // Store initial position in ref for smooth dragging
    const initialPosition = videoDuration > 0 
      ? Math.min(Math.max(currentTime / videoDuration, 0), 1) * timelineWidth 
      : 0
    currentTimeDragStartPositionRef.current = initialPosition
    currentTimeDragPositionRef.current = initialPosition
    
    // Clear any pending seek throttles
    if (seekThrottleRef.current) {
      clearTimeout(seekThrottleRef.current)
      seekThrottleRef.current = null
    }
    
    // Pause video when starting to drag for better control
    if (isActive && onTogglePause) {
      onTogglePause()
    }
  }, [currentTime, videoDuration, timelineWidth, isActive, onTogglePause, onDragStateChange])

  const handleCurrentTimeDrag = useCallback((event: any) => {
    if (!isDraggingCurrentTime || videoDuration <= 0) return
    
    const { translationX } = event.nativeEvent
    
    // Calculate new position based on starting position + translation
    const newPosition = Math.max(0, Math.min(timelineWidth, currentTimeDragStartPositionRef.current + translationX))
    currentTimeDragPositionRef.current = newPosition
    
    const progress = newPosition / timelineWidth
    const time = progress * videoDuration
    
    // Clamp to video duration
    const clampedTime = Math.max(0, Math.min(time, videoDuration))
    
    // Update visual time immediately using onSeek callback for smooth updates
    onSeek(clampedTime)
    
    // More aggressive throttling for video seeks (50ms instead of 100ms) for smoother feel
    const now = Date.now()
    if (now - lastSeekTimeRef.current > 50) {
      // Immediate seek during drag for native-like responsiveness
      if (videoRef && videoRef.current) {
        try {
          if (Platform.OS === 'ios') {
            videoRef.current.seek(clampedTime, 0)
          } else {
            videoRef.current.seek(clampedTime)
          }
          lastSeekTimeRef.current = now
        } catch (error) {
          // Silently handle seek errors during drag
        }
      }
    } else {
      // Schedule a seek if one is pending - use shorter delay for better responsiveness
      if (!seekThrottleRef.current) {
        const delay = 50 - (now - lastSeekTimeRef.current)
        seekThrottleRef.current = setTimeout(() => {
          if (videoRef && videoRef.current && isDraggingCurrentTime && videoDuration > 0) {
            const finalTime = currentTimeDragPositionRef.current / timelineWidth * videoDuration
            const clampedFinalTime = Math.max(0, Math.min(finalTime, videoDuration))
            try {
              if (Platform.OS === 'ios') {
                videoRef.current.seek(clampedFinalTime, 0)
              } else {
                videoRef.current.seek(clampedFinalTime)
              }
            } catch (error) {
              // Silently handle seek errors
            }
          }
          seekThrottleRef.current = null
        }, Math.max(0, delay))
      }
    }
  }, [isDraggingCurrentTime, videoDuration, timelineWidth, videoRef, onSeek])

  const handleEndCurrentTimeDrag = useCallback(() => {
    // Clear any pending throttle
    if (seekThrottleRef.current) {
      clearTimeout(seekThrottleRef.current)
      seekThrottleRef.current = null
    }
    
    // Final seek to exact position
    if (videoRef && videoRef.current) {
      const finalPosition = currentTimeDragPositionRef.current
      const progress = finalPosition / timelineWidth
      const finalTime = progress * videoDuration
      const clampedTime = Math.max(0, Math.min(finalTime, videoDuration))
      
      // Add slight snap for precision (0.05 seconds)
      const stepSize = 0.05
      const snappedTime = Math.round(clampedTime / stepSize) * stepSize
      const finalSnappedTime = Math.max(0, Math.min(snappedTime, videoDuration))
      
      try {
        if (Platform.OS === 'ios') {
          videoRef.current.seek(finalSnappedTime, 0)
        } else {
          videoRef.current.seek(finalSnappedTime)
        }
        onSeek(finalSnappedTime)
      } catch (error) {
        console.error('❌ Final seek failed:', error)
      }
    }
    
    // Reset drag state
    setIsDraggingCurrentTime(false)
    onDragStateChange?.(false)
    currentTimeDragStartPositionRef.current = 0
    currentTimeDragPositionRef.current = 0
    lastSeekTimeRef.current = 0
  }, [videoRef, videoDuration, timelineWidth, onSeek, onDragStateChange])

  // Calculate current position - use drag position from ref if actively dragging, otherwise use currentTime
  const normalizedCurrentTime = videoDuration > 0 
    ? Math.max(0, Math.min(currentTime, videoDuration)) 
    : Math.max(0, currentTime)
  
  const currentPosition = isDraggingCurrentTime && currentTimeDragPositionRef.current > 0
    ? currentTimeDragPositionRef.current
    : (videoDuration > 0 
        ? (normalizedCurrentTime / videoDuration) * timelineWidth 
        : 0)

  return {
    isDraggingCurrentTime,
    currentPosition,
    handleStartCurrentTimeDrag,
    handleCurrentTimeDrag,
    handleEndCurrentTimeDrag,
  }
}

interface UseTrimHandlesProps {
  loopStartTime: number
  loopEndTime: number
  videoDuration: number
  timelineWidth: number
  updateTrimRange: (start: number, end: number) => void
}

export function useTrimHandles({
  loopStartTime,
  loopEndTime,
  videoDuration,
  timelineWidth,
  updateTrimRange,
}: UseTrimHandlesProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [draggingHandle, setDraggingHandle] = useState<'start' | 'end' | null>(null)
  const dragStartPositionRef = useRef(0)
  const dragStartTimeRef = useRef(0)

  // Calculate positions for trim handles
  const startPosition = videoDuration > 0 ? (loopStartTime / videoDuration) * timelineWidth : 0
  const endPosition = videoDuration > 0 ? (loopEndTime / videoDuration) * timelineWidth : timelineWidth

  const handleStartDrag = useCallback((handle: 'start' | 'end') => {
    setIsDragging(true)
    setDraggingHandle(handle)
    
    // Record the starting position and time for precise dragging
    if (handle === 'start') {
      dragStartPositionRef.current = startPosition
      dragStartTimeRef.current = loopStartTime
    } else {
      dragStartPositionRef.current = endPosition
      dragStartTimeRef.current = loopEndTime
    }
  }, [startPosition, endPosition, loopStartTime, loopEndTime])

  const handleDrag = useCallback((event: any) => {
    if (!isDragging || !draggingHandle) return
    
    const { translationX } = event.nativeEvent
    
    // Calculate new position based on starting position + translation
    const newPosition = Math.max(0, Math.min(timelineWidth, dragStartPositionRef.current + translationX))
    const progress = newPosition / timelineWidth
    const time = progress * videoDuration
    
    // Add minimum step size for less sensitivity (0.1 seconds)
    const stepSize = 0.1
    const snappedTime = Math.round(time / stepSize) * stepSize
    
    if (draggingHandle === 'start') {
      const newStartTime = Math.min(snappedTime, loopEndTime - 0.1) // Ensure start < end
      updateTrimRange(newStartTime, loopEndTime)
    } else {
      const newEndTime = Math.max(snappedTime, loopStartTime + 0.1) // Ensure end > start
      updateTrimRange(loopStartTime, newEndTime)
    }
  }, [isDragging, draggingHandle, timelineWidth, videoDuration, loopStartTime, loopEndTime, updateTrimRange])

  const handleEndDrag = useCallback(() => {
    setIsDragging(false)
    setDraggingHandle(null)
    dragStartPositionRef.current = 0
    dragStartTimeRef.current = 0
  }, [])

  return {
    isDragging,
    draggingHandle,
    startPosition,
    endPosition,
    handleStartDrag,
    handleDrag,
    handleEndDrag,
  }
}

