import React, { useMemo } from 'react'
import { View, Text, ScrollView, Dimensions } from 'react-native'
import { PanGestureHandler, State } from 'react-native-gesture-handler'
import type { Theme } from '@/theme/types'
import { DraggableCurrentTimeBadge } from './DraggableCurrentTimeBadge'
import { useDraggableCurrentTime, useTrimHandles } from '@/hooks/useVideoPlayerControls'

const { width: SCREEN_WIDTH } = Dimensions.get('window')

interface TrimModeTimelineProps {
  currentTime: number
  videoDuration: number
  loopStartTime: number
  loopEndTime: number
  isSeeking: boolean
  onSeek: (value: number) => void
  updateTrimRange: (start: number, end: number) => void
  formatCurrentTime: (seconds: number) => string
  formatTotalDuration: (seconds: number) => string
  theme: Theme
  videoRef: React.RefObject<any>
  onTogglePause?: () => void
  isActive?: boolean
  onDragStateChange?: (isDragging: boolean) => void
}

export function TrimModeTimeline({
  currentTime,
  videoDuration,
  loopStartTime,
  loopEndTime,
  isSeeking,
  onSeek,
  updateTrimRange,
  formatCurrentTime,
  formatTotalDuration,
  theme,
  videoRef,
  onTogglePause,
  isActive,
  onDragStateChange,
}: TrimModeTimelineProps) {
  const timelineWidth = SCREEN_WIDTH - 24

  // Use custom hooks for drag handling
  const {
    isDraggingCurrentTime,
    currentPosition,
    handleStartCurrentTimeDrag,
    handleCurrentTimeDrag,
    handleEndCurrentTimeDrag,
  } = useDraggableCurrentTime({
    currentTime,
    videoDuration,
    timelineWidth,
    videoRef,
    onSeek,
    onTogglePause,
    isActive,
    onDragStateChange,
  })

  const {
    startPosition,
    endPosition,
    handleStartDrag,
    handleDrag,
    handleEndDrag,
  } = useTrimHandles({
    loopStartTime,
    loopEndTime,
    videoDuration,
    timelineWidth,
    updateTrimRange,
  })

  return (
    <View style={{ position: 'relative' }}>
      {/* Current time badge - draggable to seek video */}
      <DraggableCurrentTimeBadge
        currentTime={currentTime}
        currentPosition={currentPosition}
        timelineWidth={timelineWidth}
        isDragging={isDraggingCurrentTime}
        formatCurrentTime={formatCurrentTime}
        onStartDrag={handleStartCurrentTimeDrag}
        onDrag={handleCurrentTimeDrag}
        onEndDrag={handleEndCurrentTimeDrag}
      />

      {/* Total duration badge - positioned on the right */}
      <View style={{
        position: 'absolute',
        right: 0,
        top: -32,
        backgroundColor: 'rgba(0,0,0,0.75)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        zIndex: 10
      }}>
        <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '600' }}>
          {videoDuration > 0 ? formatTotalDuration(videoDuration) : '--:--'}
        </Text>
      </View>

      {/* Professional Trim Timeline with Video Thumbnails */}
      <View style={{ height: 50, justifyContent: 'center', position: 'relative' }}>
        {/* Video Thumbnail Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEnabled={false}
          style={{ 
            height: 40,
            position: 'absolute',
            left: 0,
            right: 0,
            top: 5,
          }}
          contentContainerStyle={{
            flexDirection: 'row',
            height: 40,
          }}
        >
          {/* Thumbnails can be added here in the future */}
        </ScrollView>
        
        {/* Selected range highlight overlay */}
        <View style={{
          position: 'absolute',
          left: startPosition,
          width: endPosition - startPosition,
          height: 40,
          backgroundColor: 'rgba(0, 0, 0, 0.38)',
          borderRadius: 4,
          top: 5,
          borderLeftWidth: 3,
          borderRightWidth: 3,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: theme.colors.white,
        }} />
        
        {/* Current time indicator */}
        <View style={{
          position: 'absolute',
          left: currentPosition - 1.5,
          width: 3,
          height: 40,
          backgroundColor: 'white',
          borderRadius: 1.5,
          top: 5,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.5,
          shadowRadius: 3,
          elevation: 3,
          zIndex: 5
        }} />
        
        {/* Start trim handle */}
        <PanGestureHandler
          onHandlerStateChange={(event: any) => {
            if (event.nativeEvent.state === State.BEGAN) {
              handleStartDrag('start')
            } else if (event.nativeEvent.state === State.END) {
              handleEndDrag()
            }
          }}
          onGestureEvent={handleDrag}
        >
          <View style={{
            position: 'absolute',
            left: startPosition - 12,
            top: 13,
            width: 24,
            height: 24,
            backgroundColor: theme.colors.white,
            borderRadius: 4,
            justifyContent: 'center',
            alignItems: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.4,
            shadowRadius: 4,
            elevation: 6,
            zIndex: 10
          }}>
            <View style={{
              width: 6,
              height: 12,
              backgroundColor: 'black',
              borderRadius: 1
            }} />
            <Text style={{
              position: 'absolute',
              top: -18,
              fontSize: 9,
              color: 'white',
              fontWeight: '600'
            }}>
              IN
            </Text>
          </View>
        </PanGestureHandler>
        
        {/* End trim handle */}
        <PanGestureHandler
          onHandlerStateChange={(event: any) => {
            if (event.nativeEvent.state === State.BEGAN) {
              handleStartDrag('end')
            } else if (event.nativeEvent.state === State.END) {
              handleEndDrag()
            }
          }}
          onGestureEvent={handleDrag}
        >
          <View style={{
            position: 'absolute',
            left: endPosition - 12,
            top: 13,
            width: 24,
            height: 24,
            backgroundColor: theme.colors.white,
            borderRadius: 4,
            justifyContent: 'center',
            alignItems: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.4,
            shadowRadius: 4,
            elevation: 6,
            zIndex: 10
          }}>
            <View style={{
              width: 6,
              height: 12,
              backgroundColor: 'black',
              borderRadius: 1
            }} />
            <Text style={{
              position: 'absolute',
              top: -18,
              fontSize: 9,
              color: 'white',
              fontWeight: '600'
            }}>
              OUT
            </Text>
          </View>
        </PanGestureHandler>
      </View>
    </View>
  )
}

